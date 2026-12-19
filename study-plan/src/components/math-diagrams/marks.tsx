import type { ReactNode } from "react";
import type { DiagramPlot } from "../position-figure";

export const blue = "#18647a", sea = "#c6e6e6", mist = "#e6f3f1", rust = "#ac3d18", peach = "#f9d3ae",
  gold = "#a8752a", paper = "#fffdf8", ink = "#543826";
export const repeat = (n: number, fn: (i: number) => ReactNode) =>
  Array.from({ length: n }, (_, i) => <g key={i}>{fn(i)}</g>);
export const path = (d: string, stroke = blue, fill = "none", dash?: string) =>
  <path d={d} fill={fill} stroke={stroke} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={dash}/>;
export const circle = (x: number, y: number, r: number, fill = mist, stroke = blue) =>
  <circle cx={x} cy={y} r={r} fill={fill} stroke={stroke} strokeWidth={2}/>;
export const dot = (x: number, y: number, color = rust) => <circle cx={x} cy={y} r={3.5} fill={color}/>;
export const label = (x: number, y: number, value: string | number, color = ink, size = 15) =>
  <text x={x} y={y+5} fill={color} fontSize={size} fontWeight={600} stroke={paper} strokeWidth={3} paintOrder="stroke">{value}</text>;
export function horizontal(x: number, end: number, y: number, text: string) {
  return <>{path(`M${x} ${y-4}v8m0 -4H${end}m0 -4v8`, gold)}{label((x+end)/2, y, text)}</>;
}
export function picture(kind: string, title: string, plot: ReactNode, caption = title, height = 210): DiagramPlot {
  return { kind, title: caption.includes(title) ? caption : title + "，" + caption, plot, width: 360, height, caption };
}

// Only read a dimension immediately following its label. Never infer a missing
// length from a perimeter, a ratio, a model answer or an unrelated number.
const size = /(\d+(?:\.\d+)?(?:\/\d+)?)(公里|千米|厘米|分米|毫米|米|km|cm|dm|mm|m)(?![²³23/])/i;
export function measure(text: string, name: string) {
  const m = new RegExp("(?:" + name + ")(?:大约|约)?(?:是|为|有|等于|约|:|=){0,2}" + size.source, "i").exec(text);
  return m ? m[1] + m[2] : "";
}
export function ratioOf(a: string, b: string, fallback: number) {
  const units: Record<string,number> = { 米: 1, m: 1, 厘米: .01, cm: .01, 分米: .1, dm: .1, 毫米: .001, mm: .001, 千米: 1000, 公里: 1000, km: 1000 };
  function value(label: string) {
    const match = label.match(size);
    if (!match) return 0;
    const [n, d=1] = match[1].split("/").map(Number);
    return n/d * units[match[2].toLowerCase()];
  }
  const factor = value(a) / value(b);
  return Number.isFinite(factor) && factor > 0 ? factor : fallback;
}
export const polar = (x: number, y: number, r: number, angle: number) =>
  [x + r * Math.cos(angle * Math.PI / 180), y + r * Math.sin(angle * Math.PI / 180)];
export function sector(x: number, y: number, r: number, start: number, span: number, fill = peach, stroke = rust) {
  return path(`M${x} ${y}L${polar(x,y,r,start)}A${r} ${r} 0 ${span>180?1:0} 1 ${polar(x,y,r,start+span)}Z`, stroke, fill);
}
