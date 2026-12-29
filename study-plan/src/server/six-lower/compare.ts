import { svg, table } from "./figures";

// Labels stay symbolic. The unscaled sketch must not disclose a missing dimension.
function model(kind: string, x: number) {
  const cone = kind === "圆锥";
  const box = kind === "正方体" || kind === "长方体";
  const body = box
    ? '<path d="M-36 30H18V83H-36Z M-36 30L-17 16H37L18 30Z M18 83L37 69V16L18 30Z" fill="#ffedc8"/><path d="M-36 83L-17 69V16 M-17 69H37" stroke-dasharray="3 3" fill="none"/>'
    : '<path d="' +
      (cone ? "M-34 73L0 15L34 73" : "M-34 73V24H34V73") +
      'A34 10 0 0 1 -34 73" fill="#c9ede3"/><path d="M-34 73A34 10 0 0 1 34 73" fill="none" stroke-dasharray="3 3"/>' +
      (cone
        ? '<path d="M0 15V73" stroke-dasharray="3 3"/>'
        : '<ellipse cy="24" rx="34" ry="10" fill="#e4f7f3"/>') +
      '<path d="M0 73H34" stroke="#bd5e2d"/>';
  return (
    '<g transform="translate(' +
    x +
    ' 0)"><g stroke="#195c61" stroke-width="1.45">' +
    body +
    '</g><text y="101" text-anchor="middle">' +
    kind +
    "</text></g>"
  );
}

export function compare(
  shapes: string[],
  header?: string[],
  second?: string[],
  third?: string[],
) {
  const models = shapes
    .map((kind, i) => model(kind, ((i + 0.5) * 340) / shapes.length))
    .join("");
  const data = header && second ? table(header, second, third) : "";
  const height = data ? 8 + (third ? 3 : 2) * 37 : 0;
  return svg(
    "立体对照图（不按比例）",
    models +
      (data
        ? '<g transform="translate(0 110)">' +
          data.slice(data.indexOf(">") + 1, -6) +
          "</g>"
        : ""),
    340,
    110 + height,
  );
}
