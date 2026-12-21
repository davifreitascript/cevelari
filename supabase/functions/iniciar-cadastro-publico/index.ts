import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const origensPermitidas = new Set(["https://celevari.com.br", "https://celevari.vercel.app"]);
const intervaloReservaMs = 15 * 60 * 1000;
const respostaGenerica = {
  sucesso: true,
  mensagem: "Se o endereço puder ser cadastrado, enviaremos um e-mail para confirmar sua conta. Caso já tenha acesso, entre pelo login.",
};

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  const headers = {
    "Access-Control-Allow-Origin": origensPermitidas.has(origin) ? origin : "",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Expose-Headers": "Retry-After",
    "Vary": "Origin",
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  };
  const responder = (body: Record<string, unknown>, status = 200) =>
    new Response(JSON.stringify(body), { status, headers });
  const falha = (mensagem: string, status: number) => responder({ sucesso: false, mensagem }, status);
  if (!origensPermitidas.has(origin)) return falha("Origem não permitida.", 403);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return falha("Método não permitido.", 405);
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const secret = Deno.env.get("TURNSTILE_SECRET_KEY");
    if (!url || !key || !secret) return falha("Cadastro temporariamente indisponível.", 503);

    const reader = req.body?.getReader();
    if (!reader) return falha("Solicitação inválida.", 400);
    const decoder = new TextDecoder();
    let raw = "", size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 8192) {
        await reader.cancel();
        return falha("Solicitação muito extensa.", 413);
      }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
    let dados;
    try { dados = JSON.parse(raw); } catch { return falha("Solicitação inválida.", 400); }
    if (!dados || typeof dados !== "object" || Array.isArray(dados)) return falha("Solicitação inválida.", 400);
    const email = typeof dados.email === "string" ? dados.email.trim().toLowerCase() : "";
    const token = typeof dados.turnstile_token === "string" ? dados.turnstile_token.trim() : "";
    if (email.length < 5 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        || token.length < 1 || token.length > 2048 || dados.ciencia_privacidade !== true) {
      return falha("Confira o e-mail e a verificação de segurança.", 400);
    }
    const verif = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, response: token }),
      signal: AbortSignal.timeout(10000),
    });
    if (!verif.ok) return falha("Verificação de segurança indisponível. Tente novamente.", 503);
    const check = await verif.json();
    if (check.success !== true || check.hostname !== new URL(origin).hostname || check.action !== "cadastro-publico") {
      return falha("Verificação de segurança inválida. Tente novamente.", 400);
    }

    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    // Orçamento global após CAPTCHA e antes de consultar qualquer e-mail.
    // O banco serializa requisições concorrentes; não confiamos em IP enviado pelo cliente.
    const { data: espera, error: erroLimite } = await admin.rpc("reservar_limite_cadastro_publico");
    if (erroLimite || typeof espera !== "number" || !Number.isSafeInteger(espera) || espera < 0 || espera > 86400) {
      return falha("Cadastro temporariamente indisponível. Tente novamente mais tarde.", 503);
    }
    if (espera > 0) {
      return new Response(JSON.stringify({
        sucesso: false,
        mensagem: "Muitas solicitações de cadastro no momento. Aguarde e tente novamente mais tarde.",
      }), { status: 429, headers: { ...headers, "Retry-After": String(espera) } });
    }
    const { data: existente, error: consultaErro } = await admin.from("formandos").select("id").eq("email", email).limit(1).maybeSingle();
    if (consultaErro) return falha("Cadastro temporariamente indisponível.", 503);
    if (existente) return responder(respostaGenerica);

    // Uma reserva única por e-mail impede solicitações simultâneas e reenvios abusivos.
    const { data: criada, error: reservaErro } = await admin.from("solicitacoes_cadastro_formando")
      .insert({ email }).select("id").single();
    let reserva = criada;
    if (reservaErro) {
      if (reservaErro.code !== "23505") return falha("Cadastro temporariamente indisponível.", 503);
      // Reutiliza exclusivamente uma reserva incompleta e antiga. O UPDATE condicional
      // é atômico: somente uma solicitação concorrente consegue renovar o prazo.
      const agora = new Date();
      const limite = new Date(agora.getTime() - intervaloReservaMs).toISOString();
      const { data: renovada, error: renovacaoErro } = await admin.from("solicitacoes_cadastro_formando")
        .update({ criado_em: agora.toISOString() }).eq("email", email)
        .eq("status", "aguardando_confirmacao").is("auth_user_id", null)
        .is("formando_id", null).is("solicitado_em", null).is("aceite_em", null)
        .lt("criado_em", limite).select("id").maybeSingle();
      if (renovacaoErro) return falha("Cadastro temporariamente indisponível.", 503);
      if (!renovada) return responder(respostaGenerica);
      reserva = renovada;
    }
    if (!reserva) return falha("Cadastro temporariamente indisponível.", 503);
    const { data: convite, error: conviteErro } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: origin + "/definir-senha",
    });
    if (conviteErro || !convite.user) {
      // E-mails já existentes conservam a mesma resposta; o titular pode entrar e solicitar acesso.
      if (conviteErro?.code === "user_already_exists" || conviteErro?.code === "email_exists") {
        return responder(respostaGenerica);
      }
      await admin.from("solicitacoes_cadastro_formando").delete().eq("id", reserva.id)
        .eq("status", "aguardando_confirmacao").is("auth_user_id", null);
      console.error("Falha no convite público", conviteErro?.code ?? "sem_usuario");
      return falha("Não foi possível enviar a confirmação agora. Tente novamente mais tarde.", 503);
    }
    // Caso a gravação falhe, o titular confirmado ainda pode concluir a inscrição pelo login.
    const { error: vinculoErro } = await admin.from("solicitacoes_cadastro_formando")
      .update({ auth_user_id: convite.user.id }).eq("id", reserva.id)
      .eq("status", "aguardando_confirmacao").is("auth_user_id", null);
    if (vinculoErro) console.error("Vínculo do convite pendente", vinculoErro.code);
    return responder(respostaGenerica);
  } catch {
    return falha("Cadastro temporariamente indisponível. Tente novamente.", 503);
  }
});
