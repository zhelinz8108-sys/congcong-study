// Webpack client entry dependencies only. Excludes the global runtime and lazy chunks.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";

const require = createRequire(import.meta.url);
const output = resolve(process.env.STUDY_PLAN_BUILD_DIR || ".next");
const results = [];
for (const route of ["subjects/[id]", "subjects/[id]/vocab", "subjects/[id]/math/generated-practice"]) {
  require(resolve(output, "server/app", route, "page_client-reference-manifest.js"));
  const { clientModules } = globalThis.__RSC_MANIFEST["/" + route + "/page"];
  const chunks = new Set(Object.values(clientModules).flatMap(({ chunks }) => chunks)
    .filter(chunk => chunk.endsWith(".js")).map(decodeURIComponent));
  const entry = [...chunks].find(name => name.startsWith("static/chunks/app/" + route + "/page-"));
  if (!entry) throw new Error("Missing webpack client entry for " + route);
  const files = new Set(Object.values(clientModules)
    .filter(({ chunks }) => chunks.some(chunk => decodeURIComponent(chunk) === entry))
    .flatMap(({ chunks }) => chunks.filter(chunk => chunk.endsWith(".js")).map(decodeURIComponent)));
  const assets = Array.from(files, file => readFileSync(resolve(output, file)));
  results.push({ route, chunks: files.size, bytes: assets.reduce((n, file) => n + file.length, 0),
    gzipBytes: assets.reduce((n, file) => n + gzipSync(file).length, 0) });
}
console.table(results);
