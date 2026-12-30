// A primeira implantação em produção é informativa.
// Nenhum botão de autorização ou de criação de pagamento é exposto.
export default function MercadoPagoProducao() {
  if (import.meta.env.VITE_SUPABASE_URL !== 'https://gspxzzwlpbubbzhxhfpi.supabase.co') return null
  return (
    <section className="cv-receb-pix-panel" aria-labelledby="mp-producao-titulo">
      <header className="cv-receb-pix-heading">
        <h2 id="mp-producao-titulo">Mercado Pago</h2>
        <p className="text-sm">Recebimentos com conciliação automática.</p>
      </header>
      <div className="cv-receb-pix-config">
        <p className="cv-receb-pix-label" role="status">Em preparação</p>
        <p className="text-sm">A conexão de contas ainda não está disponível. Continue utilizando o Pix direto.</p>
      </div>
    </section>
  )
}
