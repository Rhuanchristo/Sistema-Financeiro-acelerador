// Painel do administrador para os diagnósticos enviados pelo formulário público.
// Lista, relatório, edição de respostas, troca de status, impressão e exclusão (com confirmação explícita).
import { el, setView, abrirModal, toast, acao } from "../ui.js";
import { db, functions, httpsCallable, collection, doc, getDoc, getDocs, updateDoc, deleteDoc, query, orderBy } from "../firebase.js";
import { SECOES, validarDiagnostico } from "../diagnostico-schema.js";
import { hashAdmin } from "../router.js";
import { shellAdmin } from "../layout.js";
import {
  resumirDiagnosticos, rotuloStatus, montarRelatorio, formatarDataHora, respostasDoFormulario,
} from "../diagnosticos-admin-logic.js";

const colecao = () => collection(db, "diagnosticos");

// Lista de diagnósticos, do mais recente para o mais antigo.
export async function montarDiagnosticosAdmin(user, slot, id = null) {
  setView(shellAdmin(user, "diagnosticos", slot));
  if (id) return mostrarDetalhe(slot, id);
  return mostrarLista(slot);
}

async function mostrarLista(slot) {
  let docs;
  try {
    const snap = await getDocs(query(colecao(), orderBy("criadoEm", "desc")));
    docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.error(err);
    return slot.replaceChildren(el("p", { class: "muted", role: "alert" }, "Não foi possível carregar os diagnósticos. Tente novamente."));
  }

  const r = resumirDiagnosticos(docs);
  const kpis = el("div", { class: "kpis" },
    cartao("Recebidos", r.total),
    cartao("Aguardando", r.novos),
    cartao("Analisados", r.analisados),
    cartao("Arquivados", r.arquivados),
  );

  const linhas = docs.map((d) => {
    const abrir = () => { location.hash = hashDiagnostico(d.id); };
    return el("tr", {
      class: "clicavel",
      tabindex: "0",
      style: "cursor:pointer",
      onclick: abrir,
      onkeydown: (e) => { if (e.key === "Enter") abrir(); },
    },
    el("td", { "data-label": "Nome" }, d.nome || "—"),
    el("td", { "data-label": "E-mail" }, d.email || "—"),
    el("td", { "data-label": "Telefone" }, d.telefone || "—"),
    el("td", { "data-label": "Recebido em" }, formatarDataHora(d.criadoEm)),
    el("td", { "data-label": "Status" }, rotuloStatus(d.status)));
  });

  const corpo = docs.length
    ? el("table", { class: "tabela" },
      el("thead", {}, el("tr", {}, el("th", {}, "Nome"), el("th", {}, "E-mail"), el("th", {}, "Telefone"), el("th", {}, "Recebido em"), el("th", {}, "Status"))),
      el("tbody", {}, linhas))
    : el("p", { class: "muted" }, "Nenhum diagnóstico recebido ainda. Quando um médico preencher o formulário público, ele aparece aqui.");

  slot.replaceChildren(el("div", {}, kpis, corpo));
}

function cartao(rotulo, valor) {
  return el("div", { class: "kpi" }, el("span", {}, rotulo), el("strong", {}, String(valor)));
}

export function hashDiagnostico(id) {
  return hashAdmin("diagnosticos") + "/" + encodeURIComponent(id);
}

