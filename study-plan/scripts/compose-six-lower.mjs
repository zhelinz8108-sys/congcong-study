// Deliberate editorial step. Keep the published v1 order frozen once grades exist.
import { writeFileSync } from "node:fs";
import { loadHolidayTestModule as load } from "./holiday-math-test-utils.mjs";
const { recipes } = await load("src/server/six-lower/recipes.ts");
const { mix } = await load("src/server/six-lower/items.ts");
const catalogue = recipes.flatMap((rs, t) =>
  rs.map((r, j) => ({
    ...r,
    t,
    j,
    cursor: 0,
    count: 0,
    choice: !!r.make(0).parts[0].options,
  })),
);
const seen = new Set(),
  books = { practice: [], midterm: [], final: [] };
let seed = 17041;
function peek(r) {
  for (let k = r.cursor; k < 38; k++) {
    const q = r.make(k),
      key = q.stem + "|" + (q.figure || "");
    if (!seen.has(key)) return { q, key, k };
  }
}
function take(r, { key, k }) {
  r.cursor = k + 1;
  r.count++;
  seen.add(key);
  return [r.t, r.j, k];
}
for (let t = 0; t < 7; t++) {
  const book = [],
    pool = catalogue.filter((r) => r.t === t);
  for (let i = 0; i < 100; i++) {
    const level = i < 30 ? "1" : i < 60 ? "2" : i < 85 ? "3" : "X";
    const sorted = mix(
      pool.filter(
        (r) => r.mode[0] === level || (level === "X" && r.mode[0] === "3"),
      ),
      ++seed,
    ).sort((a, b) => a.count - b.count);
    const r = sorted.find((x) => peek(x));
    if (!r) throw Error("missing practice " + t + " " + i);
    book.push(take(r, peek(r)));
  }
  books.practice.push(book);
}
for (const series of ["midterm", "final"])
  for (let n = 1; n <= 20; n++) {
    const final = series === "final",
      hard = final && n > 10,
      sprint = final && n > 15;
    const counts = final
      ? hard
        ? [6, 7, 5, 5, 11, 10, 6]
        : [8, 8, 6, 6, 9, 8, 5]
      : n <= 6
        ? [25, 25]
        : n <= 12
          ? [18, 18, 14]
          : [14, 14, 11, 11];
    const book = [],
      pool = catalogue.filter((r) => counts[r.t] && !r.mode.startsWith("X"));
    const used = new Set();
    // Reserve constrained positions first, vary within sections using stable seeds.
    for (const i of [
      38,
      39,
      40,
      41,
      42,
      32,
      33,
      34,
      35,
      36,
      37,
      48,
      49,
      47,
      46,
      45,
      44,
      43,
      31,
      30,
      29,
      28,
      27,
      26,
      ...Array.from({ length: 26 }, (_, i) => i),
    ]) {
      const mode =
        i < 26
          ? ""
          : i < 32
            ? "p"
            : i < 38
              ? "c"
              : i === 38
                ? "d"
                : i < 43
                  ? "g"
                  : "w";
      const level =
        [48, 49, 31].includes(i) ||
        (sprint && i % 3 !== 0) ||
        (hard && i % 4 === 0)
          ? 3
          : i % 3 === 0 || i >= 26
            ? 2
            : 1;
      function weight(r) {
        const diff = Number(r.mode[0]);
        return (
          200 * Number(used.has(r)) +
          Math.min(30, r.count) * 0.6 +
          Math.abs(diff - level) * 4 -
          counts[r.t] * 2 -
          (mode === "p" && r.mode.includes("p") ? 15 : 0) -
          (i < 12 && r.choice ? 5 : 0)
        );
      }
      const candidates = mix(
        pool.filter(
          (r) =>
            counts[r.t] > 0 &&
            (mode === "p" ? /[pgw]/.test(r.mode) : r.mode.includes(mode)),
        ),
        ++seed,
      ).sort((a, b) => weight(a) - weight(b));
      let chosen = false;
      for (const r of candidates) {
        const v = peek(r);
        if (!v) continue;
        const { q } = v;
        if (
          i < 12 &&
          (q.parts.length !== 1 ||
            !["choice", "number"].includes(q.parts[0].kind) ||
            q.parts[0].v.startsWith("-"))
        )
          continue;
        if (i >= 12 && q.parts[0].options) continue;
        if ((q.grid && mode !== "d") || (!q.figure && i >= 38 && i < 43))
          continue;
        if (used.has(r)) continue;
        book[i] = take(r, v);
        counts[r.t]--;
        used.add(r);
        chosen = true;
        break;
      }
      if (!chosen)
        throw Error(
          JSON.stringify({
            series,
            n,
            i,
            mode,
            counts,
            remaining: pool
              .filter((r) => counts[r.t] && !used.has(r))
              .map((r) => r.name),
          }),
        );
    }
    books[series].push(book);
  }
console.log(
  "Unique items",
  seen.size,
  "recipes",
  catalogue.length,
  "max variant",
  Math.max(...catalogue.map((r) => r.cursor)),
);
writeFileSync(
  "src/server/six-lower/edition.json",
  JSON.stringify(books) + "\n",
);
