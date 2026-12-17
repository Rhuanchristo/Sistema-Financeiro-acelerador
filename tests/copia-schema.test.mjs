// O schema do diagnóstico existe em dois lugares (site e Cloud Functions). Este teste falha se as cópias divergirem.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("schema do diagnóstico: cópia das funções é idêntica à do site", () => {
  const site = readFileSync(new URL("../public/js/diagnostico-schema.js", import.meta.url), "utf8");
  const funcoes = readFileSync(new URL("../functions/lib/diagnostico-schema.js", import.meta.url), "utf8");
  assert.equal(funcoes, site, "functions/lib/diagnostico-schema.js precisa ser igual a public/js/diagnostico-schema.js");
});
