// Formulário público de diagnóstico financeiro (#/diagnostico), sem login.
// O rascunho fica só no navegador da pessoa (localStorage) até o envio. O envio cria um documento em
// diagnosticos/ com status "novo", e as regras do Firestore recusam qualquer outro formato.
// Nenhuma resposta é registrada em console: só o código do erro, quando houver.
import { db, addDoc, collection, serverTimestamp } from "../firebase.js";
import { el, toast } from "../ui.js";
import { SECOES, CHAVES, validarDiagnostico, errosDaEtapa } from "../diagnostico-schema.js";
import { ir } from "../router.js";

const RASCUNHO = "diagnostico_draft_v1";
// Limite do envio nas regras (60 KB). Acima disso o documento seria recusado sem mensagem clara.
const TAMANHO_MAX_ENVIO = 55000;
// Versão do texto de consentimento. Se o texto mudar, troque a versão e atualize as regras (firestore.rules).
const VERSAO_CONSENTIMENTO = "v1";
const TEXTO_CONSENTIMENTO = "Concordo que a consultoria Acelerador Patrimonial use as informações deste formulário, inclusive dados pessoais, financeiros e de saúde, para elaborar meu diagnóstico patrimonial. Sei que posso pedir a correção ou a exclusão dos meus dados a qualquer momento, pelo canal de contato da consultoria.";

function lerRascunho() {
  try {
    const dados = JSON.parse(localStorage.getItem(RASCUNHO) || "null");
    return dados && typeof dados.respostas === "object" ? dados : null;
  } catch {
    return null;
  }
}

function gravarRascunho(respostas, etapa) {
  try {
    localStorage.setItem(RASCUNHO, JSON.stringify({ etapa, respostas }));
  } catch { /* armazenamento indisponível: o formulário segue sem rascunho */ }
}

function apagarRascunho() {
  try { localStorage.removeItem(RASCUNHO); } catch { /* nada a fazer */ }
}

// Cria o campo de acordo com o tipo do schema. Valores são colocados por propriedade, nunca como HTML.
function criarCampo(campo, valor, aoMudar) {
  const id = "diag-" + campo.key;
  let input;
  if (campo.type === "textarea") {
    input = el("textarea", { id, rows: "4", placeholder: campo.placeholder || "" });
  } else if (campo.type === "select" && campo.options) {
    input = el("select", { id },
      el("option", { value: "" }, "Selecione…"),
      ...campo.options.map((o) => el("option", { value: o }, o)),
    );
  } else {
    const tipo = campo.type === "date" ? "date" : campo.type === "email" ? "email" : "text";
    input = el("input", {
      id, type: tipo, placeholder: campo.placeholder || "",
      inputmode: campo.type === "money" ? "decimal" : null,
      autocomplete: campo.key === "email" ? "email" : null,
    });
  }
  input.value = valor || "";
  const evento = input.tagName === "SELECT" ? "change" : "input";
  input.addEventListener(evento, () => aoMudar(input.value));
  return input;
}