async function mostrarDetalhe(slot, id) {
  let dados;
  try {
    const snap = await getDoc(doc(db, "diagnosticos", id));
    if (!snap.exists()) {
      return slot.replaceChildren(el("p", { class: "muted" }, "Diagnóstico não encontrado. ", el("a", { href: hashAdmin("diagnosticos") }, "Voltar à lista")));
    }
    dados = snap.data();
  } catch (err) {
    console.error(err);
    return slot.replaceChildren(el("p", { class: "muted", role: "alert" }, "Não foi possível abrir este diagnóstico. Tente novamente."));
  }

  const respostas = dados.respostas || {};
  const barra = el("div", { class: "no-print", style: "display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px" },
    el("a", { href: hashAdmin("diagnosticos") }, "← Voltar à lista"),
    el("button", { type: "button", class: "btn", onclick: () => abrirEdicao(id, respostas, () => montarDetalheAtual(slot, id)) }, "Editar respostas"),
    el("button", { type: "button", class: "btn", onclick: () => window.print() }, "Imprimir relatório"),
    el("button", { type: "button", class: "btn", onclick: () => abrirExclusao(id, dados.nome, () => (location.hash = hashAdmin("diagnosticos"))) }, "Excluir"),
  );

  const statusBotoes = el("div", { class: "no-print", style: "display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px" },
    el("span", {}, "Status: ", el("strong", {}, rotuloStatus(dados.status))),
    ...["novo", "analisado", "arquivado"].filter((s) => s !== dados.status).map((s) =>
      el("button", {
        type: "button",
        class: "btn",
        onclick: (e) => acao(e.currentTarget, async () => {
          await updateDoc(doc(db, "diagnosticos", id), { status: s });
          toast("Status atualizado para " + rotuloStatus(s) + ".");
          montarDetalheAtual(slot, id);
        }),
      }, "Marcar como " + rotuloStatus(s).toLowerCase())),
  );

  const cabecalho = el("div", { style: "margin-bottom:12px" },
    el("h2", { style: "margin:0 0 6px" }, dados.nome || "Sem nome"),
    el("p", { class: "muted", style: "margin:0" }, [dados.email, dados.telefone].filter(Boolean).join(" · ") || "Sem contato"),
    el("p", { class: "muted", style: "margin:4px 0 0" }, "Recebido em " + formatarDataHora(dados.criadoEm)),
  );

  const botaoIA = el("button", {
    type: "button",
    class: "btn primario no-print",
    onclick: () => confirmarAnaliseIA(id, dados.nome, () => montarDetalheAtual(slot, id)),
  }, dados.analise ? "Gerar nova análise por IA" : "Gerar análise por IA");
  const blocoIA = el("section", { style: "margin-bottom:18px" },
    el("h3", { style: "margin:0 0 8px;border-bottom:1px solid var(--linha);padding-bottom:4px" }, "Análise por IA"),
    dados.analise
      ? el("div", {},
        el("p", { class: "muted", style: "margin:0 0 8px" }, "Gerada em " + formatarDataHora(dados.analiseGeradaEm) + ". Revise antes de enviar ao cliente."),
        el("div", { style: "white-space:pre-wrap;line-height:1.5" }, dados.analise))
      : el("p", { class: "muted" }, "Ainda não há análise para este diagnóstico."),
    el("div", { style: "margin-top:10px" }, botaoIA),
  );

  const relatorio = montarRelatorio(respostas);
  const corpoRelatorio = relatorio.length
    ? relatorio.map((secao) => el("section", { style: "margin-bottom:18px" },
      el("h3", { style: "margin:0 0 8px;border-bottom:1px solid var(--linha);padding-bottom:4px" }, secao.titulo),
      el("dl", { style: "display:grid;grid-template-columns:minmax(160px,40%) 1fr;gap:6px 14px;margin:0" },
        secao.itens.flatMap((i) => [el("dt", { style: "font-weight:600" }, i.rotulo), el("dd", { style: "margin:0;white-space:pre-wrap" }, i.valor)])),
    ))
    : el("p", { class: "muted" }, "Este diagnóstico ainda não tem respostas preenchidas.");

  slot.replaceChildren(el("div", {}, barra, statusBotoes, cabecalho, blocoIA, corpoRelatorio));
}

// Recarrega o detalhe depois de uma alteração (sem sair da página).
async function montarDetalheAtual(slot, id) {
  slot.replaceChildren(el("p", { class: "muted" }, "Carregando..."));
  return mostrarDetalhe(slot, id);
}

// Edição de respostas: usa as mesmas regras de validação do formulário público.
function abrirEdicao(id, respostasAtuais, aoSalvar) {
  const campos = {};
  const erroBox = el("div", { role: "alert", style: "color:var(--vermelho);margin:8px 0" });
  const secoes = SECOES.map((secao) => el("fieldset", { style: "border:0;padding:0;margin:0 0 16px" },
    el("legend", { style: "font-weight:600;margin-bottom:8px" }, secao.title),
    secao.fields.map((campo) => {
      const valor = respostasAtuais[campo.key] ?? "";
      const id2 = "ed-" + campo.key;
      let input;
      if (campo.type === "textarea") input = el("textarea", { id: id2, rows: "2", style: "width:100%" }, valor);
      else if (campo.type === "select") {
        input = el("select", { id: id2, style: "width:100%" },
          el("option", { value: "" }, "—"),
          (campo.options || []).map((o) => el("option", { value: o, selected: o === valor ? true : null }, o)));
      } else {
        const tipo = campo.type === "date" ? "date" : campo.type === "email" ? "email" : "text";
        input = el("input", { id: id2, type: tipo, value: valor, style: "width:100%" });
      }
      campos[campo.key] = input;
      return el("div", { style: "margin-bottom:10px" }, el("label", { for: id2, style: "display:block;font-size:13px;margin-bottom:4px" }, campo.label), input);
    }),
  ));

  const modal = abrirModal({
    titulo: "Editar respostas",
    largura: 760,
    conteudo: [
      el("p", { class: "muted" }, "Alterações feitas aqui valem para o relatório. O histórico de envio não muda."),
      erroBox,
      el("div", { style: "max-height:60vh;overflow:auto;padding-right:6px" }, secoes),
      el("div", { style: "display:flex;gap:8px;justify-content:flex-end;margin-top:12px" },
        el("button", { type: "button", class: "btn", onclick: () => modal.fechar() }, "Cancelar"),
        el("button", {
          type: "button",
          class: "btn primario",
          onclick: (e) => acao(e.currentTarget, async () => {
            const valores = {};
            for (const [k, n] of Object.entries(campos)) valores[k] = n.value;
            const v = validarDiagnostico(respostasDoFormulario(valores));
            if (!v.ok) {
              erroBox.replaceChildren(...v.erros.slice(0, 5).map((e2) => el("p", {}, e2.mensagem)));
              return;
            }
            await updateDoc(doc(db, "diagnosticos", id), {
              nome: v.dados.full_name,
              email: v.dados.email.toLowerCase(),
              telefone: v.dados.phone || "",
              respostas: v.dados,
            });
            modal.fechar();
            toast("Respostas salvas.");
            aoSalvar();
          }),
        }, "Salvar"),
      ),
    ],
  });
}

