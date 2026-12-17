// Regras da coleção diagnosticos/ no emulador do Firestore (firestore.rules).
// Dados fictícios. Precisa do emulador rodando (127.0.0.1:8085 ou FIRESTORE_EMULATOR_HOST).
// Em "npm test" estes testes são pulados se o emulador não responder.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import {
  doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, addDoc, collection, query, serverTimestamp, setLogLevel,
} from "firebase/firestore";
import { CHAVES } from "../public/js/diagnostico-schema.js";

setLogLevel("silent");

const PROJETO = "demo-financeiro-diag-teste";
const [HOST, PORTA] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085").split(":");
const OBRIGATORIO = process.env.npm_lifecycle_event === "test:rules" || process.env.EXIGIR_EMULADOR === "1";

const ADMIN = "admin@teste.com";
const CLIENTE = "cliente@teste.com";
const INATIVO = "inativo@teste.com";

async function emuladorNoAr() {
  try {
    const r = await fetch(`http://${HOST}:${PORTA}/`, { signal: AbortSignal.timeout(2000) });
    return r.status > 0;
  } catch {
    return false;
  }
}

const noAr = await emuladorNoAr();
if (!noAr && OBRIGATORIO) {
  throw new Error(`Emulador do Firestore não respondeu em ${HOST}:${PORTA}. Rode-o antes (veja o README).`);
}
const opcoes = noAr ? {} : { skip: `emulador do Firestore fora do ar em ${HOST}:${PORTA}` };

let env;

// Respostas completas do formulário, com todas as 90 chaves (vazias, exceto as informadas).
const respostas = (extra = {}) => Object.fromEntries(CHAVES.map((k) => [k, extra[k] ?? ""]));

// Envio válido feito pelo formulário público.
const envio = (extra = {}) => ({
  nome: "Maria da Silva",
  email: "maria@exemplo.com",
  telefone: "27 99999-0000",
  respostas: respostas({ full_name: "Maria da Silva" }),
  status: "novo",
  criadoEm: serverTimestamp(),
  consentimento: { aceito: true, versao: "v1" },
  ...extra,
});

const visitante = () => env.unauthenticatedContext().firestore();
const comoUsuario = (email, verificado = true) =>
  env.authenticatedContext(email.replace(/\W/g, "_"), { email, email_verified: verificado }).firestore();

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

// Cada teste começa com um administrador, um cliente, um cliente inativo e um diagnóstico já enviado.
beforeEach(async () => {
  if (!env) return;
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await setDoc(doc(db, "admins", ADMIN), { criadoEm: "2024-01-01" });
    await setDoc(doc(db, "users", CLIENTE), { nome: "Cliente", ativo: true });
    await setDoc(doc(db, "users", INATIVO), { nome: "Inativo", ativo: false });
    await setDoc(doc(db, "diagnosticos", "d1"), {
      nome: "Paciente Fictício", email: "paciente@exemplo.com", telefone: "",
      respostas: respostas({ full_name: "Paciente Fictício" }), status: "novo", criadoEm: new Date("2024-02-01"),
    });
  });
});

// ---------- Visitante sem login: só envia um registro válido ----------

test("visitante envia um diagnóstico válido e ele fica com status novo", opcoes, async () => {
  await assertSucceeds(addDoc(collection(visitante(), "diagnosticos"), envio()));
  const adm = comoUsuario(ADMIN);
  const lista = await getDocs(query(collection(adm, "diagnosticos")));
  assert.equal(lista.size, 2, "o seed mais o envio");
});

test("envio sem nome válido é recusado", opcoes, async () => {
  await assertFails(addDoc(collection(visitante(), "diagnosticos"), envio({ nome: "A" })));
  await assertFails(addDoc(collection(visitante(), "diagnosticos"), envio({ nome: "" })));
});

test("e-mail mal formado é recusado; e-mail vazio é aceito", opcoes, async () => {
  await assertFails(addDoc(collection(visitante(), "diagnosticos"), envio({ email: "sem-arroba" })));
  await assertSucceeds(addDoc(collection(visitante(), "diagnosticos"), envio({ email: "" })));
});

test("campo extra, status diferente de novo e análise de IA na criação são recusados", opcoes, async () => {
  await assertFails(addDoc(collection(visitante(), "diagnosticos"), envio({ analise: "texto gerado" })));
  await assertFails(addDoc(collection(visitante(), "diagnosticos"), envio({ status: "analisado" })));
  await assertFails(addDoc(collection(visitante(), "diagnosticos"), envio({ isAdmin: true })));
});

test("data de criação enviada pelo navegador é recusada (precisa ser a do servidor)", opcoes, async () => {
  await assertFails(addDoc(collection(visitante(), "diagnosticos"), envio({ criadoEm: new Date("2020-01-01") })));
});

