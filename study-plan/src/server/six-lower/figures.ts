import type { GridPoint } from "@/lib/math-final-exams";

type V = number | string;
const ink = "#264c4a",
  jade = "#128470",
  coral = "#cc572d",
  blue = "#476da4",
  fill = "#bfe9df",
  gold = "#f8c67e";
const colors = [jade, "#ed9049", blue, "#9c72ae", "#92c8c0", "#dec15f"];
export const svg = (name: string, art: string, w = 340, h = 174) =>
  `<svg role="img" aria-label="${name}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif" font-size="12" fill="${ink}" stroke-linecap="round" stroke-linejoin="round">${art.replace(/\.\d{4,}/g, (s) => s.slice(0, 4))}</svg>`;
function text(
  x: number,
  y: number,
  t: V,
  anchor = "middle",
  size = 12,
  c = ink,
) {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" fill="${c}">${t}</text>`;
}
function line(
  x: number,
  y: number,
  u: number,
  v: number,
  c = ink,
  dash = false,
  s = 1.5,
) {
  return `<line x1="${x}" x2="${u}" y1="${y}" y2="${v}" stroke="${c}" stroke-width="${s}" ${dash ? 'stroke-dasharray="4 3"' : ""}/>`;
}
function rect(x: number, y: number, w: number, h: number, f = fill, c = ink) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" stroke="${c}" stroke-width="1.4" fill="${f}"/>`;
}
function dot(x: number, y: number, r = 3, c = coral, stroke = "none") {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${stroke}" stroke-width="1.6"/>`;
}
function path(d: string, f = "none", c = ink) {
  return `<path d="${d}" fill="${f}" stroke="${c}" stroke-width="1.6"/>`;
}
function seq(n: number, fn: (i: number) => string) {
  return Array.from({ length: n }, (_, i) => fn(i)).join("");
}
export function table(a: V[], b: V[], c?: V[]) {
  const rows = c ? [a, b, c] : [a, b],
    w = 245 / (a.length - 1);
  return svg(
    "数据表",
    rows
      .map((row, j) =>
        row
          .map(
            (t, i) =>
              rect(
                i ? 90 + (i - 1) * w : 3,
                4 + 37 * j,
                i ? w : 87,
                37,
                j === 0 ? "#e3f4ee" : "#fff",
                "#aac4bf",
              ) +
              text(i ? 90 + (i - 0.5) * w : 46, 27 + 37 * j, t, "middle", 12),
          )
          .join(""),
      )
      .join(""),
    340,
    8 + 37 * rows.length,
  );
}
export function pie(parts: number[], labels: string[]) {
  let a = -Math.PI / 2;
  const x = (t: number) => 82 + 70 * Math.cos(t),
    y = (t: number) => 85 + 70 * Math.sin(t);
  return svg(
    "扇形统计图",
    parts
      .map((v, i) => {
        const b = a + (v * Math.PI) / 50;
        const art = path(
          `M82 85 L${x(a)} ${y(a)} A70 70 0 ${v > 50 ? 1 : 0} 1 ${x(b)} ${y(b)}Z`,
          colors[i],
          "white",
        );
        a = b;
        return (
          art +
          rect(
            179,
            85 - labels.length * 15 + 30 * i + 7,
            15,
            15,
            colors[i],
            "none",
          ) +
          text(
            202,
            85 - labels.length * 15 + 30 * i + 20,
            labels[i],
            "start",
            13,
          )
        );
      })
      .join(""),
  );
}
export function bars(
  labels: string[],
  vals: number[],
  unit: string,
  curve = false,
) {
  const top = Math.ceil(Math.max(...vals) / 4) * 4,
    w = 274 / vals.length;
  const X = (i: number) => 46 + w * (i + 0.5),
    Y = (v: number) => 139 - (109 * v) / top;
  return svg(
    curve ? "折线统计图" : "条形统计图",
    text(12, 14, unit, "start", 11) +
      seq(
        5,
        (i) =>
          line(45, Y((i * top) / 4), 323, Y((i * top) / 4), "#c2d6d4") +
          text(38, Y((i * top) / 4) + 4, (i * top) / 4, "end", 10),
      ) +
      vals
        .map(
          (v, i) =>
            text(X(i), 158, labels[i]) +
            text(X(i), Y(v) - 7, v) +
            (curve
              ? (i
                  ? line(X(i - 1), Y(vals[i - 1]), X(i), Y(v), jade, false, 2)
                  : "") + dot(X(i), Y(v))
              : rect(X(i) - w * 0.26, Y(v), w * 0.52, 139 - Y(v), fill, jade)),
        )
        .join(""),
  );
}
export function strip(p: number, label: string, whole: string) {
  const x = 20 + (300 * p) / 100;
  return svg(
    "把整体看作一份",
    text(170, 16, whole) +
      line(20, 22, 320, 22) +
      rect(20, 29, 300, 22, "#fff") +
      rect(20, 29, x - 20, 22, fill) +
      line((20 + x) / 2, 52, (20 + x) / 2, 62, jade) +
      text(Math.max(66, (20 + x) / 2), 78, label),
    340,
    90,
  );
}
export function solid(r: V, h: V, kind = "柱", more = "") {
  const cone = kind === "锥",
    water = kind === "水",
    cut = kind === "切",
    open = kind === "桶";
  const ell = (cy: number, f: string) =>
    `<ellipse cx="145" cy="132" rx="63" ry="16" fill="${f}" stroke="${ink}" stroke-width="1.6" transform="translate(0 ${cy - 132})"/>`;
  let art = path(
    cone
      ? "M82 132 L145 24 L208 132 A63 16 0 0 1 82 132"
      : "M82 26 V132 A63 16 0 0 0 208 132 V26",
    water ? "#f1f9fd" : fill,
  );
  art += `<path d="M82 132 A63 16 0 0 1 208 132" fill="none" stroke="${ink}" stroke-dasharray="4 4"/>`;
  if (!cone) art += ell(26, open || water ? "#fff" : "#e3faf2");
  if (water)
    art +=
      path("M82 65 V132 A63 16 0 0 0 208 132 V65", "#a8d9fa", blue) +
      ell(65, "#d7efff");
  if (cut) art += ell(81, gold);
  if (cone) art += line(145, 24, 145, 132, ink, true) + path("M145 123 h9 v9");
  art +=
    line(145, 132, 208, 132, coral) +
    dot(145, 132, 2) +
    text(177, 125, r, "middle", 11, coral);
  art +=
    line(223, 26, 223, 132) +
    line(217, 26, 229, 26) +
    line(217, 132, 229, 132) +
    text(231, 83, h, "start");
  return svg("立体图形示意图", art + text(153, 167, more));
}
export function net(w: V, h: V, base: V) {
  return svg(
    "圆柱侧面展开",
    rect(58, 48, 211, 76) +
      dot(163, 26, 22, "#fff1cf", ink) +
      dot(163, 146, 22, "#fff1cf", ink) +
      line(141, 26, 185, 26, coral) +
      text(192, 30, base, "start") +
      text(281, 91, h, "start") +
      text(163, 91, w),
  );
}
export function box(l: V, w: V, h: V) {
  return svg(
    "长方体透视图",
    rect(56, 58, 161, 85) +
      path("M56 58 L112 23 H273 L217 58Z", "#fdf2d6") +
      path("M217 58 L273 23 V108 L217 143Z", "#7fbeac") +
      line(112, 23, 112, 108, ink, true) +
      line(56, 143, 112, 108, ink, true) +
      line(112, 108, 273, 108, ink, true) +
      text(135, 162, l) +
      text(263, 140, w) +
      text(287, 75, h, "start"),
  );
}
export function plane(kind: string, a: V, b: V = "", c: V = "") {
  let art = "";
  switch (kind) {
    case "方形":
      art =
        rect(94, 11, 142, 142) + text(165, 169, a) + text(244, 87, b, "start");
      break;
    case "环":
    case "圆":
    case "方圆":
      art =
        (kind === "方圆" ? rect(94, 11, 142, 142, gold) : "") +
        dot(165, 82, 71, kind === "方圆" ? "white" : fill, ink) +
        (kind === "环"
          ? dot(165, 82, 39, "white", ink) +
            line(165, 82, 165, 43, coral) +
            text(158, 63, b, "end")
          : "") +
        line(165, 82, 236, 82, coral) +
        dot(165, 82, 2) +
        text(199, 76, a);
      break;
    case "三角":
    case "梯形":
    case "平行":
      art =
        path(
          `M37 140 L113 32 H${kind === "三角" ? 113 : kind === "平行" ? 317 : 241} L241 140Z`,
          fill,
        ) +
        line(113, 32, 113, 140, coral, true) +
        path("M113 131 h9 v9") +
        text(140, 160, a) +
        text(122, 95, b, "start") +
        text(177, 24, c);
      break;
    case "阴影":
      art =
        rect(51, 19, 222, 124, gold) +
        path("M51 143 L139 19 L273 143Z", "#fff") +
        text(162, 163, a) +
        text(281, 86, b, "start");
      break;
    case "三面":
      art =
        path("M65 24 V143 H275 V24", "none", jade) +
        line(65, 24, 275, 24, ink, true) +
        text(170, 18, "墙") +
        text(170, 162, a) +
        text(282, 90, b, "start");
      break;
    default:
      art =
        rect(58, 23, 210, 117) + text(163, 159, a) + text(277, 85, b, "start");
  }
  return svg("平面图形示意图", art);
}
export function compass(angle: number, dist: V, east = true, north = true) {
  const t = (angle * Math.PI) / 180,
    dx = (east ? 1 : -1) * Math.sin(t),
    dy = (north ? -1 : 1) * Math.cos(t),
    x = 170 + 78 * dx,
    y = 101 + 78 * dy;
  return svg(
    "方向和距离",
    line(48, 101, 293, 101, ink, true) +
      line(170, 17, 170, 185, ink, true) +
      text(170, 12, "北") +
      text(170, 199, "南") +
      text(307, 106, "东") +
      text(34, 106, "西") +
      dot(170, 101, 3) +
      text(170 + (east ? -12 : 12), 101 + (north ? 14 : -6), "O") +
      line(170, 101, x, y, jade, false, 2) +
      dot(x, y) +
      text(x + (east ? 12 : -12), y + 4, "A") +
      path(
        `M170 ${north ? 76 : 126} A25 25 0 0 ${east === north ? 1 : 0} ${170 + 25 * dx} ${101 + 25 * dy}`,
        "none",
        coral,
      ) +
      text(
        170 + (east ? 21 : -21),
        101 + (north ? -37 : 43),
        angle + "°",
        "middle",
        11,
        coral,
      ) +
      text(east ? 265 : 76, 101 + (north ? 31 : -24), "OA = " + dist),
    340,
    206,
  );
}
export function pattern(k: number) {
  return svg(
    "依次增加的图案",
    seq(
      3,
      (i) =>
        seq(i + 1, (j) =>
          seq(k, (m) => dot(28 + 110 * i + 24 * j, 22 + 17 * m, 5, colors[m])),
        ) +
        dot(28 + 110 * i + 24 * (i + 1), 22, 5, coral) +
        text(50 + 110 * i, 31 + 17 * k, "第 " + (i + 1) + " 幅"),
    ),
    340,
    42 + k * 17,
  );
}
export function grid(
  points: Record<string, GridPoint>,
  edges: string[][] = [],
  solution: Record<string, GridPoint> = {},
) {
  const x = (i: number) => 36 + 17 * i,
    y = (i: number) => 151 - 17 * i,
    all = { ...points, ...solution };
  return svg(
    "方格图，横轴为列，纵轴为行",
    seq(
      9,
      (i) =>
        line(x(i), y(0), x(i), y(8), "#c2d7d1", false, 0.7) +
        line(x(0), y(i), x(8), y(i), "#c2d7d1", false, 0.7) +
        text(x(i), 164, i, "middle", 8) +
        text(27, y(i) + 3, i, "middle", 8),
    ) +
      edges
        .map(([a, b]) =>
          all[a] && all[b]
            ? line(
                x(all[a][0]),
                y(all[a][1]),
                x(all[b][0]),
                y(all[b][1]),
                solution[b] ? coral : jade,
              )
            : "",
        )
        .join("") +
      Object.entries(all)
        .map(
          ([p, [u, v]]) =>
            dot(x(u), y(v), 2.2, solution[p] ? coral : jade) +
            text(x(u) + 4, y(v) - 4, p, "start", 8),
        )
        .join(""),
    205,
    171,
  );
}
export function balls(a: number, b: number) {
  const n = a + b;
  return svg(
    "袋中球的组成",
    rect(6, 4, 328, 74, "#fff8ec", "#e0c69b") +
      seq(n, (i) =>
        dot(
          170 + (i - (n - 1) / 2) * Math.min(26, 302 / n),
          29,
          Math.min(10, 134 / n),
          i < a ? coral : blue,
        ),
      ) +
      text(170, 66, `红球 ${a} 个　蓝球 ${b} 个`),
    340,
    84,
  );
}
export function clockFace(hr: number) {
  const t = (hr * Math.PI) / 6;
  return svg(
    "整点钟面",
    dot(170, 86, 77, "#fffbeb", ink) +
      seq(12, (i) =>
        text(
          170 + 63 * Math.sin((i * Math.PI) / 6),
          90 - 63 * Math.cos((i * Math.PI) / 6),
          i || 12,
        ),
      ) +
      line(170, 86, 170, 33, jade, false, 3) +
      line(
        170,
        86,
        170 + 36 * Math.sin(t),
        86 - 36 * Math.cos(t),
        coral,
        false,
        4,
      ) +
      dot(170, 86, 4, ink),
  );
}
export function dots(n: number) {
  return svg(
    "实心正方形点阵",
    seq(n, (i) =>
      seq(n, (j) =>
        dot(
          170 + ((i - (n - 1) / 2) * 135) / n,
          85 + ((j - (n - 1) / 2) * 135) / n,
          Math.min(6, 44 / n),
          i * j === 0 || i === n - 1 || j === n - 1 ? coral : jade,
        ),
      ),
    ),
  );
}
export function routeMap(a: number, b: number) {
  return svg(
    "行走路线图",
    line(30, 135, 239, 135, jade, false, 2) +
      line(239, 135, 239, 29, jade, false, 2) +
      dot(30, 135) +
      dot(239, 135) +
      dot(239, 29) +
      text(30, 156, "家") +
      text(239, 156, "书店") +
      text(239, 19, "学校") +
      text(134, 125, a + " 米") +
      text(250, 83, b + " 米", "start") +
      path("M43 77 V30 M37 39 L43 30 L49 39") +
      text(43, 22, "北"),
  );
}
export function folded() {
  return svg(
    "正方体展开图",
    [
      [1, 0],
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 1],
      [1, 2],
    ]
      .map(
        ([x, y], i) =>
          rect(70 + x * 50, 10 + y * 50, 50, 50, i === 2 ? gold : fill) +
          text(95 + x * 50, 40 + y * 50, "ABCDEF"[i]),
      )
      .join(""),
  );
}
