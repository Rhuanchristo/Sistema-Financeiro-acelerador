// Lógica da análise de diagnóstico por IA. Não importa o Firebase Admin nem a chave da Anthropic:
// tudo entra por "deps", o que permite testar as regras de acesso e de gravação sem rede.
// Ordem das verificações: login -> e-mail verificado -> administrador -> identificador -> diagnóstico -> IA -> gravação.
import { HttpsError } from "firebase-functions/v2/https";
import Anthropic from "@anthropic-ai/sdk";
import { SECOES } from "./diagnostico-schema.js";
import { MODELO, MAX_TOKENS, promptSistema } from "./prompt.js";

export const REGEX_ID = /^[A-Za-z0-9_-]{5,128}$/;
const TAMANHO_MIN_ANALISE = 200;
const TAMANHO_MAX_ANALISE = 60000;

// Identificadores diretos não vão para a IA (minimização de dados). Idade e profissão continuam.
export const CAMPOS_IDENTIFICADORES = [
  "full_name", "birth_date", "cpf", "phone", "email", "address", "cep",
  "spouse_name", "spouse_birth", "spouse_cpf",
];

// Só o primeiro nome aparece no prompt.
export function primeiroNome(nome) {
  return String(nome || "").trim().split(/\s+/)[0] || "cliente";
}

// Contexto enviado à IA: só as respostas preenchidas, agrupadas nas seções do formulário.
export function montarContexto(respostas) {
  const linhas = [];
  for (const secao of SECOES) {
    const itens = [];
    for (const campo of secao.fields) {
      if (CAMPOS_IDENTIFICADORES.includes(campo.key)) continue;
      const valor = typeof respostas?.[campo.key] === "string" ? respostas[campo.key].trim() : "";
      if (valor) itens.push(`- ${campo.label}: ${valor}`);
    }
    if (itens.length) linhas.push(`\n## ${secao.title}\n${itens.join("\n")}`);
  }
  return linhas.join("\n");
}

// Chamada real à API da Anthropic. A chave é lida só no momento da chamada e não é guardada.
export function criarChamadaIA(obterChave) {
  return async (sistema, usuario) => {
    const cliente = new Anthropic({ apiKey: obterChave() });
    const resposta = await cliente.messages.create({
      model: MODELO,
      max_tokens: MAX_TOKENS,
      system: sistema,
      messages: [{ role: "user", content: usuario }],
    });
    return resposta.content.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
  };
}

function erroDaIA(err) {
  // Não registramos o conteúdo nem a chave: só o código de status.
  console.error("Falha na chamada da IA.", err?.status ?? "");
  if (err?.status === 429) {
    return new HttpsError("resource-exhausted", "Limite de uso da IA atingido. Tente novamente em alguns minutos.");
  }
  if (err?.status === 401 || err?.status === 403) {
    return new HttpsError("failed-precondition", "A IA não está configurada corretamente. Avise o responsável técnico.");
  }
  return new HttpsError("unavailable", "A IA está indisponível agora. Tente novamente em alguns minutos. A análise anterior foi mantida.");
}

export async function gerarAnalise({ auth, data, deps }) {
  if (!auth) throw new HttpsError("unauthenticated", "Faça login para gerar a análise.");
  if (auth.token?.email_verified !== true) {
    throw new HttpsError("permission-denied", "Seu e-mail precisa estar verificado.");
  }
  const email = String(auth.token.email || "").trim().toLowerCase();
  if (!email || !(await deps.ehAdmin(email))) {
    throw new HttpsError("permission-denied", "Acesso restrito ao administrador.");
  }

  const id = typeof data?.diagnosticoId === "string" ? data.diagnosticoId : "";
  if (!REGEX_ID.test(id)) throw new HttpsError("invalid-argument", "Identificador do diagnóstico inválido.");

  const diagnostico = await deps.buscarDiagnostico(id);
  if (!diagnostico) throw new HttpsError("not-found", "Diagnóstico não encontrado.");

  const contexto = montarContexto(diagnostico.respostas);
  if (!contexto) throw new HttpsError("failed-precondition", "Este diagnóstico ainda não tem respostas para analisar.");

  const nome = primeiroNome(diagnostico.nome || diagnostico.respostas?.full_name);
  let texto;
  try {
    texto = await deps.chamarIA(promptSistema(nome), `Respostas do cliente ${nome}:\n${contexto}`);
  } catch (err) {
    throw erroDaIA(err);
  }

  // Só grava depois de uma resposta válida. Uma falha acima não apaga a análise anterior.
  if (typeof texto !== "string" || texto.length < TAMANHO_MIN_ANALISE || texto.length > TAMANHO_MAX_ANALISE) {
    throw new HttpsError("internal", "A resposta da IA veio incompleta. A análise anterior foi mantida. Tente de novo.");
  }

  await deps.salvar(id, { analise: texto, status: "analisado" });
  return { analise: texto };
}
