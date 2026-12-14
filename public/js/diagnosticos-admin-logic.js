// Funções puras do painel de diagnósticos (sem Firebase e sem DOM), para teste em Node.
import { SECOES } from "./diagnostico-schema.js";

export const STATUS = {
  novo: "Aguardando",
  analisado: "Analisado",
  arquivado: "Arquivado",
};

// Totais exibidos no topo do painel. "Aguardando" inclui "novo" e registros sem status conhecido.
export function resumirDiagnosticos(lista) {
  const r = { total: lista.length, novos: 0, analisados: 0, arquivados: 0 };
  for (const d of lista) {
    if (d.status === "analisado") r.analisados++;
    else if (d.status === "arquivado") r.arquivados++;
    else r.novos++;
  }
  return r;
}

export function rotuloStatus(status) {
  return STATUS[status] || "Aguardando";
}

// Valor de um campo para exibição. Campos vazios viram null para o relatório não listar a linha.
export function valorExibicao(campo, bruto) {
  const v = typeof bruto === "string" ? bruto.trim() : "";
  if (!v) return null;
  if (campo.type === "date") {
    const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : v;
  }
  return v;
}

// Relatório agrupado nas 9 seções do formulário. Só entram seções com ao menos uma resposta preenchida.
export function montarRelatorio(respostas) {
  const origem = respostas && typeof respostas === "object" ? respostas : {};
  const secoes = [];
  for (const secao of SECOES) {
    const itens = [];
    for (const campo of secao.fields) {
      const valor = valorExibicao(campo, origem[campo.key]);
      if (valor !== null) itens.push({ chave: campo.key, rotulo: campo.label, valor });
    }
    if (itens.length) secoes.push({ id: secao.id, titulo: secao.title, itens });
  }
  return secoes;
}

// Data em texto pt-BR a partir de um Timestamp do Firestore (ou de um Date). Sem data, devolve "—".
export function formatarDataHora(ts) {
  const data = ts && typeof ts.toDate === "function" ? ts.toDate() : ts instanceof Date ? ts : null;
  if (!data || Number.isNaN(data.getTime())) return "—";
  return data.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

// Converte o que o administrador digitou no formulário de edição em valores gravados (mantém as chaves do schema).
export function respostasDoFormulario(valoresPorChave) {
  const out = {};
  for (const secao of SECOES) {
    for (const campo of secao.fields) {
      if (Object.prototype.hasOwnProperty.call(valoresPorChave, campo.key)) {
        out[campo.key] = String(valoresPorChave[campo.key] ?? "");
      }
    }
  }
  return out;
}
