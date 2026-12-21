import { createClient } from "@supabase/supabase-js";
import { processarNotificacao } from "../_shared/processar-notificacao.ts";
import "@supabase/functions-js/edge-runtime.d.ts";

declare const EdgeRuntime: {
  waitUntil(promise: Promise<unknown>): void;
};

const origensPermitidas = new Set([
  "https://celevari.com.br",
  "https://celevari.vercel.app",
  "http://localhost:5173",
]);

const assuntosPermitidos = new Set([
  "duvidas_gerais",
  "cadastro_acesso",
  "presentes_contribuicoes",
  "pagamentos_reembolsos",
  "privacidade",
  "sugestoes",
  "outros",
]);

Deno.serve(async (req) => {
  const origem = req.headers.get("origin") ?? "";

  const corsHeaders = {
    "Access-Control-Allow-Origin": origensPermitidas.has(origem) ? origem : "",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };

  function responder(
    dados: Record<string, unknown>,
    status = 200,
  ) {
    return new Response(JSON.stringify(dados), {
      status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  }

  if (!origensPermitidas.has(origem)) {
    return responder({
      sucesso: false,
      mensagem: "Origem não permitida.",
    }, 403);
  }

  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  if (req.method !== "POST") {
    return responder({
      sucesso: false,
      mensagem: "Método não permitido.",
    }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const turnstileSecret = Deno.env.get("TURNSTILE_SECRET_KEY");

    if (!supabaseUrl || !supabaseKey || !turnstileSecret) {
      console.error("Configuração de atendimento incompleta.");

      return responder({
        sucesso: false,
        mensagem: "Serviço temporariamente indisponível.",
      }, 503);
    }

    // Limita o tamanho da requisição.
    const leitor = req.body?.getReader();

    if (!leitor) {
      return responder({
        sucesso: false,
        mensagem: "Solicitação inválida.",
      }, 400);
    }

    const partes: Uint8Array[] = [];
    let tamanho = 0;

    while (true) {
      const { done, value } = await leitor.read();

      if (done) break;

      tamanho += value.byteLength;

      if (tamanho > 32768) {
        await leitor.cancel();

        return responder({
          sucesso: false,
          mensagem: "Solicitação muito extensa.",
        }, 413);
      }

      partes.push(value);
    }

    const bytes = new Uint8Array(tamanho);
    let posicao = 0;

    for (const parte of partes) {
      bytes.set(parte, posicao);
      posicao += parte.byteLength;
    }

    let dados;

    try {
      dados = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      return responder({
        sucesso: false,
        mensagem: "Solicitação inválida.",
      }, 400);
    }

    if (
      !dados ||
      typeof dados !== "object" ||
      Array.isArray(dados)
    ) {
      return responder({
        sucesso: false,
        mensagem: "Solicitação inválida.",
      }, 400);
    }

    const nome = typeof dados.nome === "string" ? dados.nome.trim() : "";

    const email = typeof dados.email === "string"
      ? dados.email.trim().toLowerCase()
      : "";

    const assunto = typeof dados.assunto === "string" ? dados.assunto : "";

    const mensagem = typeof dados.mensagem === "string"
      ? dados.mensagem.trim()
      : "";

    const token = typeof dados.turnstile_token === "string"
      ? dados.turnstile_token.trim()
      : "";

    // Validação dos campos.
    if (
      nome.length < 2 ||
      nome.length > 120 ||
      email.length < 5 ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !assuntosPermitidos.has(assunto) ||
      mensagem.length < 10 ||
      mensagem.length > 3000 ||
      dados.ciencia_privacidade !== true ||
      !token ||
      token.length > 2048
    ) {
      return responder({
        sucesso: false,
        mensagem: "Verifique os campos do formulário.",
      }, 400);
    }

    // Validação do Turnstile no servidor.
    const verificacao = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          secret: turnstileSecret,
          response: token,
        }),
        signal: AbortSignal.timeout(10000),
      },
    );

    if (!verificacao.ok) {
      return responder({
        sucesso: false,
        mensagem: "Não foi possível realizar a verificação de segurança.",
      }, 503);
    }

    const resultado = await verificacao.json();

    if (
      resultado.success !== true ||
      !["https://celevari.com.br", "https://celevari.vercel.app"].includes(origem) ||
      resultado.hostname !== new URL(origem).hostname ||
      resultado.action !== "contato"
    ) {
      return responder({
        sucesso: false,
        mensagem: "Verificação de segurança inválida. Tente novamente.",
      }, 403);
    }

    // Cliente administrativo utilizado somente no servidor.
    const supabaseAdmin = createClient(
      supabaseUrl,
      supabaseKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      },
    );

    // Registra o atendimento respeitando os limites.
    const { data, error } = await supabaseAdmin.rpc(
      "registrar_atendimento",
      {
        p_nome: nome,
        p_email: email,
        p_assunto: assunto,
        p_mensagem: mensagem,
      },
    );

    if (error) {
      if (
        error.message === "LIMITE_ATENDIMENTOS_ATINGIDO"
      ) {
        return responder({
          sucesso: false,
          mensagem:
            "Limite de solicitações atingido. Tente novamente mais tarde.",
        }, 429);
      }

      if (error.message === "EMAIL_INVALIDO") {
        return responder({
          sucesso: false,
          mensagem: "Informe um e-mail válido.",
        }, 400);
      }

      console.error(
        "Falha ao registrar atendimento:",
        error.code,
      );

      return responder({
        sucesso: false,
        mensagem: "Não foi possível registrar sua solicitação.",
      }, 500);
    }

    if (typeof data !== "string" || !data) {
      return responder({
        sucesso: false,
        mensagem: "Não foi possível confirmar o registro.",
      }, 500);
    }

    // Processa a notificação em segundo plano.
    const atendimentoId = data;

    const notificarAdministrador = async () => {
      try {
        const { data: notificacao, error: erroNotificacao } =
          await supabaseAdmin
            .from("atendimento_notificacoes")
            .select("id")
            .eq("atendimento_id", atendimentoId)
            .eq("tipo", "novo_atendimento")
            .single();

        if (erroNotificacao || !notificacao) {
          console.error(
            "Não foi possível localizar a notificação.",
          );
          return;
        }

        const resultado = await processarNotificacao(
          notificacao.id,
        );

        console.info(
          "Processamento da notificação:",
          resultado.status,
        );
      } catch {
        console.error(
          "Falha no processamento da notificação.",
        );
      }
    };

    try {
      EdgeRuntime.waitUntil(notificarAdministrador());
    } catch {
      console.error(
        "Não foi possível iniciar a notificação em segundo plano.",
      );
    }

    return responder({
      sucesso: true,
      protocolo: atendimentoId,
      mensagem: "Sua mensagem foi enviada com sucesso.",
    }, 201);
  } catch {
    console.error("Falha no serviço de atendimento.");

    return responder({
      sucesso: false,
      mensagem: "Serviço temporariamente indisponível. Tente novamente.",
    }, 503);
  }
});
