// Teste de integração com os emuladores (Auth 9099, Firestore 8085, Functions 5001).
// Usa só dados fictícios. Não chama a API da Anthropic de verdade: a chave de teste é falsa.
// Rodar: firebase emulators:exec --only auth,firestore,functions --project demo-financeiro "npm test"
import { test, before } from "node:test";
import assert from "node:assert/strict";

const PROJ = "demo-financeiro";
const AUTH = "http://127.0.0.1:9099";
const FS = `http://127.0.0.1:8085/v1/projects/${PROJ}/databases/(default)/documents`;
const FN = `http://127.0.0.1:5001/${PROJ}/us-central1/gerarAnaliseDiagnostico`;
const ADMIN = "admin.teste@exemplo.com";
const CLIENTE = "cliente.teste@exemplo.com";
const SENHA = "senha-de-teste-123";
const DIAG = "diag-integracao-01";

// Detecta os emuladores antes de declarar os testes (o skip precisa saber disso na hora de declarar).
let emuladoAtivo = false;
try {
  await fetch(`${AUTH}/`, { signal: AbortSignal.timeout(3000) });
  emuladoAtivo = true;
} catch {
  emuladoAtivo = false;
}
let tokenAdmin;
let tokenCliente;

async function json(res) {
  const t = await res.text();
  try { return JSON.parse(t); } catch { return t; }
}

async function criarUsuarioVerificado(email) {
  const cad = await json(await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: SENHA, returnSecureToken: true }),
  }));
  if (!cad.idToken) {
    // Já existe: entra com a senha.
    const login = await json(await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password: SENHA, returnSecureToken: true }),
    }));
    return login.idToken;
  }
  await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=fake`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ requestType: "VERIFY_EMAIL", idToken: cad.idToken }),
  });
  const codigos = await json(await fetch(`${AUTH}/emulator/v1/projects/${PROJ}/oobCodes`));
  const oob = codigos.oobCodes.filter((c) => c.email === email && c.requestType === "VERIFY_EMAIL").pop();
  await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:update?key=fake`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ oobCode: oob.oobCode }),
  });
  const login = await json(await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: SENHA, returnSecureToken: true }),
  }));
  return login.idToken;
}

async function gravar(caminho, id, campos) {
  await fetch(`${FS}/${caminho}?documentId=${encodeURIComponent(id)}`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer owner" },
    body: JSON.stringify({ fields: campos }),
  });
}

async function lerDoc(caminho, id) {
  return json(await fetch(`${FS}/${caminho}/${id}`, { headers: { authorization: "Bearer owner" } }));
}

function texto(v) { return { stringValue: v }; }

async function chamar(token, diagnosticoId) {
  const headers = { "content-type": "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(FN, { method: "POST", headers, body: JSON.stringify({ data: { diagnosticoId } }) });
  return { status: res.status, corpo: await json(res) };
}

before(async () => {
  if (!emuladoAtivo) return;
  tokenAdmin = await criarUsuarioVerificado(ADMIN);
  tokenCliente = await criarUsuarioVerificado(CLIENTE);
  await gravar("admins", ADMIN, {});
  await gravar("diagnosticos", DIAG, {
    nome: texto("Paciente Fictício"),
    email: texto("paciente@exemplo.com"),
    telefone: texto("11999990000"),
    status: texto("novo"),
    respostas: { mapValue: { fields: { full_name: texto("Paciente Fictício"), monthly_income: texto("8000") } } },
  });
});

const pular = (t) => (emuladoAtivo ? t : { skip: "emulador não está rodando" });

test("sem login: recusado (UNAUTHENTICATED)", pular(async () => {
  const r = await chamar(null, DIAG);
  assert.equal(r.status, 401);
  assert.equal(r.corpo.error.status, "UNAUTHENTICATED");
}));

test("cliente comum com e-mail verificado: recusado (PERMISSION_DENIED)", pular(async () => {
  const r = await chamar(tokenCliente, DIAG);
  assert.equal(r.status, 403);
  assert.equal(r.corpo.error.status, "PERMISSION_DENIED");
}));

test("identificador inválido: recusado (INVALID_ARGUMENT) para o administrador", pular(async () => {
  const r = await chamar(tokenAdmin, "../admins");
  assert.equal(r.status, 400);
  assert.equal(r.corpo.error.status, "INVALID_ARGUMENT");
}));

test("administrador: passa nas regras; falha da IA não grava nada no diagnóstico", pular(async () => {
  const r = await chamar(tokenAdmin, DIAG);
  // Com chave falsa a API recusa (FAILED_PRECONDITION) ou fica indisponível (UNAVAILABLE). Ambos são aceitos.
  assert.ok(["FAILED_PRECONDITION", "UNAVAILABLE"].includes(r.corpo.error.status), JSON.stringify(r.corpo));
  const doc = await lerDoc("diagnosticos", DIAG);
  assert.equal(doc.fields.analise, undefined, "a análise não pode ser gravada quando a IA falha");
  assert.equal(doc.fields.status.stringValue, "novo");
}));

test("diagnóstico inexistente: NOT_FOUND para o administrador", pular(async () => {
  const r = await chamar(tokenAdmin, "nao-existe-000001");
  assert.equal(r.corpo.error.status, "NOT_FOUND");
}));
