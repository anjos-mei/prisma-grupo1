"""
BOT DA PRISMA - Grupo 1
-----------------------
Lê a pasta do Drive do grupo (incluindo subpastas) e grava no Supabase:
  - tabela "arquivos":   TODOS os arquivos da pasta (PDFs, planilhas, atas, relatórios...)
  - tabela "auditorias": só os PDFs de auditoria (nome no padrão AUD_2026-11_GD-001_Bairro.pdf),
                         com nota final, status e nota de cada critério lidos de dentro do PDF.

Quem roda isso é o GitHub Actions, a cada 10 minutos (ver .github/workflows/bot.yml).

Variáveis de ambiente necessárias (ficam nos Secrets/Variables do GitHub, NUNCA no código):
  GOOGLE_CREDENTIALS         -> conteúdo do arquivo .json da conta de serviço
  SUPABASE_URL               -> https://xxxx.supabase.co
  SUPABASE_SERVICE_ROLE_KEY  -> chave secreta do Supabase (sb_secret_... ou service_role)
  DRIVE_FOLDER_ID            -> id da pasta do Drive do grupo (o que vem depois de /folders/ no link)
"""

import io
import json
import os
import re
import sys
import unicodedata

import requests
from google.oauth2 import service_account
from googleapiclient.discovery import build
from googleapiclient.http import MediaIoBaseDownload
from pypdf import PdfReader

FOLDER_MIME = "application/vnd.google-apps.folder"
PADRAO_AUDITORIA = re.compile(r"^AUD_(\d{4}-\d{2})_(GD-\d{3})_", re.IGNORECASE)

CRITERIOS = {
    "higiene": "Higiene e limpeza",
    "atendimento": "Atendimento",
    "produto": "Padrão de produto",
    "estoque": "Gestão de estoque",
    "fachada": "Fachada e vitrine",
    "equipe": "Uniforme e equipe",
}


# ---------------------------------------------------------------- configuração
def env(nome):
    valor = os.environ.get(nome, "").strip()
    if not valor:
        sys.exit(f"ERRO: variável {nome} não configurada no GitHub.")
    return valor


GOOGLE_CREDENTIALS = env("GOOGLE_CREDENTIALS")
SUPABASE_URL = env("SUPABASE_URL").rstrip("/")
SUPABASE_KEY = env("SUPABASE_SERVICE_ROLE_KEY")
DRIVE_FOLDER_ID = env("DRIVE_FOLDER_ID")

# chaves novas (sb_secret_...) vão só no header apikey; as antigas (JWT) vão nos dois
HEADERS = {"apikey": SUPABASE_KEY, "Content-Type": "application/json"}
if not SUPABASE_KEY.startswith("sb_"):
    HEADERS["Authorization"] = f"Bearer {SUPABASE_KEY}"
REST = f"{SUPABASE_URL}/rest/v1"


# ---------------------------------------------------------------- Google Drive
def conectar_drive():
    info = json.loads(GOOGLE_CREDENTIALS)
    creds = service_account.Credentials.from_service_account_info(
        info, scopes=["https://www.googleapis.com/auth/drive.readonly"]
    )
    return build("drive", "v3", credentials=creds, cache_discovery=False)


def listar_pasta(drive, pasta_id, caminho=""):
    """Lista todos os arquivos da pasta e das subpastas."""
    arquivos, token = [], None
    while True:
        resp = drive.files().list(
            q=f"'{pasta_id}' in parents and trashed = false",
            fields="nextPageToken, files(id, name, mimeType, webViewLink, createdTime, modifiedTime)",
            pageSize=1000,
            pageToken=token,
            supportsAllDrives=True,
            includeItemsFromAllDrives=True,
        ).execute()
        for f in resp.get("files", []):
            if f["mimeType"] == FOLDER_MIME:
                arquivos += listar_pasta(drive, f["id"], f"{caminho}{f['name']}/")
            else:
                f["pasta"] = caminho.rstrip("/") or "(raiz)"
                arquivos.append(f)
        token = resp.get("nextPageToken")
        if not token:
            return arquivos


def baixar_pdf(drive, file_id):
    buffer = io.BytesIO()
    downloader = MediaIoBaseDownload(buffer, drive.files().get_media(fileId=file_id))
    feito = False
    while not feito:
        _, feito = downloader.next_chunk()
    return buffer.getvalue()


# ---------------------------------------------------------------- leitura do PDF
def numero(texto):
    return float(texto.replace(",", ".")) if texto else None


