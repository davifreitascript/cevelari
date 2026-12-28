import { aceiteValido } from "../_shared/legal.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

async function assinaturaImagemValida(foto: File): Promise<boolean> {
  const b = new Uint8Array(await foto.arrayBuffer());
  const match = (offset: number, signature: number[]) => signature.every((v,i) => b[offset+i] === v);
  if (foto.type === "image/jpeg") return b.length >= 12 && match(0,[255,216,255]) && match(b.length-2,[255,217]);
  if (foto.type === "image/png") return b.length >= 45 && match(0,[137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82]) && match(b.length-12,[0,0,0,0,73,69,78,68,174,66,96,130]);
  if (foto.type === "image/webp") return b.length >= 20 && match(0,[82,73,70,70]) && match(8,[87,69,66,80]) && new DataView(b.buffer).getUint32(4,true) === b.length-8 && (match(12,[86,80,56,32]) || match(12,[86,80,56,76]) || match(12,[86,80,56,88]));
  return false;
}

function validarDocumento(valor: string): boolean {
  if (!/^\d+$/.test(valor)) return false;
  if (/^(\d)\1+$/.test(valor)) return false;

  const numeros = valor.split("").map(Number);

  if (valor.length === 11) {
    for (let tamanho = 9; tamanho <= 10; tamanho++) {
      let soma = 0;

      for (let i = 0; i < tamanho; i++) {
        soma += numeros[i] * (tamanho + 1 - i);
      }

      const resto = (soma * 10) % 11;
      const digito = resto === 10 ? 0 : resto;

      if (digito !== numeros[tamanho]) return false;
    }

    return true;
  }

  if (valor.length === 14) {
    const pesos = [
      [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
      [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
    ];

    for (let etapa = 0; etapa < 2; etapa++) {
      const soma = pesos[etapa].reduce(
        (total, peso, i) => total + numeros[i] * peso,
        0,
      );

      const resto = soma % 11;
      const digito = resto < 2 ? 0 : 11 - resto;

      if (digito !== numeros[12 + etapa]) return false;
    }

    return true;
  }

  return false;
}

function normalizarChavePix(
  tipo: string,
  valor: string,
): string | null {
  let chave = valor.trim();

  switch (tipo) {
    case "cpf":
    case "cnpj":
      chave = chave.replace(/[.\-/\s]/g, "");

      if (
        chave.length !== (tipo === "cpf" ? 11 : 14) ||
        !validarDocumento(chave)
      ) {
        return null;
      }

      break;

    case "email":
      chave = chave.toLowerCase();

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(chave)) {
        return null;
      }

      break;

    case "telefone":
      chave = chave.replace(/[\s()-]/g, "");

      if (/^\d{10,11}$/.test(chave)) {
        chave = `+55${chave}`;
      }

      if (!/^\+55[1-9]\d{9,10}$/.test(chave)) {
        return null;
      }

      break;

    case "aleatoria":
      chave = chave.toLowerCase();

      if (
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
          chave,
        )
      ) {
        return null;
      }

      break;

    default:
      return null;
  }

  if (new TextEncoder().encode(chave).length > 77) {
    return null;
  }

  return chave;
}

