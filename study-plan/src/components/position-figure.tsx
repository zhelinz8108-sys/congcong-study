"use client";

import { useRef, useState, type ReactNode } from "react";
import { offset, type Compass, type Grid, type Point, type PositionDiagram, type Route, type Trace } from "../lib/position-diagrams";
import styles from "./position-figure.module.css";

const ink = "#563828", rust = "#af4018", blue = "#236078", gold = "#a86a10", paper = "#fffdf8";
const colors = [rust, blue, "#824367", "#48744d"];
const range = (start: number, end: number) => Array.from({ length: end - start + 1 }, (_, i) => start + i);
type Project = (x: number, y: number) => [number, number];
type Bounds = [left: number, top: number, right: number, bottom: number];

function Arrow({ x, y, heading, color = ink }: { x: number; y: number; heading: number; color?: string }) {
  return <path d="M0 -5 L4 4 L0 2 L-4 4 Z" fill={color} transform={`translate(${x} ${y}) rotate(${heading})`} />;
}

// Sample the drawn edges so a label has a preference for the open side of
// a segment. Avoiding another dot or label takes priority on a crowded map.
function edgeSamples(traces: Trace[], project: Project) {
  const samples: Point[] = [];
  for (const { style, points } of traces) {
    if (style === "arc") continue;
    const vertices = points.map(([x,y]) => project(x,y));
    if (style === "area") vertices.push(vertices[0]);
    for (let i = 1; i < vertices.length; i++) {
      const [x,y] = vertices[i-1], [u,v] = vertices[i];
      const count = Math.ceil(Math.hypot(u - x, v - y) / 5);
      for (let j = 1; j < count; j++) samples.push([x + (u - x) * j/count, y + (v - y) * j/count]);
    }
  }
  return samples;
}

type MarkProps = { points: Point[]; bounds: Bounds; obstacles?: Bounds[]; edges: Point[] };
function Marks({ points, bounds, obstacles = [], edges }: MarkProps) {
  const used: Bounds[] = [...obstacles, ...points.map(([x, y]): Bounds => [x - 6, y - 6, x + 6, y + 6])];
  const [left, top, right, bottom] = bounds;
  return points.map(([x, y, label], i) => {
    const width = 2 + Array.from(label ?? "").reduce((w, c) => w + (c.charCodeAt(0) < 128 ? 10 : 16), 0);
    const color = colors[i % colors.length];
    const candidates = [[1,-1], [-1,-1], [1,1], [-1,1], [0,-1], [0,1], [1,0], [-1,0]];
    let lx = x, ly = y, best = Infinity;
    if (label) {
      for (const [dx, dy] of candidates) {
        const tx = x + dx * (width / 2 + (dy ? 7 : 10));
        const ty = y + dy * (dx ? 14 : 19);
        const l = tx - width / 2, r = tx + width / 2, t = ty - 9, b = ty + 9;
        if (l < left || r > right || t < top || b > bottom) continue;
        const obstacles = used.filter(([x0,y0,x1,y1]) => l < x1 && r > x0 && t < y1 && b > y0);
        const score = 100 * obstacles.length + edges.filter(([u,v]) => u > l && u < r && v > t && v < b).length;
        if (score < best) { lx = tx; ly = ty; best = score; }
        if (!best) break;
      }
      used.push([lx - width / 2, ly - 9, lx + width / 2, ly + 9]);
    }
    return <g key={i} fill={color}>
      <circle cx={x} cy={y} r={5.3} stroke={paper} strokeWidth={1.8} />
      {label && <text x={lx} y={ly + 5} fontSize={15} fontWeight={700} stroke={paper} strokeWidth={4} paintOrder="stroke">{label}</text>}
    </g>;
  });
}

