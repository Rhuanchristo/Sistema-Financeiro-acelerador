// Cálculos do consórcio (crédito): puros, sem tela nem Firebase, para testar em Node.
// Usados por public/js/views/credito.js.
import { num } from "./format.js";

const soma = (lista) => lista.reduce((s, x) => s + num(x), 0);

// Totais de uma carta: pago = soma das parcelas registradas; falta = dívida menos o pago (nunca negativo).
export function totaisCarta(c) {
  const pagamentos = Array.isArray(c.pagamentos) ? c.pagamentos : [];
  const pago = soma(pagamentos.map((p) => p.valor));
  const divida = num(c.valorDivida);
  const aplicados = reajustesAplicados(c);
  return {
    pagamentos, pago, divida, falta: Math.max(0, divida - pago), quitado: divida > 0 && pago >= divida,
    aplicados,
    creditoCorrigido: num(c.valorCredito) * fatorReajuste(aplicados, "incCredito"),
    parcelaCorrigida: num(c.valorParcela) * fatorReajuste(aplicados, "incParcela"),
  };
}

// ---------- Formulários ----------
// Gera as parcelas já pagas no cadastro: a primeira na data de aquisição e as seguintes mês a mês.
export function parcelasIniciais(dataAquisicao, quantidade, valor) {
  const [a, m, d] = dataAquisicao.split("-").map(Number);
  const out = [];
  for (let i = 0; i < quantidade; i++) {
    const ano = a + Math.floor((m - 1 + i) / 12);
    const mes = (m - 1 + i) % 12;
    const ultimoDia = new Date(ano, mes + 1, 0).getDate();
    const dia = Math.min(d, ultimoDia);
    const iso = ano + "-" + String(mes + 1).padStart(2, "0") + "-" + String(dia).padStart(2, "0");
    out.push({ data: iso, valor, obs: "Parcela " + (i + 1) + " (registro inicial)" });
  }
  return out;
}

// Parcelas criadas pelo registro inicial (ao cadastrar a carta). Só elas são trocadas na edição.
export const ehRegistroInicial = (p) => String(p.obs || "").endsWith("(registro inicial)");

// Reajustes de janeiro (INCC): só valem a partir do ano seguinte ao da aquisição e até o ano atual.
export function reajustesAplicados(c) {
  const anoAtual = new Date().getFullYear();
  const anoAquisicao = Number(String(c.dataAquisicao || "").slice(0, 4)) || anoAtual;
  return (Array.isArray(c.reajustes) ? c.reajustes : [])
    .filter((r) => Number(r.ano) > anoAquisicao && Number(r.ano) <= anoAtual)
    .sort((a, b) => Number(a.ano) - Number(b.ano));
}

export const fatorReajuste = (lista, campo) => lista.reduce((f, r) => f * (1 + num(r[campo]) / 100), 1);

// Indicadores do dashboard de Crédito.
// Lucro no crédito = crédito das cartas contempladas menos a dívida total dessas cartas.
export function indicadoresCredito(cartas) {
  const lista = cartas || [];
  const contempladas = lista.filter((c) => c.contemplada);
  const todosPagamentos = lista.flatMap((c) => totaisCarta(c).pagamentos);
  const creditoContratado = soma(lista.map((c) => c.valorCredito));
  const creditoContemplado = soma(contempladas.map((c) => c.valorCredito));
  const dividaContempladas = soma(contempladas.map((c) => c.valorDivida));
  return {
    qtdCartas: lista.length,
    creditoContratado,
    qtdContempladas: contempladas.length,
    creditoContemplado,
    totalPago: soma(todosPagamentos.map((p) => p.valor)),
    qtdParcelas: todosPagamentos.length,
    lucro: creditoContemplado - dividaContempladas,
    pagamentos: todosPagamentos,
  };
}
