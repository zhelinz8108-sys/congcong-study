/** Only givens belong here. Coordinates use mathematical up, never SVG down. */
export type Point = [x: number, y: number, label?: string];
export type Trace = { points: Point[]; style?: "area" | "dashed" | "arrow" | "arc" };
type GridOptions = {
  min?: [number, number];
  axes?: [string, string];
  seats?: boolean;
  alternating?: boolean;
  reverseColumns?: boolean;
  compareWith?: Grid;
  blocked?: Point[];
  join?: "area" | "line" | "arrow";
  traces?: Trace[];
  columnScale?: number;
  caption?: string;
};
export type Grid = GridOptions & { kind: "grid"; columns: number; rows: number; points: Point[] };

export function grid(columns: number, rows: number, points: Point[] = [], options: GridOptions = {}): Grid {
  return { kind: "grid", columns, rows, points, ...options };
}

export function seats(columns: number, rows: number, points: Point[] = [], options: GridOptions = {}) {
  return grid(columns, rows, points, { seats: true, min: [1, 1], caption: "座位示意图 · 下方为前排", ...options });
}

export function box(left: number, bottom: number, right: number, top: number): Trace {
  return { style: "area", points: [[left, bottom], [right, bottom], [right, top], [left, top]] };
}

export function line(...points: Point[]): Trace {
  return { points };
}

export function guide(...points: Point[]): Trace {
  return { points, style: "dashed" };
}

// Bearings are clockwise from north. Keep the stated reference axis for the arc.
const directions = {
  北偏东: [0, 1], 北偏西: [0, -1], 南偏东: [180, -1], 南偏西: [180, 1],
  东偏北: [90, -1], 东偏南: [90, 1], 西偏北: [270, 1], 西偏南: [270, -1],
} as const;
type Bearing = keyof typeof directions;
export type Ray = { label: string; heading: number; length?: number; from?: number };
export function ray(label: string, direction: Bearing, angle: number, length = 1): Ray {
  const [from, sign] = directions[direction];
  return { label, heading: from + sign * angle, from, length };
}

export function offset(heading: number, length: number): [number, number] {
  const radians = heading * Math.PI / 180;
  return [Math.sin(radians) * length, Math.cos(radians) * length];
}

type CompassOptions = {
  caption?: string;
  rings?: number;
  divisions?: number;
  clock?: boolean;
  northOnly?: boolean;
};
export type Compass = CompassOptions & { kind: "compass"; origin: string; rays: Ray[] };
export function compass(origin: string, rays: Ray[] = [], options: CompassOptions = {}): Compass {
  return { kind: "compass", origin, rays, ...options };
}

export function bearing(origin: string, target: string, direction: Bearing, angle: number, distance = "") {
  return compass(origin, [ray(target, direction, angle)], {
    caption: [direction + angle + "°", distance].filter(Boolean).join(" · "),
  });
}

export type Route = {
  kind: "route";
  points: Point[];
  caption: string;
  north: boolean;
  traces: Trace[];
};
export function route(points: Point[], caption: string, traces: Trace[] = [line(...points)], north = true): Route {
  return { kind: "route", points, caption, north, traces };
}

// A strip represents successive distances/times without inventing geographic directions.
export function strip(points: [number, string][], caption: string) {
  return route(points.map(([distance, name]) => [distance, 0, name]), caption, undefined, false);
}

export type PositionDiagram = Grid | Compass | Route;

// Each leg uses the same distance unit. Heading is measured from north.
export function walk(start: string, legs: [name: string, heading: number, length: number][], caption: string) {
  const points: Point[] = [[0, 0, start]];
  for (const [name, heading, distance] of legs) {
    const [x, y] = points[points.length - 1];
    const [dx, dy] = offset(heading, distance);
    points.push([x + dx, y + dy, name]);
  }
  return route(points, caption, [{ points, style: "arrow" }]);
}

// For text-only exam stems, plot explicit grid points only. Do not evaluate
// formulas, read choices or guess a coordinate for an unknown vertex.
export function examPositionGrid(stem: string): Grid | undefined {
  const text = stem.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").normalize("NFKC");
  if (!/数对|坐标|方格|格点|平移|旋转|对称|[A-Z]\s*\(\s*\d+\s*,/.test(text) || /排.{0,8}号|座位|从右|向左增加/.test(text)) return;
  const points: Point[] = [];
  for (const [, name, x, y] of text.matchAll(/([A-Z][′']?)?\s*\(\s*(\d{1,2})\s*,\s*(\d{1,2})\s*\)/g)) {
    if (+x > 20 || +y > 20) return;
    if (!points.some(([a,b]) => a === +x && b === +y)) points.push([+x,+y,name]);
  }
  if (!points.length || points.length > 8) return;
  return grid(Math.max(7, ...points.map(([x]) => x + 1)), Math.max(6, ...points.map(([,y]) => y + 1)), points,
    { caption: "题干中的已知格点" });
}
