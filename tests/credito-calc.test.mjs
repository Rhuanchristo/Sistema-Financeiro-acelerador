// Testes dos cálculos de consórcio (public/js/credito-calc.js). Dados fictícios.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  totaisCarta, parcelasIniciais, ehRegistroInicial, reajustesAplicados, fatorReajuste, indicadoresCredito,
} from "../public/js/credito-calc.js";

const ANO = new Date().getFullYear();
const perto = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg ?? ""} esperado ${b}, veio ${a}`);

test("totaisCarta: soma pagamentos, calcula falta e marca quitado", () => {
  const t = totaisCarta({ valorDivida: 1000, pagamentos: [{ valor: 300 }, { valor: 200 }] });
  assert.equal(t.pago, 500);
  assert.equal(t.falta, 500);
  assert.equal(t.quitado, false);

  const quitada = totaisCarta({ valorDivida: 1000, pagamentos: [{ valor: 600 }, { valor: 400 }] });
  assert.equal(quitada.falta, 0);
  assert.equal(quitada.quitado, true);
});

test("totaisCarta: carta sem dívida informada não aparece como quitada", () => {
  const t = totaisCarta({ valorDivida: 0, pagamentos: [] });
  assert.equal(t.quitado, false);
  assert.equal(t.falta, 0);
});

test("totaisCarta aplica os reajustes de janeiro ao crédito e à parcela", () => {
  const c = {
    dataAquisicao: `${ANO - 2}-03-10`,
    valorCredito: 100000,
    valorParcela: 1000,
    valorDivida: 0,
    pagamentos: [],
    reajustes: [
      { ano: ANO - 1, incCredito: 10, incParcela: 5 },
      { ano: ANO, incCredito: 10, incParcela: 0 },
    ],
  };
  const t = totaisCarta(c);
  perto(t.creditoCorrigido, 100000 * 1.1 * 1.1, "crédito corrigido");
  perto(t.parcelaCorrigida, 1000 * 1.05, "parcela corrigida");
});

test("reajustesAplicados ignora o ano da aquisição, anos futuros e ordena", () => {
  const c = {
    dataAquisicao: `${ANO - 2}-01-15`,
    reajustes: [
      { ano: ANO + 1, incCredito: 99 },
      { ano: ANO, incCredito: 3 },
      { ano: ANO - 2, incCredito: 50 },
      { ano: ANO - 1, incCredito: 2 },
    ],
  };
  const aplicados = reajustesAplicados(c);
  assert.deepEqual(aplicados.map((r) => r.ano), [ANO - 1, ANO]);
});

test("fatorReajuste compõe percentuais sucessivos", () => {
  perto(fatorReajuste([{ incCredito: 10 }, { incCredito: 10 }], "incCredito"), 1.21, "10% + 10%");
  assert.equal(fatorReajuste([], "incCredito"), 1);
});

test("parcelasIniciais gera uma parcela por mês e respeita o último dia do mês", () => {
  const p = parcelasIniciais("2026-01-31", 3, 500);
  assert.deepEqual(p.map((x) => x.data), ["2026-01-31", "2026-02-28", "2026-03-31"]);
  assert.deepEqual(p.map((x) => x.obs), [
    "Parcela 1 (registro inicial)", "Parcela 2 (registro inicial)", "Parcela 3 (registro inicial)",
  ]);
  assert.ok(p.every((x) => x.valor === 500));
});

test("parcelasIniciais vira o ano corretamente", () => {
  const p = parcelasIniciais("2026-11-15", 3, 100);
  assert.deepEqual(p.map((x) => x.data), ["2026-11-15", "2026-12-15", "2027-01-15"]);
});

test("ehRegistroInicial reconhece só as parcelas do cadastro", () => {
  assert.equal(ehRegistroInicial({ obs: "Parcela 1 (registro inicial)" }), true);
  assert.equal(ehRegistroInicial({ obs: "Pagamento extra" }), false);
  assert.equal(ehRegistroInicial({}), false);
});

test("indicadoresCredito conta cartas, contempladas e o lucro da contemplada", () => {
  const cartas = [
    { valorCredito: 200000, valorDivida: 120000, contemplada: true, pagamentos: [{ valor: 1000 }] },
    { valorCredito: 100000, valorDivida: 60000, contemplada: false, pagamentos: [{ valor: 500 }, { valor: 500 }] },
  ];
  const r = indicadoresCredito(cartas);
  assert.equal(r.qtdCartas, 2);
  assert.equal(r.creditoContratado, 300000);
  assert.equal(r.qtdContempladas, 1);
  assert.equal(r.creditoContemplado, 200000);
  assert.equal(r.lucro, 200000 - 120000);
  assert.equal(r.totalPago, 2000);
  assert.equal(r.qtdParcelas, 3);
});

test("indicadoresCredito aceita lista vazia ou ausente", () => {
  const r = indicadoresCredito(undefined);
  assert.equal(r.qtdCartas, 0);
  assert.equal(r.lucro, 0);
  assert.equal(r.qtdParcelas, 0);
});
