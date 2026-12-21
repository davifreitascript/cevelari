// Endpoint legado desativado. Nenhuma chamada financeira ou de cadastro.
Deno.serve((req) => {
  const origin = req.headers.get('origin') ?? ''
  const headers: Record<string,string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Cache-Control': 'no-store',
    'Vary': 'Origin',
  }
  if (['https://celevari.com.br','https://celevari.vercel.app','http://localhost:5173'].includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin
  }
  if (req.method === 'OPTIONS') return new Response(null, { status:204, headers })
  return Response.json({ erro:'Este fluxo foi desativado. Utilize os recursos atuais da Celevari.' }, {status:410, headers})
})
