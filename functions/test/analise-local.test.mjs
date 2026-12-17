// Análise local com o Claude Code. Usa um "claude" falso (script) para não gastar nada nem depender do login.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, chmodSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  montarEntrada, ambienteSemChaveDeApi, textoValido, chamarClaude, TAMANHO_MIN_ANALISE,
} from "../lib/analise-local.js";

const TEXTO_OK = "## Panorama Geral\n" + "Análise de teste com dados fictícios. ".repeat(10);

function claudeFalso({ saida = TEXTO_OK, codigo = 0, stderr = "" } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "claude-falso-"));
  const registro = join(dir, "registro.json");
  const script = `#!/usr/bin/env node
const fs = require("node:fs");
let entrada = "";
process.stdin.on("data", (d) => { entrada += d; });
process.stdin.on("end", () => {
  fs.writeFileSync(${JSON.stringify(registro)}, JSON.stringify({
    args: process.argv.slice(2),
    temChaveApi: Boolean(process.env.ANTHROPIC_API_KEY),
    entrada,
  }));
  if (${codigo} !== 0) { process.stderr.write(${JSON.stringify(stderr)}); process.exit(${codigo}); }
  process.stdout.write(${JSON.stringify(saida)});
});
`;
  const caminho = join(dir, "claude");
  writeFileSync(caminho, script);
  chmodSync(caminho, 0o755);
  return { dir, registro };
}

async function comFalso(falso, fn) {
  const antes = process.env.PATH;
  process.env.PATH = falso.dir + ":" + antes;
  try { return await fn(); } finally { process.env.PATH = antes; }
}

test("montarEntrada inclui só respostas preenchidas e o nome do cliente", () => {
  const e = montarEntrada({ nome: "Paciente Fictício", respostas: { full_name: "Paciente Fictício", monthly_income: "8000", exp_food: "" } });
  assert.match(e.sistema, /Paciente/);
  assert.equal(e.sistema.includes("Fictício"), false, "só o primeiro nome vai para a IA");
  assert.match(e.usuario, /- Renda líquida mensal .*: 8000/);
  assert.equal(e.usuario.includes("Alimentação"), false);
});

test("montarEntrada recusa diagnóstico sem respostas", () => {
  assert.throws(() => montarEntrada({ nome: "X", respostas: {} }), /sem respostas/);
});

test("ambienteSemChaveDeApi remove as chaves de API e mantém o resto", () => {
  const env = ambienteSemChaveDeApi({ ANTHROPIC_API_KEY: "x", ANTHROPIC_AUTH_TOKEN: "y", PATH: "/bin" });
  assert.equal("ANTHROPIC_API_KEY" in env, false);
  assert.equal("ANTHROPIC_AUTH_TOKEN" in env, false);
  assert.equal(env.PATH, "/bin");
});

test("textoValido aceita só texto dentro do tamanho", () => {
  assert.equal(textoValido(TEXTO_OK), true);
  assert.equal(textoValido("curto"), false);
  assert.equal(textoValido("x".repeat(TAMANHO_MIN_ANALISE)), true);
  assert.equal(textoValido(null), false);
  assert.equal(textoValido("   "), false);
});

test("chamarClaude usa -p, envia a entrada pela entrada padrão e devolve o texto", async () => {
  const falso = claudeFalso();
  const entrada = { sistema: "SISTEMA", usuario: "USUARIO" };
  const texto = await comFalso(falso, () => chamarClaude({ entrada }));
  assert.equal(texto, TEXTO_OK.trim());
  const reg = JSON.parse(readFileSync(falso.registro, "utf8"));
  assert.equal(reg.args[0], "-p");
  assert.equal(reg.entrada, "SISTEMA\n\nUSUARIO");
});

test("chamarClaude nunca repassa a chave de API ao Claude Code", async () => {
  const falso = claudeFalso();
  const antes = process.env.ANTHROPIC_API_KEY;
  process.env.ANTHROPIC_API_KEY = "chave-falsa-de-teste";
  try {
    await comFalso(falso, () => chamarClaude({ entrada: { sistema: "a", usuario: "b" } }));
  } finally {
    if (antes === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = antes;
  }
  const reg = JSON.parse(readFileSync(falso.registro, "utf8"));
  assert.equal(reg.temChaveApi, false);
});

test("código de saída diferente de zero vira erro com mensagem curta", async () => {
  const falso = claudeFalso({ codigo: 3, stderr: "falha de login" });
  await assert.rejects(
    () => comFalso(falso, () => chamarClaude({ entrada: { sistema: "a", usuario: "b" } })),
    /código 3.*falha de login/,
  );
});

test("comando inexistente vira erro, sem travar", async () => {
  await assert.rejects(
    () => chamarClaude({ entrada: { sistema: "a", usuario: "b" }, comando: "comando-que-nao-existe-xyz" }),
    /Não foi possível executar o Claude Code/,
  );
});