function Traces({ traces, project }: { traces: Trace[]; project: Project }) {
  return traces.map(({ points, style }, i) => {
    const coords = points.map(([x,y]) => project(x, y));
    const stroke = style === "dashed" ? gold : i % 2 ? rust : blue;
    const vertices = coords.join(" ");
    if (style === "arc") {
      const [[x, y], [a, b]] = coords;
      const r = Math.abs(a - x);
      return <path key={i} d={`M${x} ${y} A${r} ${r} 0 0 0 ${a} ${b}`} fill="none" stroke={stroke} strokeWidth={2.7} />;
    }
    return <g key={i} strokeWidth={2.5} strokeLinejoin="round">
      {style === "area" ? <polygon points={vertices} stroke={stroke} fill={stroke} fillOpacity={0.1} /> :
        <polyline points={vertices} stroke={stroke} fill="none" strokeDasharray={style === "dashed" ? "6 5" : undefined} />}
      {style === "arrow" && coords.slice(1).map(([x, y], j) => {
        const [a, b] = coords[j];
        // Put arrows past the midpoint to distinguish the two directions of a return trip.
        return <Arrow key={j} x={a + (x - a) * 0.6} y={b + (y - b) * 0.6} heading={Math.atan2(x - a, b - y) * 180 / Math.PI} color={stroke} />;
      })}
    </g>;
  });
}

function gridPlot(g: Grid) {
  const { columns, rows, points, min: [x0, y0] = [0, 0], axes: [xName, yName] = ["列", "行"], columnScale = 1 } = g;
  const xs = range(x0, columns), ys = range(y0, rows);
  const step = Math.max(12, Math.min(37, 304 / ((columns - x0) * columnScale), 260 / (rows - y0)));
  const dx = step * columnScale;
  const width = Math.max(256, (columns - x0) * dx + 94), height = (rows - y0) * step + 82;
  const left = (width - (columns - x0) * dx) / 2, right = width - left, top = 43, bottom = height - 39;
  const sign = g.reverseColumns ? -1 : 1;
  const start = g.reverseColumns ? right : left, end = g.reverseColumns ? left : right;
  const X = (x: number) => start + sign * (x - x0) * dx;
  const Y = (y: number) => bottom - (y - y0) * step;
  const project: Project = (x, y) => [X(x), Y(y)];
  const axesX = X(Math.max(0, x0)), axesY = Y(Math.max(0, y0));
  const traces = [...(g.traces ?? [])];
  if (g.join) traces.push({ points, style: g.join === "line" ? undefined : g.join });
  const title = g.seats ? g.caption : "坐标方格图";
  const labels = points.map(([x, y, label]) => g.seats
    ? [label, xName && x + xName, yName && y + yName].filter(Boolean).join(" ")
    : `${label ?? "点"}（${x}，${y}）`);
  return { width, height, title: [title, ...labels].join("，"), plot: <>
    {g.seats ? ys.map(y => <g key={y}>{xs.map(x =>
      <rect key={x} x={X(x) - 6} y={Y(y) - 5} width={12} height={10} rx={3} stroke="#c5a786" fill="#f7ecdc" />
    )}</g>) : <>
      <g stroke="#decdbb" strokeWidth={1}>
        {xs.map(x => <line key={x} x1={X(x)} x2={X(x)} y1={top} y2={bottom} />)}
        {ys.map(y => <line key={y} y1={Y(y)} y2={Y(y)} x1={left} x2={right} />)}
      </g>
      <path d={`M${start} ${axesY}H${end + sign * 14} M${axesX} ${bottom}V${top - 14}`} fill="none" stroke={ink} strokeWidth={1.6} />
      <Arrow x={end + sign * 14} y={axesY} heading={sign * 90} /><Arrow x={axesX} y={top - 14} heading={0} />
    </>}
    <g fontSize={14}>
      {g.alternating ? ys.map(y => <Arrow key={y} x={right + 18} y={Y(y)} heading={y % 2 ? 90 : 270} />)
        : xs.filter(x => dx >= 20 || x % 2 === 0).map(x => <text key={x} x={X(x)} y={bottom + 24}>{x}</text>)}
      {ys.filter(y => step >= 17 || y % 2 === 0).map(y => <text key={y} x={start - sign * 21} y={Y(y) + 5}>{y}</text>)}
    </g>
    <g fontWeight={700} fontSize={15}>
      <text x={end + sign * 31} y={axesY + 5}>{xName}</text>
      <text x={axesX} y={top - 24}>{yName}</text>
    </g>
    {!g.alternating && points.length === 1 && !traces.length && <path
      d={`M${start - sign * 8} ${Y(points[0][1])} H${X(points[0][0])} V${bottom + 9}`}
      fill="none" stroke={rust} strokeDasharray="4 4" strokeWidth={1.5} />}
    <Traces traces={traces} project={project} />
    {g.blocked?.map(([x,y], i) => <path key={i} d="M-6 -6L6 6 M-6 6L6 -6" transform={`translate(${X(x)} ${Y(y)})`} stroke={rust} strokeWidth={3} strokeLinecap="round" />)}
    <Marks edges={edgeSamples(traces, project)} points={points.map(([x,y,name]) => [X(x), Y(y), name])} bounds={[left - 9, top - 24, right + 19, bottom + 10]} />
  </> };
}