// Exclusão só depois de confirmar o nome do diagnóstico, porque não há como desfazer.
function abrirExclusao(id, nome, aoExcluir) {
  const campo = el("input", { type: "text", "aria-label": "Digite o nome para confirmar", placeholder: nome || "" , style: "width:100%" });
  const erroBox = el("div", { role: "alert", style: "color:var(--vermelho)" });
  const modal = abrirModal({
    titulo: "Excluir diagnóstico",
    conteudo: [
      el("p", {}, "Esta ação apaga o diagnóstico definitivamente e não pode ser desfeita."),
      el("p", {}, "Para confirmar, digite o nome exato: ", el("strong", {}, nome || "(sem nome)")),
      campo,
      erroBox,
      el("div", { style: "display:flex;gap:8px;justify-content:flex-end;margin-top:12px" },
        el("button", { type: "button", class: "btn", onclick: () => modal.fechar() }, "Cancelar"),
        el("button", {
          type: "button",
          class: "btn",
          onclick: (e) => acao(e.currentTarget, async () => {
            if (campo.value.trim() !== String(nome || "").trim()) {
              erroBox.textContent = "O nome digitado não confere.";
              return;
            }
            await deleteDoc(doc(db, "diagnosticos", id));
            modal.fechar();
            toast("Diagnóstico excluído.");
            aoExcluir();
          }),
        }, "Excluir definitivamente"),
      ),
    ],
  });
}

// Gera a análise pela função. Pede confirmação antes, porque cada chamada usa a API paga da Anthropic.
function confirmarAnaliseIA(id, nome, aoConcluir) {
  const modal = abrirModal({
    titulo: "Gerar análise por IA",
    conteudo: [
      el("p", {}, "A IA vai ler as respostas de " + (nome || "este cliente") + " e escrever uma análise em português."),
      el("p", { class: "muted" }, "Cada geração tem custo na API da Anthropic. A análise anterior só é trocada se a nova chegar completa."),
      el("div", { style: "display:flex;gap:8px;justify-content:flex-end;margin-top:12px" },
        el("button", { type: "button", class: "btn", onclick: () => modal.fechar() }, "Cancelar"),
        el("button", {
          type: "button",
          class: "btn primario",
          onclick: (e) => acao(e.currentTarget, async () => {
            const gerar = httpsCallable(functions, "gerarAnaliseDiagnostico", { timeout: 120000 });
            try {
              await gerar({ diagnosticoId: id });
            } catch (err) {
              console.error(err);
              modal.fechar();
              toast(mensagemErroIA(err));
              return;
            }
            modal.fechar();
            toast("Análise gerada.");
            aoConcluir();
          }),
        }, "Gerar"),
      ),
    ],
  });
}

// Mensagem curta para o administrador, sem detalhes técnicos.
function mensagemErroIA(err) {
  const code = err && err.code ? String(err.code) : "";
  if (code.endsWith("resource-exhausted")) return "A IA atingiu o limite de uso. Tente em alguns minutos.";
  if (code.endsWith("failed-precondition")) return err.message || "A IA não está pronta para uso.";
  if (code.endsWith("unavailable") || code.endsWith("internal")) return err.message || "A IA está indisponível. A análise anterior foi mantida.";
  if (code.endsWith("permission-denied") || code.endsWith("unauthenticated")) return "Sem permissão para gerar a análise.";
  return "Não foi possível gerar a análise. Tente novamente.";
}