function normalizarTextoPix(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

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

const origensPermitidas = new Set(["https://celevari.com.br", "https://celevari.vercel.app"]);

Deno.serve(async (req) => {
  const origem = req.headers.get("origin") ?? "";
  const corsHeaders = {
    "Access-Control-Allow-Origin": origensPermitidas.has(origem) ? origem : "",
    "Vary": "Origin",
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

  if (!origensPermitidas.has(origem)) {
    return resposta({ erro: "Origem não permitida." }, 403);
  }
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return resposta({ erro: "Método não permitido." }, 405);
  }

  let caminhoFoto: string | null = null;
  let authUserId: string | null = null;
  let rpcIniciada = false;
  let reservaHash: string | null = null;
  const reservaId = crypto.randomUUID();
  let efeitosIniciados = false;
  let cadastroConcluido = false;
  let supabaseAdmin: ReturnType<typeof criarSupabaseAdmin> | null = null;

  try {
    // Limite antes de interpretar multipart, inclusive se não houver Content-Length.
    const length = req.body?.getReader();
    if (!length) return resposta({ erro: "Solicitação inválida." }, 400);
    const partes: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await length.read();
      if (done) break;
      total += value.byteLength;
      if (total > 6 * 1024 * 1024) {
        await length.cancel();
        return resposta({ erro: "Solicitação muito extensa." }, 413);
      }
      partes.push(value);
    }
    const bytes = new Uint8Array(total);
    let pos = 0;
    for (const parte of partes) {
      bytes.set(parte, pos);
      pos += parte.byteLength;
    }
    let formData: FormData;
    try {
      formData = await new Response(bytes, {
        headers: { "Content-Type": req.headers.get("content-type") ?? "" },
      }).formData();
    } catch {
      return resposta({ erro: "Solicitação inválida." }, 400);
    }
    const termosVersao = formData.get("termos_versao");
    const privacidadeVersao = formData.get("privacidade_versao");
    const aceiteLegal = formData.get("aceite_legal") === "true";
    if (!aceiteValido(termosVersao, privacidadeVersao, aceiteLegal)) {
      return resposta({ erro: "Leia e aceite os documentos vigentes." }, 400);
    }

    const token = formData.get("token");
    const nome = formData.get("nome");
    const curso = formData.get("curso");
    const mensagem = formData.get("mensagem");
    const email = formData.get("email");
    const foto = formData.get("foto");
    const pixTipo = formData.get("pix_tipo");
    const pixChave = formData.get("pix_chave");
    const pixNomeTitular = formData.get("pix_nome_titular");
    const pixCidadeTitular = formData.get("pix_cidade_titular");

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

    if (!(await assinaturaImagemValida(foto))) {
      return resposta({ erro: "O conteúdo da fotografia não corresponde a uma imagem permitida." }, 400);
    }

    if (
      typeof pixTipo !== "string" ||
      typeof pixChave !== "string" ||
      typeof pixNomeTitular !== "string" ||
      typeof pixCidadeTitular !== "string"
    ) {
      return resposta({
        erro: "Preencha todos os dados de recebimento Pix.",
      }, 400);
    }

    const chavePixNormalizada = normalizarChavePix(
      pixTipo,
      pixChave,
    );

    if (!chavePixNormalizada) {
      return resposta({
        erro: "Informe uma chave Pix válida.",
      }, 400);
    }

    const nomePixNormalizado = normalizarTextoPix(pixNomeTitular);

    const cidadePixNormalizada = normalizarTextoPix(pixCidadeTitular);

    if (
      !/^[A-Z0-9 .'-]{1,25}$/.test(nomePixNormalizado)
    ) {
      return resposta({
        erro: "Informe um nome de recebedor válido, com até 25 caracteres.",
      }, 400);
    }

    if (
      !/^[A-Z0-9 .'-]{1,15}$/.test(cidadePixNormalizada)
    ) {
      return resposta({
        erro: "Informe uma cidade válida, com até 15 caracteres.",
      }, 400);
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

    const { data: reservada, error: erroReserva } = await supabaseAdmin.rpc("reservar_convite_cadastro", { p_hash: tokenHash, p_reserva: reservaId });
    if (erroReserva) return resposta({ erro: "Não foi possível reservar o convite." }, 503);
    if (!reservada) return resposta({ erro: "Convite indisponível ou cadastro em andamento. Consulte o suporte se necessário." }, 409);
    reservaHash = tokenHash;

    // Compara o endereço inteiro sem interpretar caracteres especiais de ILIKE.
    const emailLiteral = emailNormalizado.replace(/[\\%_]/g, "\\$&");
    const { data: formandoExistente, error: erroEmail } = await supabaseAdmin
      .from("formandos")
      .select("id")
      .ilike("email", emailLiteral)
      .limit(1)
      .maybeSingle();

    if (erroEmail) {
      return resposta({ erro: "Não foi possível verificar o e-mail. Tente novamente." }, 503);
    }
    if (formandoExistente) {
      return resposta({
        erro: "Este e-mail já está vinculado a um formando. Utilize outro e-mail ou entre em contato com o suporte.",
      }, 409);
    }

    efeitosIniciados = true;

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
      console.error("Erro no upload.");
      caminhoFoto = null;

      return resposta({
        erro: "Não foi possível enviar a fotografia.",
      }, 500);
    }

    const { data: urlData } = supabaseAdmin.storage
      .from("formandos")
      .getPublicUrl(caminhoFoto);

    // Cria uma conta ainda não confirmada sem enviar e-mail.
    // A unicidade do Auth impede que solicitações simultâneas criem duas contas.
    const { data: conta, error: erroConta } = await supabaseAdmin.auth.admin.createUser({
      email: emailNormalizado,
      email_confirm: false,
      user_metadata: { nome: nome.trim(), curso: curso.trim() },
    });

    if (erroConta || !conta.user) {
      console.error("Erro ao criar conta:", erroConta?.code ?? "desconhecido");
      await supabaseAdmin.storage.from("formandos").remove([caminhoFoto]);
      caminhoFoto = null;
      if (erroConta?.code === "email_exists" || erroConta?.code === "user_already_exists") {
        // A rejeição de duplicidade confirma que nenhuma conta nova foi criada.
        efeitosIniciados = false;
        return resposta({
          erro: "Não foi possível criar a conta. Verifique se este e-mail já está cadastrado.",
        }, 409);
      }
      // Uma falha de comunicação pode ter criado a conta sem retornar seu ID.
      return resposta({
        erro: "Não foi possível confirmar a criação da conta. Consulte o suporte antes de repetir o cadastro.",
      }, 503);
    }

    authUserId = conta.user.id;

    // Cadastra o formando e consome o link.
    rpcIniciada = true;
    const { data, error } = await supabaseAdmin.rpc(
      "finalizar_cadastro_formando_com_aceite",
      {
        p_token_hash: tokenHash,
        p_nome: nome.trim(),
        p_curso: curso.trim(),
        p_mensagem: mensagem.trim() || null,
        p_foto_url: urlData.publicUrl,
        p_email: emailNormalizado,
        p_auth_user_id: authUserId,
        p_pix_tipo: pixTipo,
        p_pix_chave: chavePixNormalizada,
        p_pix_nome_titular: nomePixNormalizado,
        p_pix_cidade_titular: cidadePixNormalizada,
        p_termos: termosVersao,
        p_privacidade: privacidadeVersao,
        p_aceite: aceiteLegal,
      },
    );

    if (error) {
      console.error("Erro ao finalizar cadastro:", {
        codigo: error.code ?? "desconhecido",
      });

      // Só compensa falha confirmada pelo PostgreSQL: erro de transporte pode
      // significar que a transação foi confirmada mas a resposta se perdeu.
      if (
        !error.code || !/^[0-9A-Z]{5}$/.test(error.code) ||
        error.code.startsWith("08") || error.code.startsWith("PGRST") ||
        error.code.startsWith("57") || error.code === "40003"
      ) {
        return resposta({
          erro:
            "Não foi possível confirmar o cadastro. Consulte o suporte antes de repetir o cadastro.",
        }, 503);
      }
      // Remove a conta criada se o cadastro falhar.
      await supabaseAdmin.auth.admin.deleteUser(authUserId);
      authUserId = null;

      // Remove a fotografia.
      await supabaseAdmin.storage
        .from("formandos")
        .remove([caminhoFoto]);

      caminhoFoto = null;

      if (
        error.code === "23505" &&
        error.message.includes("idx_formandos_email")
      ) {
        return resposta({
          erro:
            "Este e-mail já está vinculado a um formando. Utilize outro e-mail ou entre em contato com o suporte.",
        }, 409);
      }

      if (error.message.includes("Link inválido")) {
        return resposta({
          erro: "Este link é inválido, expirou ou já foi utilizado.",
        }, 400);
      }

      return resposta({
        erro: "Não foi possível concluir o cadastro.",
      }, 500);
    }

    // O convite só é enviado após a confirmação da transação de cadastro.
    cadastroConcluido = true;
    let conviteEnviado = false;
    try {
      const { data: convite, error: erroConvite } = await supabaseAdmin.auth.admin
        .inviteUserByEmail(emailNormalizado, {
          data: { nome: nome.trim(), curso: curso.trim() },
          redirectTo: origem + "/definir-senha",
        });
      conviteEnviado = !erroConvite && convite.user?.id === authUserId;
      if (!conviteEnviado) console.error("Convite pendente:", erroConvite?.code ?? "usuario_inconsistente");
    } catch {
      console.error("Convite pendente: falha ao comunicar com Auth");
    }

    return resposta({
      sucesso: true,
      convite_enviado: conviteEnviado,
      mensagem: conviteEnviado
        ? "Cadastro realizado! Verifique seu e-mail para criar sua senha."
        : "Cadastro realizado, mas não foi possível confirmar o envio do convite. Entre em contato com o suporte.",
      formando_id: data,
    });
  } catch {
    console.error("Erro interno ao processar cadastro.");

    // Limpeza em caso de falha inesperada.
    if (!rpcIniciada && supabaseAdmin && authUserId) {
      await supabaseAdmin.auth.admin.deleteUser(authUserId);
    }

    if (!rpcIniciada && supabaseAdmin && caminhoFoto) {
      await supabaseAdmin.storage
        .from("formandos")
        .remove([caminhoFoto]);
    }

    return resposta({
      erro: "Erro interno ao processar o cadastro.",
    }, 500);
  } finally {
    // Em falhas ambíguas, mantém a reserva para revisão, sem permitir duplicação.
    if (supabaseAdmin && reservaHash && (!efeitosIniciados || cadastroConcluido)) {
      await supabaseAdmin.rpc("liberar_convite_cadastro", { p_hash: reservaHash, p_reserva: reservaId });
    }
  }
});
