import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { buildReviewAudioJobs } from "./generate_review_audio.mjs";

const { units } = JSON.parse(readFileSync(new URL("../src/data/math-generated-meta.public.json", import.meta.url), "utf8"));

test("the default plan covers each static review file exactly once and leaves legacy English audio alone", () => {
  const jobs = buildReviewAudioJobs();
  const files = readdirSync(new URL("../public/generated-audio/math/", import.meta.url))
    .filter(file => file.endsWith(".mp3"))
    .map(file => "public/generated-audio/math/" + file);
  assert.deepEqual(jobs.map(job => job.outPath).sort(), files.sort());
  assert.equal(new Set(jobs.map(job => job.id)).size, jobs.length);
  for (const { id, outPath, text } of jobs) {
    assert.equal(outPath, `public/generated-audio/math/${id}.mp3`);
    assert.ok(text.trim());
  }
  // Preserve the existing 93 prompts, voices, keys, and order for --limit.
  const payload = JSON.stringify({ jobs }, null, 2);
  assert.equal(createHash("sha256").update(payload).digest("hex"),
    "a612cf9321747480b3a4b5b2c1a3a6a0cdc5b95558176631b35afa3b6d5f9fcb");
});

test("jobs follow the public lesson data and reject duplicate keys", () => {
  const unit = structuredClone(units[0]);
  unit.review.overview = "复习这个单元。";
  const jobs = buildReviewAudioJobs([unit]);
  assert.equal(jobs.find(job => job.id === unit.id + "-review-overview").text, "单元概览。复习这个单元。");
  assert.throws(() => buildReviewAudioJobs([unit, unit]), /Duplicate audio job/);
});
