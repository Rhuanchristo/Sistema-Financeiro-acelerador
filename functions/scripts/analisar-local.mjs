#!/usr/bin/env node
// Gera a análise de diagnósticos usando o Claude Code deste computador (sua assinatura).
// Uso (dentro da pasta functions/):
//   node scripts/analisar-local.mjs --listar
//   node scripts/analisar-local.mjs --id <idDoDiagnostico>        (gera ou refaz a análise desse diagnóstico)
//   node scripts/analisar-local.mjs --pendentes                    (só os que ainda não têm análise)
// Opções: --modelo <nome>   (opcional, ex.: sonnet ou opus)
// Para testar sem produção: FIRESTORE_EMULATOR_HOST=127.0.0.1:8085 node scripts/analisar-local.mjs ...
// Credencial: gcloud auth application-default login (uma vez, com a conta do administrador).
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { montarEntrada, chamarClaude, textoValido } from "../lib/analise-local.js";

const PROJETO_PRODUCAO = "dashboard-financeiro-faaa2";
const emulador = Boolean(process.env.FIRESTORE_EMULATOR_HOST);

function lerArgs(argv) {
  const out = { listar: false, pendentes: false, id: null, modelo: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--listar") out.listar = true;
    else if (a === "--pendentes") out.pendentes = true;
    else if (a === "--id") out.id = argv[++i];
    else if (a === "--modelo") out.modelo = argv[++i];
    else throw new Error("Opção desconhecida: " + a);
  }
  if (!out.listar && !out.pendentes && !out.id) throw new Error("Informe --listar, --pendentes ou --id <identificador>.");
  return out;
}

async function main() {
  const args = lerArgs(process.argv.slice(2));
  // No emulador não há credencial: o SDK usa FIRESTORE_EMULATOR_HOST. Em produção, usa a credencial do gcloud.
  initializeApp(emulador
    ? { projectId: "demo-financeiro" }
    : { credential: applicationDefault(), projectId: PROJETO_PRODUCAO });
  const db = getFirestore();
  const colecao = db.collection("diagnosticos");
  console.log(emulador ? "Usando o emulador local." : "Usando o banco de PRODUÇÃO (" + PROJETO_PRODUCAO + ").");

  if (args.listar) {
    const snap = await colecao.get();
    for (const d of snap.docs) {
      const dados = d.data();
      console.log(`${d.id}\t${dados.status || "—"}\t${dados.analise ? "com análise" : "sem análise"}`);
    }
    console.log(`Total: ${snap.size}`);
    return;
  }

  let ids = [];
  if (args.id) {
    ids = [args.id];
  } else {
    const snap = await colecao.get();
    ids = snap.docs.filter((d) => !d.data().analise).map((d) => d.id);
    console.log(`Pendentes: ${ids.length}`);
  }

  let ok = 0;
  let falhas = 0;
  for (const id of ids) {
    try {
      const ref = colecao.doc(id);
      const snap = await ref.get();
      if (!snap.exists) { console.log(`${id}: não encontrado.`); falhas++; continue; }
      const entrada = montarEntrada(snap.data());
      const texto = await chamarClaude({ entrada, modelo: args.modelo });
      if (!textoValido(texto)) {
        console.log(`${id}: resposta incompleta. A análise anterior foi mantida.`);
        falhas++;
        continue;
      }
      await ref.update({ analise: texto, status: "analisado", analiseGeradaEm: FieldValue.serverTimestamp() });
      console.log(`${id}: análise gravada.`);
      ok++;
    } catch (err) {
      console.log(`${id}: ${err.message}`);
      falhas++;
    }
  }
  console.log(`Concluído. Gravadas: ${ok}. Com erro: ${falhas}.`);
  if (falhas > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error("Erro: " + err.message);
  process.exit(1);
});
