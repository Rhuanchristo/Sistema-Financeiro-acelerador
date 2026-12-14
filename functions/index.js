// Funções do Firebase do Acelerador Patrimonial.
// A chave da Anthropic fica no Secret Manager (ANTHROPIC_API_KEY), nunca no código nem no navegador.
// Para configurar (não é feito automaticamente): firebase functions:secrets:set ANTHROPIC_API_KEY
import { onCall } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";
import { initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { gerarAnalise, criarChamadaIA } from "./lib/analise.js";

initializeApp();

const ANTHROPIC_API_KEY = defineSecret("ANTHROPIC_API_KEY");

export const gerarAnaliseDiagnostico = onCall(
  { secrets: [ANTHROPIC_API_KEY], region: "us-central1", timeoutSeconds: 120, memory: "512MiB", maxInstances: 5 },
  async (request) => {
    const db = getFirestore();
    return gerarAnalise({
      auth: request.auth,
      data: request.data,
      deps: {
        ehAdmin: async (email) => (await db.doc(`admins/${email}`).get()).exists,
        buscarDiagnostico: async (id) => {
          const snap = await db.doc(`diagnosticos/${id}`).get();
          return snap.exists ? snap.data() : null;
        },
        chamarIA: criarChamadaIA(() => ANTHROPIC_API_KEY.value()),
        salvar: (id, campos) => db.doc(`diagnosticos/${id}`).update({
          ...campos,
          analiseGeradaEm: FieldValue.serverTimestamp(),
        }),
      },
    });
  },
);
