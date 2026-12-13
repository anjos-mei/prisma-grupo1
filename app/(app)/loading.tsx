// Esqueleto com a forma da página: título, métrica e linhas da tabela. Nada de spinner.
export default function Carregando() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="so-leitor">Carregando os dados</span>
      <div className="osso" style={{ width: 220, height: 28 }} />
      <div className="osso" style={{ width: 'min(420px, 80%)', height: 16, marginTop: 12 }} />
      <div className="osso" style={{ width: 132, height: 64, marginTop: 40 }} />
      <div className="osso" style={{ width: 'min(520px, 100%)', height: 96, marginTop: 24 }} />
      <div style={{ marginTop: 48, display: 'grid', gap: 8 }}>
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="osso" style={{ height: 36 }} />
        ))}
      </div>
    </div>
  );
}
