// Registro de auditoria: guarda no histórico (coleção "auditoria") as ações feitas pelo administrador.
// Só guarda o tipo da ação, o alvo (caminho do documento) e detalhes pequenos (sem conteúdo dos dados).
// As regras permitem apenas criar e ler; nada é alterado nem apagado depois de gravado.
import { auth, db, collection, addDoc, serverTimestamp } from "./firebase.js";

export async function registrarAuditoria(acao, alvo, detalhes = {}) {
  const ator = auth.currentUser?.email?.toLowerCase();
  if (!ator) return;
  try {
    await addDoc(collection(db, "auditoria"), { acao, alvo, ator, detalhes, criadoEm: serverTimestamp() });
  } catch (err) {
    console.error("Falha ao registrar auditoria:", err);
  }
}
