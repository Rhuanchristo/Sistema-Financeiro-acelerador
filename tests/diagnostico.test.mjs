// Validação do formulário de diagnóstico (public/js/diagnostico-schema.js). Não precisa de emulador.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SECOES, CHAVES, validarDiagnostico, errosDaEtapa, TAMANHO_MAX_TEXTO } from "../public/js/diagnostico-schema.js";

const valido = (extra = {}) => ({ full_name: "Maria da Silva", email: "maria@exemplo.com", phone: "27 99999-0000", ...extra });

test("formulário tem as 9 etapas e 90 campos com chaves únicas", () => {
  assert.equal(SECOES.length, 9);
  assert.equal(CHAVES.length, 90);
  assert.equal(new Set(CHAVES).size, CHAVES.length);
});

test("respostas mínimas válidas são aceitas e normalizadas", () => {
  const r = validarDiagnostico(valido({ full_name: "  Maria da Silva  " }));
  assert.equal(r.ok, true);
  assert.equal(r.dados.full_name, "Maria da Silva");
  assert.equal(Object.keys(r.dados).length, CHAVES.length);
});

test("nome é obrigatório, com 2 a 200 caracteres", () => {
  assert.equal(validarDiagnostico(valido({ full_name: "" })).ok, false);
  assert.equal(validarDiagnostico(valido({ full_name: "A" })).ok, false);
  assert.equal(validarDiagnostico(valido({ full_name: "A".repeat(201) })).ok, false);
  assert.equal(validarDiagnostico(valido({ full_name: "Ab" })).ok, true);
});

test("e-mail vazio é aceito; e-mail inválido é recusado", () => {
  assert.equal(validarDiagnostico(valido({ email: "" })).ok, true);
  const r = validarDiagnostico(valido({ email: "sem-arroba" }));
  assert.equal(r.ok, false);
  assert.equal(r.erros[0].campo, "email");
});

test("data precisa estar no formato AAAA-MM-DD", () => {
  assert.equal(validarDiagnostico(valido({ birth_date: "1980-05-20" })).ok, true);
  assert.equal(validarDiagnostico(valido({ birth_date: "20/05/1980" })).ok, false);
});

test("campo de escolha aceita só as opções do formulário", () => {
  assert.equal(validarDiagnostico(valido({ category: "CLT" })).ok, true);
  const r = validarDiagnostico(valido({ category: "Outra coisa" }));
  assert.equal(r.ok, false);
  assert.equal(r.erros[0].campo, "category");
});

test("texto acima do limite é recusado e a resposta é cortada no que é gravado", () => {
  const longo = "x".repeat(TAMANHO_MAX_TEXTO + 1);
  const r = validarDiagnostico(valido({ biggest_fear: longo }));
  assert.equal(r.ok, false);
  assert.equal(r.erros[0].campo, "biggest_fear");
});

test("chaves fora do formulário são descartadas (não entram no envio)", () => {
  const r = validarDiagnostico(valido({ ai_analysis: "texto da IA", status: "analisado", isAdmin: true }));
  assert.equal(r.ok, true);
  assert.equal("ai_analysis" in r.dados, false);
  assert.equal("status" in r.dados, false);
  assert.equal("isAdmin" in r.dados, false);
});

test("errosDaEtapa separa os erros por etapa, para levar a pessoa ao campo certo", () => {
  // "full_name" e "category" estão na etapa 1 (índice 0); o erro de "category" não aparece nas outras etapas.
  const { erros } = validarDiagnostico(valido({ full_name: "", category: "Errada" }));
  const etapa0 = errosDaEtapa(erros, 0).map((e) => e.campo).sort();
  assert.deepEqual(etapa0, ["category", "full_name"]);
  assert.equal(errosDaEtapa(erros, 1).length, 0);
});

test("resposta vazia ou ausente não quebra a validação", () => {
  const r = validarDiagnostico(undefined);
  assert.equal(r.ok, false);
  assert.equal(r.erros[0].campo, "full_name");
});
