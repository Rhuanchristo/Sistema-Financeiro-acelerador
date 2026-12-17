// Análise local: usa o Claude Code instalado no computador (login da assinatura), sem a API paga.
// Não importa Firebase: o script de linha de comando (scripts/analisar-local.mjs) cuida do banco.
import { spawn } from "node:child_process";
import { promptSistema } from "./prompt.js";
import { montarContexto, primeiroNome } from "./analise.js";

export const TAMANHO_MIN_ANALISE = 200;
export const TAMANHO_MAX_ANALISE = 60000;
export const INSTRUCAO_CLI = "Siga as instruções recebidas na entrada e responda somente com a análise, em português.";

// Monta o texto que vai para o Claude Code: instruções de sistema + respostas do cliente.
export function montarEntrada(diagnostico) {
  const nome = primeiroNome(diagnostico?.nome || diagnostico?.respostas?.full_name);
  const contexto = montarContexto(diagnostico?.respostas);
  if (!contexto) throw new Error("Diagnóstico sem respostas preenchidas.");
  return { sistema: promptSistema(nome), usuario: `Respostas do cliente ${nome}:\n${contexto}` };
}

// Remove chaves de API do ambiente: sem elas o Claude Code usa o login da assinatura, nunca a API paga.
export function ambienteSemChaveDeApi(env = process.env) {
  const limpo = { ...env };
  delete limpo.ANTHROPIC_API_KEY;
  delete limpo.ANTHROPIC_AUTH_TOKEN;
  return limpo;
}

export function textoValido(texto) {
  return typeof texto === "string" && texto.trim().length >= TAMANHO_MIN_ANALISE && texto.length <= TAMANHO_MAX_ANALISE;
}

// Roda "claude -p" com a entrada pela entrada padrão. Resolve com o texto da resposta.
export function chamarClaude({ entrada, modelo, comando = "claude", timeoutMs = 600000, env = ambienteSemChaveDeApi() }) {
  const args = ["-p", INSTRUCAO_CLI];
  if (modelo) args.push("--model", modelo);
  return new Promise((resolve, reject) => {
    const filho = spawn(comando, args, { env, stdio: ["pipe", "pipe", "pipe"] });
    let saida = "";
    let erro = "";
    const relogio = setTimeout(() => filho.kill("SIGTERM"), timeoutMs);
    filho.stdout.on("data", (d) => { saida += d; });
    filho.stderr.on("data", (d) => { erro += d; });
    filho.on("error", (err) => { clearTimeout(relogio); reject(new Error("Não foi possível executar o Claude Code: " + err.message)); });
    filho.on("close", (codigo) => {
      clearTimeout(relogio);
      if (codigo !== 0) {
        // Mensagem curta, sem repetir a entrada nem possíveis chaves.
        return reject(new Error("O Claude Code terminou com erro (código " + codigo + "). " + erro.trim().slice(0, 300)));
      }
      resolve(saida.trim());
    });
    filho.stdin.end(entrada.sistema + "\n\n" + entrada.usuario);
  });
}
