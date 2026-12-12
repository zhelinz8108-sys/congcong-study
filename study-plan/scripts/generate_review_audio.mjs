#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const script = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(script), "..");

// The grammar lessons and stage reviews speak examples and passages with the
// browser's speechSynthesis API. They no longer consume static unit-*.mp3 jobs.
// Only the math review panel uses generated-audio. Read its public data and
// pure speech functions directly, independent of page layouts and answer keys.
const metadata = JSON.parse(readFileSync(path.join(root, "src/data/math-generated-meta.public.json"), "utf8"));
const speechSource = readFileSync(path.join(root, "src/lib/math-review-speech.ts"), "utf8");
const { outputText } = ts.transpileModule(speechSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const speech = await import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));

export function buildReviewAudioJobs(units = metadata.units) {
  const jobs = [];
  const ids = new Set();
  for (const unit of units) {
    const { review } = unit;
    function add(suffix, payload) {
      const id = `${unit.id}-review-${suffix}`;
      if (ids.has(id)) throw new Error(`Duplicate audio job ${id}`);
      const text = payload.replace(/\s+/g, " ").replace(/[•·]/g, "，").trim();
      if (!text) throw new Error(`Empty audio job ${id}`);
      ids.add(id);
      jobs.push({ id, outPath: `public/generated-audio/math/${id}.mp3`, text, voice: "zh-CN-XiaoxiaoNeural", rate: "+0%" });
    }

    add("full", speech.buildUnitReviewSpeechSegments(unit).map(segment => segment.text).filter(Boolean).join("。"));
    add("overview", `单元概览。${review.overview}`);
    const knowledge = review.knowledge.map(section => speech.buildSectionSpeechText("知识点", section));
    add("knowledge-all", ["核心知识点。", ...knowledge].join(" "));
    knowledge.forEach((text, index) => add(`knowledge-${index + 1}`, text));
    const strategies = review.strategies.map(section => speech.buildSectionSpeechText("解题思路", section));
    add("strategies-all", ["解题思路。", ...strategies].join(" "));
    strategies.forEach((text, index) => add(`strategy-${index + 1}`, text));
    add("mistakes", speech.buildChecklistSpeechText("易错提醒", review.commonMistakes));
    add("checklist", speech.buildChecklistSpeechText("做题前检查", review.beforePractice));
  }
  return jobs;
}

function main(args) {
  const limitIndex = args.indexOf("--limit");
  const limit = limitIndex < 0 ? 0 : Number(args[limitIndex + 1]);
  if (!Number.isSafeInteger(limit) || limit < 0) throw new Error("--limit requires a non-negative integer");
  const allJobs = buildReviewAudioJobs();
  const jobs = limit ? allJobs.slice(0, limit) : allJobs;
  const payloadPath = path.join(root, ".tmp-audio-jobs.json");
  writeFileSync(payloadPath, JSON.stringify({ jobs }, null, 2), "utf8");
  console.log(`Prepared ${jobs.length} audio jobs.`);
  if (args.includes("--dry-run")) {
    console.log(`Job list written to ${path.relative(root, payloadPath)}`);
    return;
  }

  const synthArgs = ["scripts/synthesize_audio_jobs.py", payloadPath];
  if (args.includes("--force")) synthArgs.push("--force");
  const result = spawnSync(process.env.PYTHON || "python", synthArgs, { cwd: root, stdio: "inherit" });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === script) main(process.argv.slice(2));
