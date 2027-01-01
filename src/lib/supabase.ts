import { createClient, type Session } from "@supabase/supabase-js";

import { identidadeConvite, conviteCorresponde } from "./sessaoConvite";
import { senhaValida } from "./validarSenha";

let convite = typeof window !== "undefined" ? identidadeConvite(window.location.href) : null;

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
  if (!senhaValida(senha)) throw new Error("Senha fora da política.");
  if (
    identificarSessao(session) !== identidade ||
    recuperacao !== identidade
  ) {
    throw { code: "session_not_found" };
  }

  const atual = await supabase.auth.getSession();
  if (atual.error) throw atual.error;
  if (!atual.data.session || identificarSessao(atual.data.session) !== identidade ||
      recuperacao !== identidade) throw { code: "session_not_found" };
  session = atual.data.session;
  const nivel = await supabase.auth.mfa.getAuthenticatorAssuranceLevel(session.access_token);
  if (nivel.error) throw nivel.error;
  if (!(nivel.data.currentLevel === "aal2" ||
      (nivel.data.currentLevel === "aal1" && nivel.data.nextLevel === "aal1"))) {
    throw { code: "insufficient_aal" };
  }
  if (recuperacao !== identidade) throw { code: "session_not_found" };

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

    throw { code: dados?.error_code ?? dados?.code, message: dados?.msg ?? dados?.message ?? dados?.error_description ?? dados?.error, status: resposta.status };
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

// Nunca usar uma sessão anterior como substituta de um convite inválido.
export async function verificarSessaoConvite() {
  const inicializacao = await supabase.auth.initialize();
  if (inicializacao.error || !convite) return null;
  const { data, error } = await supabase.auth.getSession();
  const session = data.session;
  if (error || !session || !conviteCorresponde(convite, identificarSessao(session))) return null;
  const usuario = await supabase.auth.getUser(session.access_token);
  if (usuario.error || usuario.data.user?.id !== session.user.id ||
      !usuario.data.user.email_confirmed_at || usuario.data.user.is_anonymous) return null;
  const nivel = await supabase.auth.mfa.getAuthenticatorAssuranceLevel(session.access_token);
  if (nivel.error || !(nivel.data.currentLevel === "aal2" ||
      (nivel.data.currentLevel === "aal1" && nivel.data.nextLevel === "aal1"))) return null;
  const atual = await supabase.auth.getSession();
  if (atual.error || !conviteCorresponde(convite, identificarSessao(atual.data.session))) return null;
  return session;
}

export async function atualizarSenhaConvite(identidade: string, senha: string) {
  if (!senhaValida(senha)) throw new Error("Senha fora da política.");
  const session = await verificarSessaoConvite();
  if (!session || identificarSessao(session) !== identidade) {
    throw { code: "session_not_found" };
  }
  // O token conferido vincula a alteração à própria conta, mesmo se outra aba
  // mudar a sessão local entre o envio e a resposta.
  const resposta = await fetch(`${supabaseUrl}/auth/v1/user`, {
    method: "PUT",
    headers: { apikey: supabaseKey, Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ password: senha }),
  });
  if (!resposta.ok) {
    const dados = await resposta.json().catch(() => null);
    throw { code: dados?.error_code ?? dados?.code, message: dados?.msg ?? dados?.message ?? dados?.error_description ?? dados?.error, status: resposta.status };
  }
  convite = null;
}
