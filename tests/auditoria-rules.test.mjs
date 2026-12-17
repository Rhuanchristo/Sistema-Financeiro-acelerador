// Regras da coleção auditoria/ no emulador do Firestore. Dados fictícios.
// Em "npm test" estes testes são pulados se o emulador não responder.
import { test, before, after, beforeEach } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, addDoc, collection, serverTimestamp, setLogLevel } from "firebase/firestore";

setLogLevel("silent");

const PROJETO = "demo-financeiro-auditoria-teste";
const [HOST, PORTA] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085").split(":");
const OBRIGATORIO = process.env.npm_lifecycle_event === "test:rules" || process.env.EXIGIR_EMULADOR === "1";
const ADMIN = "admin@teste.com";
const CLIENTE = "cliente@teste.com";

async function emuladorNoAr() {
  try {
    const r = await fetch(`http://${HOST}:${PORTA}/`, { signal: AbortSignal.timeout(2000) });
    return r.status > 0;
  } catch {
    return false;
  }
}

const noAr = await emuladorNoAr();
if (!noAr && OBRIGATORIO) throw new Error(`Emulador do Firestore não respondeu em ${HOST}:${PORTA}.`);
const opcoes = noAr ? {} : { skip: `emulador do Firestore fora do ar em ${HOST}:${PORTA}` };

let env;
const comoUsuario = (email) =>
  env.authenticatedContext(email.replace(/\W/g, "_"), { email, email_verified: true }).firestore();
const visitante = () => env.unauthenticatedContext().firestore();

const registro = (extra = {}) => ({
  acao: "diagnostico.excluir",
  alvo: "diagnosticos/abc123",
  ator: ADMIN,
  detalhes: {},
  criadoEm: serverTimestamp(),
  ...extra,
});

before(async () => {
  if (!noAr) return;
  env = await initializeTestEnvironment({
    projectId: PROJETO,
    firestore: { host: HOST, port: Number(PORTA), rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8") },
  });
});

after(async () => {
  if (env) await env.cleanup();
});

beforeEach(async () => {
  if (!env) return;
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), "admins", ADMIN), { email: ADMIN });
    await setDoc(doc(c.firestore(), "auditoria", "existente"), { acao: "usuario.ativo", alvo: "users/x", ator: ADMIN, detalhes: {}, criadoEm: new Date("2026-01-01") });
  });
});

test("administrador registra ação válida", opcoes, async () => {
  await assertSucceeds(addDoc(collection(comoUsuario(ADMIN), "auditoria"), registro()));
});

test("administrador lê o histórico", opcoes, async () => {
  await assertSucceeds(getDocs(collection(comoUsuario(ADMIN), "auditoria")));
});

test("cliente não lê nem registra auditoria", opcoes, async () => {
  await assertFails(getDocs(collection(comoUsuario(CLIENTE), "auditoria")));
  await assertFails(addDoc(collection(comoUsuario(CLIENTE), "auditoria"), registro({ ator: CLIENTE })));
});

test("visitante não registra auditoria", opcoes, async () => {
  await assertFails(addDoc(collection(visitante(), "auditoria"), registro()));
});

test("não é possível forjar o autor da ação", opcoes, async () => {
  await assertFails(addDoc(collection(comoUsuario(ADMIN), "auditoria"), registro({ ator: "outro@teste.com" })));
});

test("ação fora da lista é recusada", opcoes, async () => {
  await assertFails(addDoc(collection(comoUsuario(ADMIN), "auditoria"), registro({ acao: "dados.apagar_tudo" })));
});

test("data do registro precisa ser a do servidor", opcoes, async () => {
  await assertFails(addDoc(collection(comoUsuario(ADMIN), "auditoria"), registro({ criadoEm: new Date("2020-01-01") })));
});

test("campos extras são recusados", opcoes, async () => {
  await assertFails(addDoc(collection(comoUsuario(ADMIN), "auditoria"), registro({ conteudo: "dados do cliente" })));
});

test("registro gravado não pode ser alterado nem apagado", opcoes, async () => {
  const ref = doc(comoUsuario(ADMIN), "auditoria", "existente");
  await assertFails(updateDoc(ref, { acao: "usuario.excluir" }));
  await assertFails(deleteDoc(ref));
});