function compassPlot(c: Compass) {
  const cx = 165, cy = 150, radius = 105;
  const at = (angle: number, length: number): [number, number] => {
    const [x, y] = offset(angle, length);
    return [cx + x, cy - y];
  };
  const divisions = c.clock ? 12 : c.divisions;
  const rings = c.rings ?? (divisions ? 1 : 0);
  const directions = c.northOnly ? ["北"] : ["北", "东", "南", "西"];
  const maxLength = c.rings ?? Math.max(1, ...c.rays.map(r => r.length ?? 1));
  const dots: Point[] = [[cx, cy, c.origin]];
  const reserved: Bounds[] = [];
  if (divisions && divisions > 8) {
    for (const n of range(0, divisions - 1)) {
      const [x,y] = at(n * 360 / divisions, radius + 15);
      reserved.push([x - 9,y - 9,x + 9,y + 9]);
    }
  }
  const bearingLines: ReactNode[] = [];
  const angles: ReactNode[] = [];
  const spokes: Trace[] = [];
  for (const [i, { label, heading, from, length = 1 }] of c.rays.entries()) {
    const [x, y] = at(heading, radius * length / maxLength);
    const color = colors[(i + 1) % colors.length];
    spokes.push({ points: [[cx,cy], [x,y]] });
    bearingLines.push(<line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke={color} strokeWidth={2.6} />);
    if (label) dots.push([x, y, label]);
    else bearingLines.push(<Arrow key={`arrow${i}`} x={x} y={y} heading={heading} color={color} />);
    if (from === undefined) continue;
    // Stagger adjacent angle annotations, especially two bearings from north.
    const r = 34 + i * 14;
    const [a,b] = at(from, r), [u,v] = at(heading, r);
    const [tx, ty] = at((from + heading) / 2, c.rays.length === 2 && i === 1 ? 83 : r + 18);
    reserved.push([tx - 16, ty - 10, tx + 16, ty + 10]);
    angles.push(<g key={i}>
      <path d={`M${a} ${b} A${r} ${r} 0 0 ${heading > from ? 1 : 0} ${u} ${v}`} stroke={color} strokeWidth={1.8} fill="none" />
      <text x={tx} y={ty + 5} fill={color} fontWeight={700} stroke={paper} strokeWidth={4} paintOrder="stroke">{Math.abs(heading - from)}°</text>
    </g>);
  }
  const title = [c.clock ? "钟面图" : c.rings ? "雷达图" : "方位图", c.origin, ...c.rays.map(r => r.label)].filter(Boolean).join("，");
  return { width: 330, height: 300, title, plot: <>
    {range(1, rings).map(n => <circle key={n} cx={cx} cy={cy} r={radius * n / rings} stroke="#c9aa85" fill="none" />)}
    {divisions && range(0, divisions - 1).map(n => {
      const angle = n * 360 / divisions;
      const [x, y] = at(angle, radius), [tx, ty] = at(angle, radius + 15);
      return <g key={n}>
        <line x1={cx} y1={cy} x2={x} y2={y} stroke="#d4be9f" />
        {divisions > 8 && <text x={tx} y={ty + 4} fontSize={13}>{c.clock && !n ? 12 : n}</text>}
      </g>;
    })}
    {directions.map((name, i) => {
      const [tx, ty] = at(90 * i, divisions && divisions > 8 ? 139 : 132);
      return <text key={name} x={tx} y={ty + 5} fontSize={16} fontWeight={700}>{name}</text>;
    })}
    <path d="M55 150H275 M165 260V40" stroke="#96745a" strokeWidth={1.4} strokeDasharray="5 4" />
    <Arrow x={cx} y={39} heading={0} />
    {bearingLines}{angles}
    <Marks edges={edgeSamples(spokes, (x,y) => [x,y])} points={dots} bounds={[13, 29, 317, 271]} obstacles={[...reserved, [22,139,45,161], [285,139,308,161]]} />
  </> };
}

