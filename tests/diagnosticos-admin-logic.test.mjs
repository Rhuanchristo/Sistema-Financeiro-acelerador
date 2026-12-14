// Funções puras do painel de diagnósticos. Não precisa de emulador.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  resumirDiagnosticos, rotuloStatus, valorExibicao, montarRelatorio, formatarDataHora, respostasDoFormulario,
} from "../public/js/diagnosticos-admin-logic.js";
import { SECOES } from "../public/js/diagnostico-schema.js";

test("resumo conta novos, analisados e arquivados; status desconhecido conta como aguardando", () => {
  const r = resumirDiagnosticos([
    { status: "novo" }, { status: "analisado" }, { status: "arquivado" }, { status: "novo" }, {},
  ]);
  assert.deepEqual(r, { total: 5, novos: 3, analisados: 1, arquivados: 1 });
  assert.deepEqual(resumirDiagnosticos([]), { total: 0, novos: 0, analisados: 0, arquivados: 0 });
});

test("rótulos de status em português com fallback", () => {
  assert.equal(rotuloStatus("novo"), "Aguardando");
  assert.equal(rotuloStatus("analisado"), "Analisado");
  assert.equal(rotuloStatus("arquivado"), "Arquivado");
  assert.equal(rotuloStatus("qualquer"), "Aguardando");
});

test("valorExibicao: vazio vira null e data ISO vira dd/mm/aaaa", () => {
  const data = SECOES.flatMap((s) => s.fields).find((f) => f.type === "date");
  assert.equal(valorExibicao({ type: "text" }, "   "), null);
  assert.equal(valorExibicao({ type: "text" }, undefined), null);
  assert.equal(valorExibicao({ type: "text" }, "  Ana  "), "Ana");
  assert.equal(valorExibicao(data, "1985-03-09"), "09/03/1985");
  assert.equal(valorExibicao(data, "09/03/1985"), "09/03/1985");
});

test("relatório agrupa só as seções com respostas e mantém a ordem do formulário", () => {
  const rel = montarRelatorio({ full_name: "Paciente Fictício", monthly_income: "8000", exp_food: "" });
  const titulos = rel.map((s) => s.titulo);
  assert.equal(titulos[0], "Informações Pessoais");
  assert.ok(titulos.includes("Orçamento Mensal"));
  assert.equal(rel.flatMap((s) => s.itens).some((i) => i.chave === "exp_food"), false, "campo vazio fica de fora");
  const nome = rel[0].itens.find((i) => i.chave === "full_name");
  assert.equal(nome.valor, "Paciente Fictício");
});

test("relatório de respostas vazias não tem seções", () => {
  assert.deepEqual(montarRelatorio({}), []);
  assert.deepEqual(montarRelatorio(null), []);
});

test("data e hora: Timestamp, Date ou ausente", () => {
  const d = new Date(2026, 11, 14, 10, 30);
  assert.match(formatarDataHora({ toDate: () => d }), /14\/12\/2026/);
  assert.match(formatarDataHora(d), /14\/12\/2026/);
  assert.equal(formatarDataHora(undefined), "—");
  assert.equal(formatarDataHora({ toDate: () => new Date("x") }), "—");
});

test("respostas do formulário passam só chaves do schema", () => {
  const out = respostasDoFormulario({ full_name: "Ana", chave_estranha: "x", monthly_income: 5000 });
  assert.deepEqual(out, { full_name: "Ana", monthly_income: "5000" });
});
