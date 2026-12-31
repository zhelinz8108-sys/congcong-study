// Run in isolated processes: some tests install fake browser globals, storage, or a pg pool.
// Keep memory usage predictable on the single-worker release host.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const cwd = fileURLToPath(new URL("../", import.meta.url));
for (const name of [
  "subject-home", "english-term", "english-six-b", "english-finals", "english-focus", "chinese-term", "chinese-path", "chinese-methods", "chinese-reading-submissions", "warm-theme", "english-extension-round", "study-catalogue", "parse-word-list", "vocabulary-workspace",
  "cloud-progress-sync", "first-submission", "math-generated-practice", "math-thinking", "math-week", "source-finals", "six-lower", "position-diagrams", "question-figures", "review-audio",
  "review-downloads", "media-routes",
]) {
  const run = spawnSync(process.execPath, ["scripts/test-" + name + ".mjs"], {
    cwd, stdio: "inherit", env: { PATH: process.env.PATH, NODE_ENV: "test" },
  });
  if (run.error) throw run.error;
  if (run.status !== 0) throw new Error("Regression in " + name);
}
