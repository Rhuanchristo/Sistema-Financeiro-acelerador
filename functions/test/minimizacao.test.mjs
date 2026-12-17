// Garante que identificadores diretos não vão para a IA e que o prompt recebe só o primeiro nome.
import { test } from "node:test";
import assert from "node:assert/strict";
import { montarContexto, primeiroNome, CAMPOS_IDENTIFICADORES } from "../lib/analise.js";
import { montarEntrada } from "../lib/analise-local.js";

const respostas = {
  full_name: "Maria Aparecida da Silva",
  cpf: "123.456.789-00",
  phone: "27 99999-0000",
  email: "maria@exemplo.com",
  address: "Rua das Flores, 10",
  cep: "29000-000",
  birth_date: "1980-05-01",
  spouse_name: "João da Silva",
  spouse_cpf: "987.654.321-00",
  profession: "Médica anestesista",
  monthly_income: "45000",
};

test("contexto da IA não contém identificadores diretos", () => {
  const contexto = montarContexto(respostas);
  for (const valor of ["123.456.789-00", "27 99999-0000", "maria@exemplo.com", "Rua das Flores", "29000-000", "1980-05-01", "João da Silva", "987.654.321-00", "Maria Aparecida"]) {
    assert.equal(contexto.includes(valor), false, `vazou: ${valor}`);
  }
});

test("contexto mantém dados úteis para a análise", () => {
  const contexto = montarContexto(respostas);
  assert.ok(contexto.includes("Médica anestesista"));
  assert.ok(contexto.includes("45000"));
});

test("lista de identificadores cobre os campos pessoais do schema", () => {
  for (const chave of ["full_name", "cpf", "phone", "email", "address", "cep", "birth_date", "spouse_cpf"]) {
    assert.ok(CAMPOS_IDENTIFICADORES.includes(chave), chave);
  }
});

test("primeiroNome usa só a primeira palavra", () => {
  assert.equal(primeiroNome("  Maria Aparecida da Silva "), "Maria");
  assert.equal(primeiroNome(""), "cliente");
  assert.equal(primeiroNome(undefined), "cliente");
});

test("entrada da análise local usa só o primeiro nome e não traz CPF", () => {
  const { sistema, usuario } = montarEntrada({ nome: "Maria Aparecida da Silva", respostas });
  assert.ok(sistema.includes("Maria"));
  assert.equal(sistema.includes("Aparecida"), false);
  assert.equal(usuario.includes("123.456.789-00"), false);
});
