import { Buffer } from "node:buffer";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { loadDemo, fetchGraph, fetchExplain, downloadResultsCsv } from "../src/lib/data.js";

const demo = readFileSync(new URL("../public/demo_bundle.json", import.meta.url));

test("offline demo, local graphs, drafts and byte-for-byte export", async (ctx) => {
  ctx.mock.method(globalThis, "fetch", async url =>
    url === "/demo_bundle.json" ? new Response(demo) : new Response(null, { status: 503 })
  );
  const bundle = await loadDemo();
  assert.equal(bundle.mode, "offline");
  const caseId = bundle.cases[0].id;
  const graph = await fetchGraph({ bundle, caseId });
  assert.equal(graph.nodes.length, 6);
  const ego = await fetchGraph({ bundle, account: "ACC0188", depth: 2 });
  assert.ok(ego.nodes.length > 21 && ego.nodes.length <= 41);
  assert.ok(ego.hidden_nodes > 0);
  assert.equal(new Set(ego.nodes.map(n => n.id)).size, ego.nodes.length);

  for (const [lang, phrase] of [["ru","Черновик"], ["kz","Тәуекел"], ["en","L1 draft"]]) {
    const draft = await fetchExplain({ bundle, caseId, lang });
    assert.ok(draft.draft.summary.includes(phrase));
    assert.ok(draft.draft.unknowns.length);
  }
  const original = globalThis.document;
  let blob;
  try {
    ctx.mock.method(URL, "createObjectURL", data => { blob = data; return "blob:test"; });
    globalThis.document = {
      createElement: () => ({ click() {} }),
      body: { appendChild() {}, removeChild() {} },
    };
    await downloadResultsCsv(bundle);
    const actualCsv = Buffer.from(await blob.arrayBuffer()).toString("utf8").replace(/\r\n/g, "\n");
    const expectedCsv = readFileSync(new URL("../../results.csv", import.meta.url), "utf8").replace(/\r\n/g, "\n");
    assert.equal(actualCsv, expectedCsv);
    await downloadResultsCsv({ mode:"offline", transactions:[{id:'a,"b', risk_score:17}] });
    assert.equal(await blob.text(), 'transaction_id,risk_score\r\n"a,""b",17\r\n');
  } finally {
    if (original === undefined) delete globalThis.document;
    else globalThis.document = original;
  }
});

test("API language and local fallback for the same case", async (ctx) => {
  const bundle = { ...JSON.parse(demo), mode: "api" };
  const caseId = bundle.cases[0].id;
  let request;
  ctx.mock.method(globalThis, "fetch", async (url, options) => {
    request = JSON.parse(options.body);
    return new Response(null, { status: 503 });
  });
  const draft = await fetchExplain({ bundle, caseId, lang: "kz" });
  assert.deepEqual(request, { dataset_id:"demo", case_id:caseId, lang:"kz" });
  assert.equal(draft.source, "template");
  assert.match(draft.draft.summary, /Тәуекел/);
});
