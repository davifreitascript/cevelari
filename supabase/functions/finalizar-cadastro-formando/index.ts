import { createClient } from "npm:@supabase/supabase-js@2";

function criarSupabaseAdmin() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function resposta(
  body: Record<string, unknown>,
  status = 200,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return resposta({ erro: "Método não permitido." }, 405);
  }

  let caminhoFoto: string | null = null;
  let authUserId: string | null = null;
  let supabaseAdmin: ReturnType<typeof criarSupabaseAdmin> | null = null;

  try {
    const formData = await req.formData();

    const token = formData.get("token");
    const nome = formData.get("nome");
    const curso = formData.get("curso");
    const mensagem = formData.get("mensagem");
    const email = formData.get("email");
    const foto = formData.get("foto");

    if (typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token)) {
      return resposta({ erro: "Link inválido." }, 400);
    }

    if (
      typeof nome !== "string" ||
      nome.trim().length < 2 ||
      nome.trim().length > 120
    ) {
      return resposta({ erro: "Informe um nome válido." }, 400);
    }

    if (
      typeof curso !== "string" ||
      curso.trim().length < 2 ||
      curso.trim().length > 150
    ) {
      return resposta({ erro: "Informe um curso válido." }, 400);
    }

    if (
      typeof mensagem !== "string" ||
      mensagem.length > 500
    ) {
      return resposta({ erro: "Mensagem inválida." }, 400);
    }

    if (
      typeof email !== "string" ||
      email.trim().length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      return resposta({ erro: "Informe um e-mail válido." }, 400);
    }

    if (!(foto instanceof File)) {
      return resposta({ erro: "Envie uma fotografia." }, 400);
    }

    const tiposPermitidos = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!tiposPermitidos.includes(foto.type)) {
      return resposta({ erro: "Formato de imagem não permitido." }, 400);
    }

    if (foto.size === 0 || foto.size > 5 * 1024 * 1024) {
      return resposta({ erro: "A imagem deve ter até 5 MB." }, 400);
    }

    supabaseAdmin = criarSupabaseAdmin();

    const emailNormalizado = email.trim().toLowerCase();

    // Calcula o hash do token.
    const dados = new TextEncoder().encode(token);
    const hashBuffer = await crypto.subtle.digest("SHA-256", dados);

    const tokenHash = Array.from(new Uint8Array(hashBuffer))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");

    // Verifica se o link ainda está disponível.
    const { data: link, error: erroLink } = await supabaseAdmin
      .from("links_cadastro_formandos")
      .select("id")
      .eq("token_hash", tokenHash)
      .is("usado_em", null)
      .gt("expira_em", new Date().toISOString())
      .maybeSingle();

    if (erroLink || !link) {
      return resposta({
        erro: "Este link é inválido, expirou ou já foi utilizado.",
      }, 400);
    }

    // Define o caminho da fotografia.
    const extensoes: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    };

    caminhoFoto = `${crypto.randomUUID()}.${extensoes[foto.type]}`;

    // Envia a fotografia ao Storage.
    const { error: uploadError } = await supabaseAdmin.storage
      .from("formandos")
      .upload(caminhoFoto, foto, {
        contentType: foto.type,
        upsert: false,
      });

    if (uploadError) {
      console.error("Erro no upload:", uploadError);
      caminhoFoto = null;

      return resposta({
        erro: "Não foi possível enviar a fotografia.",
      }, 500);
    }

    const { data: urlData } = supabaseAdmin.storage
      .from("formandos")
      .getPublicUrl(caminhoFoto);

    // Cria a conta e envia o convite por e-mail.
    const { data: convite, error: erroConvite } = await supabaseAdmin.auth.admin
      .inviteUserByEmail(
        emailNormalizado,
        {
          data: {
            nome: nome.trim(),
            curso: curso.trim(),
          },
          redirectTo: "https://celevari.vercel.app/definir-senha",
        },
      );

    if (erroConvite || !convite.user) {
      console.error("Erro ao enviar convite:", erroConvite);

      await supabaseAdmin.storage
        .from("formandos")
        .remove([caminhoFoto]);

      caminhoFoto = null;

      return resposta({
        erro:
          "Não foi possível criar a conta. Verifique se este e-mail já está cadastrado.",
      }, 400);
    }

    authUserId = convite.user.id;

    // Cadastra o formando e consome o link.
    const { data, error } = await supabaseAdmin.rpc(
      "finalizar_cadastro_formando",
      {
        p_token_hash: tokenHash,
        p_nome: nome.trim(),
        p_curso: curso.trim(),
        p_mensagem: mensagem.trim() || null,
        p_foto_url: urlData.publicUrl,
        p_email: emailNormalizado,
        p_auth_user_id: authUserId,
      },
    );

    if (error) {
      console.error("Erro ao finalizar cadastro:", error);

      // Remove a conta criada se o cadastro falhar.
      await supabaseAdmin.auth.admin.deleteUser(authUserId);
      authUserId = null;

      // Remove a fotografia.
      await supabaseAdmin.storage
        .from("formandos")
        .remove([caminhoFoto]);

      caminhoFoto = null;

      if (error.message.includes("Link inválido")) {
        return resposta({
          erro: "Este link é inválido, expirou ou já foi utilizado.",
        }, 400);
      }

      return resposta({
        erro: "Não foi possível concluir o cadastro.",
      }, 500);
    }

    return resposta({
      sucesso: true,
      mensagem:
        "Cadastro realizado! Verifique seu e-mail para criar sua senha.",
      formando_id: data,
    });
  } catch (error) {
    console.error("Erro interno:", error);

    // Limpeza em caso de falha inesperada.
    if (supabaseAdmin && authUserId) {
      await supabaseAdmin.auth.admin.deleteUser(authUserId);
    }

    if (supabaseAdmin && caminhoFoto) {
      await supabaseAdmin.storage
        .from("formandos")
        .remove([caminhoFoto]);
    }

    return resposta({
      erro: "Erro interno ao processar o cadastro.",
    }, 500);
  }
});
