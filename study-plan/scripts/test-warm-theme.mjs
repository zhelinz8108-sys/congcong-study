import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import config from "../tailwind.config.mjs";

const colors = config.theme.extend.colors;

function luminance(hex) {
  const [r, g, b] = hex.match(/[a-f\d]{2}/gi).map(pair => parseInt(pair, 16));
  assert.ok(r >= g && r >= b, `Expected a warm swatch: ${hex}`);
  const linear = [r, g, b].map(channel => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
assert.match(css, /@config "\.\.\/\.\.\/tailwind\.config\.mjs"/);
for (const palette of new Set(Object.values(colors))) {
  const light = Object.values(palette).map(luminance);
  assert.deepEqual(light, [...light].sort((a, b) => b - a));
  assert.ok(1.05 / (luminance(palette[500]) + 0.05) >= 4.5, "White button label must stay readable");
  assert.ok((luminance(palette[100]) + 0.05) / (luminance(palette[700]) + 0.05) >= 4.5, "Tinted feedback must stay readable");
}
// These existing classes are paired in the question navigator and workbook.
for (const [correct, retry] of [["emerald", "rose"], ["teal", "amber"]]) {
  for (const step of [100, 200, 700, 800]) assert.notEqual(colors[correct][step], colors[retry][step]);
}
console.log("Warm UI palette, feedback separation and text contrast passed.");
