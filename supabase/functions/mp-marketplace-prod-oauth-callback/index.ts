// A URL de retorno pode ser cadastrada sem efetuar a troca de código por credenciais.
// Habilitação exige implantação posterior do fluxo OAuth LIVE e revisão dos aceites.
Deno.serve(()=>new Response('Conexão Mercado Pago em preparação. Nenhuma autorização foi armazenada.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'"}}))