test("envio sem aceite do tratamento dos dados é recusado", opcoes, async () => {
  const { consentimento, ...semAceite } = envio();
  await assertFails(addDoc(collection(visitante(), "diagnosticos"), semAceite));
});

test("aceite falso ou de versão desconhecida é recusado", opcoes, async () => {
  await assertFails(addDoc(collection(visitante(), "diagnosticos"), envio({ consentimento: { aceito: false, versao: "v1" } })));
  await assertFails(addDoc(collection(visitante(), "diagnosticos"), envio({ consentimento: { aceito: true, versao: "v0" } })));
  await assertFails(addDoc(collection(visitante(), "diagnosticos"), envio({ consentimento: true })));
});

test("respostas com chave fora do formulário são recusadas", opcoes, async () => {
  await assertFails(addDoc(collection(visitante(), "diagnosticos"), envio({
    respostas: { ...respostas({ full_name: "Maria da Silva" }), campoInventado: "x" },
  })));
});

// ---------- Visitante não lê, não altera, não exclui ----------

test("visitante não lista, não lê e não altera nem exclui diagnósticos", opcoes, async () => {
  const anon = visitante();
  await assertFails(getDocs(collection(anon, "diagnosticos")));
  await assertFails(getDoc(doc(anon, "diagnosticos", "d1")));
  await assertFails(updateDoc(doc(anon, "diagnosticos", "d1"), { status: "arquivado" }));
  await assertFails(deleteDoc(doc(anon, "diagnosticos", "d1")));
});

// ---------- Cliente comum e cliente inativo não veem diagnósticos de terceiros ----------

test("cliente comum e cliente inativo não leem diagnósticos de outras pessoas", opcoes, async () => {
  for (const email of [CLIENTE, INATIVO]) {
    const db = comoUsuario(email);
    await assertFails(getDocs(collection(db, "diagnosticos")));
    await assertFails(getDoc(doc(db, "diagnosticos", "d1")));
    await assertFails(updateDoc(doc(db, "diagnosticos", "d1"), { status: "arquivado" }));
    await assertFails(deleteDoc(doc(db, "diagnosticos", "d1")));
  }
});

// ---------- Administrador verificado ----------

test("administrador lista, abre, edita com validação e exclui", opcoes, async () => {
  const adm = comoUsuario(ADMIN);
  const ref = doc(adm, "diagnosticos", "d1");
  await assertSucceeds(getDocs(collection(adm, "diagnosticos")));
  await assertSucceeds(getDoc(ref));
  await assertSucceeds(updateDoc(ref, { status: "analisado" }));
  await assertSucceeds(updateDoc(ref, { respostas: respostas({ full_name: "Paciente Fictício", monthly_income: "10000" }) }));
  await assertSucceeds(deleteDoc(ref));
});

test("administrador não grava status fora da lista nem altera a data de criação", opcoes, async () => {
  const adm = comoUsuario(ADMIN);
  const ref = doc(adm, "diagnosticos", "d1");
  await assertFails(updateDoc(ref, { status: "apagado" }));
  await assertFails(updateDoc(ref, { criadoEm: new Date("2030-01-01") }));
});

test("administrador não altera o aceite registrado pela pessoa", opcoes, async () => {
  const adm = comoUsuario(ADMIN);
  const ref = doc(adm, "diagnosticos", "aceito");
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), "diagnosticos", "aceito"), envio({ criadoEm: new Date("2024-03-01") }));
  });
  await assertSucceeds(updateDoc(ref, { status: "analisado" }));
  await assertFails(updateDoc(ref, { consentimento: { aceito: true, versao: "v0" } }));
});

test("administrador não cria campos fora da lista ao editar", opcoes, async () => {
  const adm = comoUsuario(ADMIN);
  await assertFails(updateDoc(doc(adm, "diagnosticos", "d1"), { outro: "x" }));
});

test("análise gerada pelo administrador é aceita como texto e recusada se não for texto", opcoes, async () => {
  const adm = comoUsuario(ADMIN);
  const ref = doc(adm, "diagnosticos", "d1");
  await assertSucceeds(updateDoc(ref, { analise: "Panorama geral...", analiseGeradaEm: new Date() }));
  await assertFails(updateDoc(ref, { analise: 12345 }));
});

// ---------- E-mail não verificado ou fora de administradores ----------

test("conta com e-mail não verificado, mesmo que esteja na lista de admins, não lê diagnósticos", opcoes, async () => {
  const naoVerificado = comoUsuario(ADMIN, false);
  await assertFails(getDocs(collection(naoVerificado, "diagnosticos")));
  await assertFails(getDoc(doc(naoVerificado, "diagnosticos", "d1")));
});