export function telaDiagnostico() {
  const rascunho = lerRascunho();
  const respostas = Object.fromEntries(CHAVES.map((k) => [k, ""]));
  if (rascunho) for (const k of CHAVES) respostas[k] = typeof rascunho.respostas[k] === "string" ? rascunho.respostas[k] : "";
  let etapa = Number.isInteger(rascunho?.etapa) && rascunho.etapa >= 0 && rascunho.etapa < SECOES.length ? rascunho.etapa : 0;
  let errosVisiveis = [];
  let enviando = false;
  let consentimento = false;
  // Campo oculto (honeypot): pessoas não veem nem preenchem. Robôs que preenchem todos os campos caem aqui.
  // Se vier preenchido, o envio é descartado sem aviso, e a tela de agradecimento aparece normalmente.
  const armadilha = el("input", {
    type: "text", name: "site_confirmacao", tabindex: "-1", autocomplete: "off", "aria-hidden": "true",
    style: "position:absolute;left:-10000px;width:1px;height:1px;opacity:0;",
  });

  const pagina = el("div", { class: "diag-pagina" });
  const cabecalho = el("header", { class: "diag-topo" },
    el("img", { src: "./img/ap-logo-escuro.svg", alt: "Acelerador Patrimonial" }),
    el("span", { class: "diag-sigilo" }, "Sigiloso"),
  );

  function salvarEtapa() {
    gravarRascunho(respostas, etapa);
  }

  function irPara(nova) {
    etapa = nova;
    errosVisiveis = [];
    salvarEtapa();
    desenhar();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function proxima() {
    const { erros } = validarDiagnostico(respostas);
    const daEtapa = errosDaEtapa(erros, etapa);
    if (daEtapa.length) {
      errosVisiveis = daEtapa;
      desenhar();
      toast(daEtapa[0].mensagem);
      return;
    }
    irPara(etapa + 1);
  }

  async function enviar() {
    if (enviando) return;
    if (armadilha.value.trim() !== "") {
      apagarRascunho();
      ir("#/obrigado");
      return;
    }
    if (!consentimento) {
      toast("Leia e aceite o tratamento dos seus dados para enviar.");
      return;
    }
    const { ok, erros, dados } = validarDiagnostico(respostas);
    if (!ok) {
      // Leva a pessoa à primeira etapa com erro.
      const primeira = SECOES.findIndex((s) => s.fields.some((f) => f.key === erros[0].campo));
      etapa = primeira < 0 ? 0 : primeira;
      errosVisiveis = errosDaEtapa(erros, etapa);
      salvarEtapa();
      desenhar();
      toast(erros[0].mensagem);
      return;
    }
    const registro = {
      nome: dados.full_name,
      email: dados.email.toLowerCase(),
      telefone: dados.phone,
      respostas: dados,
      status: "novo",
      criadoEm: serverTimestamp(),
      // A data de aceite é o próprio criadoEm. As regras exigem este campo com aceite verdadeiro.
      consentimento: { aceito: true, versao: VERSAO_CONSENTIMENTO },
    };
    const tamanho = new Blob([JSON.stringify(registro)]).size;
    if (tamanho > TAMANHO_MAX_ENVIO) {
      toast("Algum texto ficou longo demais. Resuma as respostas mais longas e envie de novo.");
      return;
    }
    enviando = true;
    desenhar();
    try {
      await addDoc(collection(db, "diagnosticos"), registro);
    } catch (err) {
      console.error("Falha ao enviar diagnóstico.", err?.code || "");
      enviando = false;
      desenhar();
      toast("Não foi possível enviar. Verifique a conexão e tente de novo.");
      return;
    }
    apagarRascunho();
    ir("#/obrigado");
  }

  function desenhar() {
    const total = SECOES.length;
    const secao = SECOES[etapa];
    const progresso = Math.round(((etapa + 1) / total) * 100);
    const erroDoCampo = (chave) => errosVisiveis.find((e) => e.campo === chave);

    const campos = secao.fields.map((campo) => {
      const erro = erroDoCampo(campo.key);
      const input = criarCampo(campo, respostas[campo.key], (v) => {
        respostas[campo.key] = v;
        salvarEtapa();
        if (erro) errosVisiveis = errosVisiveis.filter((e) => e.campo !== campo.key);
      });
      const largo = campo.type === "textarea" || campo.key === "full_name" || campo.key === "address" || campo.key === "dependents";
      return el("div", { class: "diag-campo" + (largo ? " diag-largo" : "") + (erro ? " diag-com-erro" : "") },
        el("label", { for: "diag-" + campo.key }, campo.label),
        input,
        erro ? el("span", { class: "diag-erro", role: "alert" }, erro.mensagem) : null,
      );
    });

    const ultima = etapa === total - 1;
    // Na última etapa, o envio só libera depois do aceite do tratamento dos dados.
    const botaoEnviar = el("button", {
      type: "button", class: "diag-enviar", disabled: enviando || !consentimento, onclick: enviar,
    }, enviando ? "Enviando..." : "Enviar diagnóstico");
    const consentimentoBloco = el("label", { class: "diag-consentimento", for: "diag-consentimento" },
      el("input", {
        type: "checkbox", id: "diag-consentimento", checked: consentimento || null,
        onchange: (e) => { consentimento = e.target.checked; botaoEnviar.disabled = enviando || !consentimento; },
      }),
      el("span", {}, TEXTO_CONSENTIMENTO),
    );
    pagina.replaceChildren(
      cabecalho,
      el("main", { class: "diag-conteudo" },
        armadilha,
        etapa === 0 ? el("div", { class: "diag-intro" },
          el("h1", {}, "Diagnóstico Financeiro"),
          el("p", {}, "Este formulário é sigiloso. Quanto maior a riqueza de informações, mais assertivo será o diagnóstico. Solicito a gentileza de enviar suas respostas em até 48 horas antes da nossa primeira reunião. Seu progresso é salvo automaticamente neste navegador."),
        ) : null,
        el("div", { class: "diag-progresso" },
          el("div", { class: "diag-progresso-texto" }, el("span", {}, `Etapa ${etapa + 1} de ${total}`), el("span", {}, progresso + "%")),
          el("div", { class: "diag-barra" }, el("div", { class: "diag-barra-cheia", style: `width:${progresso}%` })),
        ),
        el("section", { class: "diag-cartao" },
          el("h2", {}, secao.title),
          secao.description ? el("p", { class: "diag-descricao" }, secao.description) : null,
          el("div", { class: "diag-grade" }, ...campos),
          ultima ? consentimentoBloco : null,
          el("div", { class: "diag-nav" },
            el("button", { type: "button", class: "ghost", disabled: etapa === 0 || enviando, onclick: () => irPara(etapa - 1) }, "← Voltar"),
            ultima
              ? botaoEnviar
              : el("button", { type: "button", onclick: proxima }, "Próxima etapa →"),
          ),
        ),
        el("p", { class: "diag-rodape" }, "Suas informações são tratadas com sigilo. Dúvidas? Fale com a consultoria antes de enviar."),
      ),
    );
  }

  desenhar();
  return pagina;
}

export function telaObrigado() {
  return el("div", { class: "diag-pagina" },
    el("header", { class: "diag-topo" },
      el("img", { src: "./img/ap-logo-escuro.svg", alt: "Acelerador Patrimonial" }),
    ),
    el("main", { class: "diag-conteudo diag-obrigado" },
      el("div", { class: "diag-check", "aria-hidden": "true" }, "✓"),
      el("h1", {}, "Obrigado pelas respostas."),
      el("p", {}, "Você concluiu o seu primeiro passo. Essas informações vão contribuir para a personalização do seu atendimento consultivo e serão mantidas em sigilo."),
      el("a", { class: "diag-voltar", href: "#/" }, "Voltar ao início"),
    ),
  );
}
