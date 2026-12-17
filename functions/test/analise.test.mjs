// Testes da análise por IA com dependências falsas (sem rede, sem banco, sem chave real).
import { test } from "node:test";
import assert from "node:assert/strict";
import { gerarAnalise, montarContexto, REGEX_ID } from "../lib/analise.js";

const ADMIN = "admin@teste.com";
const CLIENTE = "cliente@teste.com";
const TEXTO_VALIDO = "## Panorama Geral\n" + "Análise de teste, com dados fictícios. ".repeat(12);
const ID = "diag-teste-0001";

const logado = (email, verificado = true) => ({ token: { email, email_verified: verificado } });

function depsPadrao(extra = {}) {
  const chamadas = { salvar: [], ia: 0 };
  const deps = {
    ehAdmin: async (email) => email === ADMIN,
    buscarDiagnostico: async (id) => (id === ID
      ? { nome: "Paciente Fictício", respostas: { full_name: "Paciente Fictício", monthly_income: "8000", exp_food: "1200" } }
      : null),
    chamarIA: async () => { chamadas.ia++; return TEXTO_VALIDO; },
    salvar: async (id, campos) => { chamadas.salvar.push({ id, campos }); },
    ...extra,
  };
  return { deps, chamadas };
}

async function erroDe(promessa) {
  try { await promessa; } catch (err) { return err; }
  throw new Error("esperava erro, mas a chamada passou");
}

test("sem login é recusado antes de qualquer leitura ou chamada à IA", async () => {
  const { deps, chamadas } = depsPadrao();
  const err = await erroDe(gerarAnalise({ auth: null, data: { diagnosticoId: ID }, deps }));
  assert.equal(err.code, "unauthenticated");
  assert.equal(chamadas.ia, 0);
});

test("e-mail não verificado é recusado, mesmo que esteja na lista de administradores", async () => {
  const { deps, chamadas } = depsPadrao();
  const err = await erroDe(gerarAnalise({ auth: logado(ADMIN, false), data: { diagnosticoId: ID }, deps }));
  assert.equal(err.code, "permission-denied");
  assert.equal(chamadas.ia, 0);
});

test("cliente comum e cliente inativo (fora de admins) não geram análise", async () => {
  for (const email of [CLIENTE, "inativo@teste.com"]) {
    const { deps, chamadas } = depsPadrao();
    const err = await erroDe(gerarAnalise({ auth: logado(email), data: { diagnosticoId: ID }, deps }));
    assert.equal(err.code, "permission-denied", email);
    assert.equal(chamadas.ia, 0, "não pode chamar a IA");
    assert.equal(chamadas.salvar.length, 0, "não pode gravar");
  }
});

test("administrador autorizado gera a análise, grava e recebe o texto", async () => {
  const { deps, chamadas } = depsPadrao();
  const r = await gerarAnalise({ auth: logado(ADMIN), data: { diagnosticoId: ID }, deps });
  assert.equal(r.analise, TEXTO_VALIDO);
  assert.equal(chamadas.ia, 1);
  assert.deepEqual(chamadas.salvar, [{ id: ID, campos: { analise: TEXTO_VALIDO, status: "analisado" } }]);
});

test("identificador inválido é recusado antes de consultar o banco", async () => {
  const { deps, chamadas } = depsPadrao({ buscarDiagnostico: async () => { chamadas.busca = true; return null; } });
  const err = await erroDe(gerarAnalise({ auth: logado(ADMIN), data: { diagnosticoId: "../admins/x" }, deps }));
  assert.equal(err.code, "invalid-argument");
  assert.equal(chamadas.busca, undefined);
});

test("diagnóstico inexistente retorna not-found e não chama a IA", async () => {
  const { deps, chamadas } = depsPadrao();
  const err = await erroDe(gerarAnalise({ auth: logado(ADMIN), data: { diagnosticoId: "nao-existe-1" }, deps }));
  assert.equal(err.code, "not-found");
  assert.equal(chamadas.ia, 0);
});

test("diagnóstico sem nenhuma resposta não gasta chamada à IA", async () => {
  const { deps, chamadas } = depsPadrao({ buscarDiagnostico: async () => ({ nome: "X", respostas: {} }) });
  const err = await erroDe(gerarAnalise({ auth: logado(ADMIN), data: { diagnosticoId: ID }, deps }));
  assert.equal(err.code, "failed-precondition");
  assert.equal(chamadas.ia, 0);
});

test("limite de uso da IA mostra mensagem útil e preserva a análise anterior (não grava)", async () => {
  const { deps, chamadas } = depsPadrao({
    chamarIA: async () => { const e = new Error("rate limit"); e.status = 429; throw e; },
  });
  const err = await erroDe(gerarAnalise({ auth: logado(ADMIN), data: { diagnosticoId: ID }, deps }));
  assert.equal(err.code, "resource-exhausted");
  assert.match(err.message, /Limite de uso/);
  assert.equal(chamadas.salvar.length, 0, "a análise anterior não pode ser apagada");
});

test("falha genérica da IA vira 'unavailable' sem expor detalhes internos", async () => {
  const { deps, chamadas } = depsPadrao({
    chamarIA: async () => { const e = new Error("sk-ant-SEGREDO-vazado"); e.status = 500; throw e; },
  });
  const err = await erroDe(gerarAnalise({ auth: logado(ADMIN), data: { diagnosticoId: ID }, deps }));
  assert.equal(err.code, "unavailable");
  assert.equal(err.message.includes("SEGREDO"), false, "a mensagem não pode repetir o erro bruto");
  assert.equal(chamadas.salvar.length, 0);
});

test("chave inválida (401) é tratada sem mostrar a chave", async () => {
  const { deps } = depsPadrao({
    chamarIA: async () => { const e = new Error("invalid x-api-key"); e.status = 401; throw e; },
  });
  const err = await erroDe(gerarAnalise({ auth: logado(ADMIN), data: { diagnosticoId: ID }, deps }));
  assert.equal(err.code, "failed-precondition");
  assert.equal(err.message.includes("invalid"), false);
});

test("resposta vazia ou curta demais não é gravada; a análise anterior permanece", async () => {
  for (const ruim of ["", "   ", "curto demais", 12345, null]) {
    const { deps, chamadas } = depsPadrao({ chamarIA: async () => ruim });
    const err = await erroDe(gerarAnalise({ auth: logado(ADMIN), data: { diagnosticoId: ID }, deps }));
    assert.equal(err.code, "internal", String(ruim));
    assert.equal(chamadas.salvar.length, 0, "nunca grava resposta inválida");
  }
});

test("montarContexto inclui só respostas preenchidas, agrupadas por seção", () => {
  const texto = montarContexto({ full_name: "Maria", monthly_income: "8000", exp_food: "   ", profession: "Médica" });
  assert.match(texto, /## Informações Pessoais/);
  assert.equal(texto.includes("Nome completo"), false, "identificador direto não vai para a IA");
  assert.match(texto, /- .*: Médica/);
  assert.match(texto, /- Renda líquida mensal/);
  assert.equal(texto.includes("Alimentação"), false, "campo em branco não entra");
  assert.equal(montarContexto({}), "");
});

test("identificador aceita o formato dos documentos do Firestore e recusa caminhos", () => {
  assert.equal(REGEX_ID.test("aB3_-xyz1234567890ab"), true);
  assert.equal(REGEX_ID.test("../admins/x"), false);
  assert.equal(REGEX_ID.test("curt"), false);
});
