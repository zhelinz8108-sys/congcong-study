// Coordinates are in a 360-unit drawing area. Only author-supplied constants enter these diagrams.
export function svg(label: string, h: number, content: string) {
  return `<svg viewBox="0 0 360 ${h}" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg" fill="#27444d" font-size="14" text-anchor="middle" font-family="sans-serif">${content}</svg>`;
}
export const text = (x: number, y: number, s: string | number) => `<text x="${x}" y="${y}">${s}</text>`;
export const line = (x: number, y: number, X: number, Y: number, c = "#236760") =>
  `<path d="M${x} ${y} L${X} ${Y}" stroke="${c}" stroke-width="1.5" fill="none"/>`;
const rect = (x: number, y: number, w: number, h: number, fill: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="#709894"/>`;
export function table(rows: string[][]) {
  const w = 340 / rows[0].length;
  return svg(
    rows[0].join("、") + "数据表",
    rows.length * 32 + 12,
    rows
      .map((row, i) =>
        row
          .map(
            (s, j) =>
              rect(10 + j * w, 6 + i * 32, w, 32, i === 0 ? "#d6ede8" : j === 0 ? "#fef0da" : "#fffdf8") +
              text(10 + (j + 0.5) * w, 27 + i * 32, s),
          )
          .join(""),
      )
      .join(""),
  );
}
export function bars(label: string, rows: [string, number, number, string][]) {
  return svg(
    label,
    rows.length * 42 + 10,
    rows
      .map(([name, n, k, note], i) => {
        const y = 12 + i * 42;
        return (
          text(36, y + 16, name) +
          Array.from({ length: n }, (_, j) =>
            rect(70 + (j * 192) / n, y, 192 / n, 22, j < k ? "#f9cc89" : "#e4f1f1"),
          ).join("") +
          text(312, y + 16, note)
        );
      })
      .join(""),
  );
}
export function grid(
  points: [number, number, string][],
  segments: number[][] = [],
  caption = "数对方格图",
  dashedFrom = segments.length,
) {
  const x = (i: number) => 60 + 30 * i,
    y = (i: number) => 202 - 30 * i;
  let body = text(15, 28, "行") + text(326, 206, "列");
  for (let i = 0; i <= 8; i++) body += line(x(i), 22, x(i), 202, "#b1c6c7") + text(x(i), 222, i);
  for (let i = 0; i <= 6; i++) body += line(60, y(i), 300, y(i), "#b1c6c7") + text(38, y(i) + 5, i);
  segments.forEach(([a, b, c, d], i) => {
    const stroke = line(x(a), y(b), x(c), y(d), i < dashedFrom ? "#a1441c" : "#236760");
    body += i < dashedFrom ? stroke : stroke.replace("<path ", '<path stroke-dasharray="6 3" ');
  });
  for (const [a, b, name] of points)
    body +=
      `<circle cx="${x(a)}" cy="${y(b)}" r="4.5" fill="#af4722"/>` +
      text(x(a) - 10, y(b) + (b === 6 ? 16 : -7), name).replace(
        "<text ",
        '<text stroke="white" stroke-width="3" paint-order="stroke" ',
      );
  return svg(caption, 232, body);
}
export function rectangle(w: string, h: string) {
  return svg("长方形边长示意", 146, rect(99, 14, 150, 100, "#e2f1ee") + text(174, 136, w) + text(288, 68, h));
}
export const wheel = svg(
  "车轮直径和滚动方向",
  151,
  `<circle cx="119" cy="75" r="60" fill="#e3f2ef" stroke="#236760" stroke-width="2"/><circle cx="119" cy="75" r="3" fill="#a1441c"/>` +
    line(59, 75, 179, 75) +
    line(22, 136, 338, 136) +
    text(119, 64, "直径") +
    line(204, 76, 313, 76) +
    line(300, 69, 313, 76) +
    line(300, 83, 313, 76) +
    text(254, 64, "滚动方向"),
);