function routePlot(r: Route) {
  const all = [...r.points, ...r.traces.flatMap(trace => trace.points)];
  const xs = all.map(([x]) => x), ys = all.map(([,y]) => y);
  const minX = Math.min(...xs), maxY = Math.max(...ys);
  const dx = Math.max(...xs) - minX, dy = maxY - Math.min(...ys);
  const scale = dx || dy ? Math.min(252 / dx, 195 / dy) : 1;
  const width = Math.max(270, dx * scale + 126), height = dy * scale + 102;
  const project: Project = (x, y) => [(width - dx * scale) / 2 + (x - minX) * scale, 51 + (maxY - y) * scale];
  const title = "路线示意图，" + r.points.map(p => p[2]).filter(Boolean).join("、");
  return { width, height, title, plot: <>
    {r.north && <g><text x={20} y={24} fontWeight={700}>北</text>
      <path d="M20 34v28" stroke={ink} strokeWidth={1.6} /><Arrow x={20} y={35} heading={0} /></g>}
    <Traces traces={r.traces} project={project} />
    <Marks edges={edgeSamples(r.traces, project)} points={r.points.map(([x,y,label]) => [...project(x, y), label])} bounds={[r.north ? 34 : 8, 8, width - 8, height - 8]} />
  </> };
}

export function PositionFigure({ diagram }: { diagram?: PositionDiagram }) {
  if (!diagram) return null;
  return <>
    <Figure diagram={diagram} />
    {diagram.kind === "grid" && diagram.compareWith && <Figure diagram={diagram.compareWith} />}
  </>;
}

function Figure({ diagram }: { diagram: PositionDiagram }) {
  const { width, height, title, plot } = diagram.kind === "grid" ? gridPlot(diagram)
    : diagram.kind === "compass" ? compassPlot(diagram) : routePlot(diagram);
  const caption = diagram.caption ?? (diagram.kind === "grid" ? "方格图" : "方位示意图");
  return <FigureFrame kind={diagram.kind} position width={width} height={height} title={title} caption={caption} plot={plot} />;
}

export type DiagramPlot = { kind: string; width: number; height: number; title: string; caption: string; plot: ReactNode };

export function FigureFrame({ kind, position, width, height, title, caption, plot }: DiagramPlot & { position?: boolean }) {
  return <ZoomableFigure kind={kind} position={position} caption={caption}>
    <svg role="img" aria-label={title} viewBox={`0 0 ${width} ${height}`} fill={ink} textAnchor="middle" fontSize={15}>
      <title>{title}</title>{plot}
    </svg>
  </ZoomableFigure>;
}

export function ZoomableFigure({ kind, position, caption, children }: {
  kind: string; position?: boolean; caption: string; children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [enlarged, setEnlarged] = useState(false);
  return <figure className={styles.figure} data-position-diagram={position ? kind : undefined} data-math-diagram={position ? undefined : kind}>
    {children}
    <figcaption>
      <span>{caption}</span>
      <button type="button" onClick={() => { setEnlarged(true); dialog.current?.showModal(); }} aria-label="放大示意图">放大</button>
    </figcaption>
    <dialog ref={dialog} className={styles.zoom} aria-label="放大示意图" onClose={() => setEnlarged(false)}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <header><button type="button" onClick={() => dialog.current?.close()}>关闭 ×</button></header>
      {enlarged && <div>{children}</div>}
    </dialog>
  </figure>;
}
