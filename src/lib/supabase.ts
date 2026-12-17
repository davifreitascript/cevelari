import { createClient, type Session } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseKey);

let recuperacao: string | null = null;

export function identificarSessao(
  session: Session | null,
): string | null {
  if (!session) return null;

  try {
    const parte = session.access_token.split(".")[1];

    const payload = JSON.parse(
      atob(parte.replace(/-/g, "+").replace(/_/g, "/")),
    );

    if (
      typeof payload.session_id !== "string" ||
      !payload.session_id
    ) {
      return null;
    }

    return `${session.user.id}:${payload.session_id}`;
  } catch {
    return null;
  }
}

supabase.auth.onAuthStateChange((event, session) => {
  const identidade = identificarSessao(session);

  if (event === "PASSWORD_RECOVERY") {
    recuperacao = identidade;
  } else if (!identidade || identidade !== recuperacao) {
    recuperacao = null;
  }
});

export function obterSessaoRecuperacao() {
  return recuperacao;
}

export function limparSessaoRecuperacao(identidade: string) {
  if (recuperacao === identidade) {
    recuperacao = null;
  }
}

export async function atualizarSenhaRecuperacao(
  session: Session,
  identidade: string,
  senha: string,
) {
  if (
    identificarSessao(session) !== identidade ||
    recuperacao !== identidade
  ) {
    throw new Error("Sessão de recuperação inválida.");
  }

  // Vincula a alteração ao token da sessão validada.
  const headers = {
    apikey: supabaseKey,
    Authorization: `Bearer ${session.access_token}`,
    "Content-Type": "application/json",
  };

  const resposta = await fetch(
    `${supabaseUrl}/auth/v1/user`,
    {
      method: "PUT",
      headers,
      body: JSON.stringify({ password: senha }),
    },
  );

  if (!resposta.ok) {
    const dados = await resposta.json().catch(() => null);

    console.error("Erro na redefinição de senha:", {
      status: resposta.status,
      codigo: dados?.error_code ?? dados?.code ?? "desconhecido",
    });

    throw new Error("Não foi possível atualizar a senha.");
  }

  limparSessaoRecuperacao(identidade);

  // Revoga os refresh tokens da conta recuperada.
  let logoutOk: boolean;

  try {
    const logout = await fetch(
      `${supabaseUrl}/auth/v1/logout?scope=global`,
      {
        method: "POST",
        headers,
      },
    );

    logoutOk = logout.ok;

    console.log("Resultado do logout global:", {
      status: logout.status,
      sucesso: logout.ok,
    });
  } catch {
    logoutOk = false;
  }

  // Encerra a sessão local apenas se ainda for a mesma.
  try {
    const { data, error } = await supabase.auth.getSession();

    if (error) return false;

    if (identificarSessao(data.session) === identidade) {
      const { error: erroLogout } = await supabase.auth.signOut({
        scope: "local",
      });

      if (erroLogout) return false;
    }
  } catch {
    return false;
  }

  return logoutOk;
}

export async function testarConexao() {
  const { error } = await supabase
    .from("formandos")
    .select("id")
    .limit(1);

  if (error) {
    console.error("Erro na conexão:", error.message);
    return false;
  }

  console.log("Supabase conectado com sucesso!");
  return true;
}