def sem_acento(s):
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def ler_auditoria(pdf_bytes):
    """Tira nota final, status, critérios e observações de dentro do PDF."""
    try:
        texto = "\n".join(p.extract_text() or "" for p in PdfReader(io.BytesIO(pdf_bytes)).pages)
    except Exception as e:  # PDF corrompido ou em formato diferente
        print(f"   aviso: não consegui ler o PDF ({e})")
        return {}
    plano = re.sub(r"\s+", " ", sem_acento(texto))

    dados = {}
    m = re.search(r"Nota final:\s*(\d+(?:[.,]\d+)?)", plano, re.I)
    dados["nota"] = numero(m.group(1)) if m else None

    bruto = re.sub(r"\s+", " ", texto)
    m = re.search(r"Status:\s*(.+?)(?:\s+Observa[cç][oõ]es|$)", bruto, re.I)
    dados["status"] = m.group(1).strip() if m else None

    criterios = {}
    for chave, rotulo in CRITERIOS.items():
        m = re.search(re.escape(sem_acento(rotulo)) + r"\s*:?\s*(\d+(?:[.,]\d+)?)", plano, re.I)
        if m:
            criterios[chave] = numero(m.group(1))
    dados["criterios"] = criterios or None

    m = re.search(r"Observa[cç][oõ]es do consultor\s*(.+?)(?:Documento fict[ií]cio|$)", texto, re.I | re.S)
    if m:
        linhas = [l.strip(" -•\t") for l in m.group(1).splitlines()]
        dados["observacoes"] = "\n".join(l for l in linhas if l) or None
    return dados


# ---------------------------------------------------------------- Supabase
def sb_get(tabela, select):
    r = requests.get(f"{REST}/{tabela}", headers=HEADERS, params={"select": select}, timeout=30)
    r.raise_for_status()
    return r.json()


def sb_upsert(tabela, linhas):
    if not linhas:
        return
    r = requests.post(
        f"{REST}/{tabela}",
        headers={**HEADERS, "Prefer": "resolution=merge-duplicates,return=minimal"},
        params={"on_conflict": "drive_file_id"},
        data=json.dumps(linhas),
        timeout=60,
    )
    if r.status_code >= 300:
        sys.exit(f"ERRO ao gravar em {tabela}: {r.status_code} {r.text}")


def sb_delete(tabela, ids):
    for i in range(0, len(ids), 50):
        lote = ",".join(f'"{x}"' for x in ids[i : i + 50])
        r = requests.delete(
            f"{REST}/{tabela}", headers=HEADERS, params={"drive_file_id": f"in.({lote})"}, timeout=30
        )
        r.raise_for_status()


# ---------------------------------------------------------------- principal
def main():
    drive = conectar_drive()
    arquivos = listar_pasta(drive, DRIVE_FOLDER_ID)
    print(f"Drive: {len(arquivos)} arquivo(s) encontrados.")

    lojas_validas = {l["id"] for l in sb_get("lojas", "id")}
    ja_salvos = {a["drive_file_id"]: a["modificado_no_drive"] for a in sb_get("arquivos", "drive_file_id,modificado_no_drive")}

    linhas_arquivos, linhas_auditorias = [], []
    for f in arquivos:
        m = PADRAO_AUDITORIA.match(f["name"])
        mes, loja = (m.group(1), m.group(2).upper()) if m else (None, None)
        if loja and loja not in lojas_validas:
            print(f"   aviso: loja {loja} de '{f['name']}' não existe na tabela lojas")
            loja = None

        linhas_arquivos.append({
            "drive_file_id": f["id"],
            "nome": f["name"],
            "tipo": f["mimeType"],
            "pasta": f["pasta"],
            "link": f.get("webViewLink"),
            "loja_id": loja,
            "mes": mes,
            "criado_no_drive": f.get("createdTime"),
            "modificado_no_drive": f.get("modifiedTime"),
        })

        # auditoria nova ou alterada -> baixa o PDF e lê as notas
        mudou = _data(ja_salvos.get(f["id"])) != _data(f.get("modifiedTime"))
        if m and f["mimeType"] == "application/pdf" and mudou:
            print(f" + auditoria: {f['name']}")
            dados = ler_auditoria(baixar_pdf(drive, f["id"]))
            linhas_auditorias.append({
                "drive_file_id": f["id"],
                "nome_arquivo": f["name"],
                "link": f.get("webViewLink"),
                "loja_id": loja,
                "mes": mes,
                "nota": dados.get("nota"),
                "status": dados.get("status"),
                "criterios": dados.get("criterios"),
                "observacoes": dados.get("observacoes"),
                "criado_no_drive": f.get("createdTime"),
            })

    # auditorias ANTES de arquivos: se gravar a auditoria falhar, o arquivo também não é
    # marcado como "já lido", e a próxima rodada tenta de novo
    sb_upsert("auditorias", linhas_auditorias)
    sb_upsert("arquivos", linhas_arquivos)

    # arquivos que saíram do Drive também saem do site
    removidos = list(set(ja_salvos) - {f["id"] for f in arquivos})
    if removidos and arquivos:
        sb_delete("auditorias", removidos)
        sb_delete("arquivos", removidos)

    print(f"Pronto: {len(linhas_arquivos)} arquivo(s) sincronizados, "
          f"{len(linhas_auditorias)} auditoria(s) lidas, {len(removidos)} removido(s).")


def _data(valor):
    """Normaliza datas pra comparar o que veio do Drive com o que está no banco."""
    if not valor:
        return None
    return re.sub(r"(\.\d+)?(Z|\+00:00)$", "", valor)[:19]


if __name__ == "__main__":
    main()
