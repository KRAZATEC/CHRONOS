import proj4 from "proj4";

export type DateInfo = {
  year: number;
  available: boolean;
  sensor: string;
  source: string;
  coverage: number;
  reason: string | null;
  preview: string;
  tiles: string;
  crop: string;
  usable: Record<string, number>;
};

export type Pair = {
  years: number[];
  url: string;
  quality: string;
  approved: boolean;
  overlay?: string;
  mask?: string;
};

export type PlaceLabel = {
  x: number;
  y: number;
  name: string;
  water?: boolean;
  priority?: boolean;
};

export type GuideConfig = {
  title: string;
  body: string;
  cta: string;
  view: {
    x: number;
    y: number;
    span: number;
    split: number;
    square: string;
  };
};

export type GridConfig = {
  transform: number[];
  epsg: number;
  width?: number;
  height?: number;
  square?: number;
  proj4?: string;
};

export type Manifest = {
  schema: number;
  release: string;
  area: string;
  country?: string;
  grid: GridConfig;
  extent: number[];
  dates: DateInfo[];
  pairs: Pair[];
  attribution: string;
  method: string;
  minZoom: number;
  maxZoom: number;
  places?: PlaceLabel[];
  guide?: GuideConfig;
  view?: {
    x: number;
    y: number;
    span: number;
    portrait?: { x: number; y: number; span: number };
  };
};

export type Square = {
  usable_pixels: number;
  status: string;
  comparable_pixels: number | null;
  changed_pixels: number | null;
  change_fraction_of_comparable: number | null;
  mapped_hectares: number | null;
};

export type Quality = {
  registration: { controls: unknown[]; median_m: number };
  model_id: string | null;
  limitations: string;
  precision?: number;
  recall?: number;
  uncertainty?: string;
};

export type View = {
  a: number;
  b: number;
  split: number;
  x: number;
  y: number;
  span: number;
  square: string;
  layer: "rgb" | "change";
  grid: boolean;
  labels: boolean;
  staticView?: boolean;
};

export type RegionMetrics = {
  pixelSize: number;
  widthPx: number;
  heightPx: number;
  squarePx: number;
  worldW: number;
  worldH: number;
  squareSize: number;
  rows: number;
  cols: number;
  pixelsPerSquare: number;
  originX: number;
  originY: number;
  minSpan: number;
  maxSpan: number;
};

export const DEFAULT_GRID: GridConfig = {
  epsg: 32643,
  width: 400,
  height: 300,
  square: 20,
  transform: [30, 0, 786960, 0, -30, 1437660],
};

const PROJ_DEFS: Record<number, string> = {
  4326: "EPSG:4326",
  3857: "EPSG:3857",
  32642: "+proj=utm +zone=42 +datum=WGS84 +units=m +no_defs",
  32643: "+proj=utm +zone=43 +datum=WGS84 +units=m +no_defs",
  32644: "+proj=utm +zone=44 +datum=WGS84 +units=m +no_defs",
  32645: "+proj=utm +zone=45 +datum=WGS84 +units=m +no_defs",
  32646: "+proj=utm +zone=46 +datum=WGS84 +units=m +no_defs",
  32647: "+proj=utm +zone=47 +datum=WGS84 +units=m +no_defs",
};

type ProjConverter = {
  forward(coords: [number, number]): [number, number];
  inverse(coords: [number, number]): [number, number];
};

const converterCache = new Map<string, ProjConverter>();

function getConverter(grid?: GridConfig): ProjConverter {
  const g = grid ?? DEFAULT_GRID;
  const def = g.proj4 || PROJ_DEFS[g.epsg];
  if (!def) {
    throw Error(`Unsupported projection EPSG:${g.epsg}.`);
  }
  let conv = converterCache.get(def);
  if (!conv) {
    conv = proj4("EPSG:4326", def) as ProjConverter;
    converterCache.set(def, conv);
  }
  return conv;
}

export function isSupportedGrid(grid?: GridConfig) {
  if (!grid || !Array.isArray(grid.transform) || grid.transform.length !== 6) {
    return false;
  }
  return Boolean(grid.proj4 || PROJ_DEFS[grid.epsg]);
}

export function regionMetrics(m?: Manifest): RegionMetrics {
  const g = m?.grid ?? DEFAULT_GRID;
  const t = g.transform?.length === 6 ? g.transform : DEFAULT_GRID.transform;
  const pixelSize = Math.abs(t[0]) || 30;
  const widthPx = g.width ?? 400;
  const heightPx = g.height ?? 300;
  const squarePx = g.square ?? 20;
  const worldW = widthPx * pixelSize;
  const worldH = heightPx * pixelSize;
  const squareSize = squarePx * pixelSize;
  const maxDim = Math.max(worldW, worldH);
  return {
    pixelSize,
    widthPx,
    heightPx,
    squarePx,
    worldW,
    worldH,
    squareSize,
    rows: Math.floor(heightPx / squarePx),
    cols: Math.floor(widthPx / squarePx),
    pixelsPerSquare: squarePx * squarePx,
    originX: t[2],
    originY: t[5],
    minSpan: Math.min(1500, Math.max(300, Math.round(maxDim / 8))),
    maxSpan: Math.max(30000, Math.round(maxDim * 2.5)),
  };
}

export function resolveUrl(root: string, path: string): string {
  if (!path) return "";
  if (/^(https?:)?\/\//i.test(path) || path.startsWith("/")) {
    return path;
  }
  return root + path;
}

export const clamp = (x: number, min: number, max: number) =>
  Math.max(min, Math.min(max, x));

export const nameOf = (r: number, c: number) =>
  "r" + String(r).padStart(2, "0") + "c" + String(c).padStart(2, "0");

export const pick = (x: number, y: number, m?: Manifest) => {
  const rm = regionMetrics(m);
  return x >= 0 && x < rm.worldW && y >= 0 && y < rm.worldH
    ? nameOf(Math.floor(y / rm.squareSize), Math.floor(x / rm.squareSize))
    : "";
};

export const xy = (id: string, m?: Manifest) => {
  const rm = regionMetrics(m);
  return [
    Number(id.slice(4)) * rm.squareSize,
    Number(id.slice(1, 3)) * rm.squareSize,
  ];
};

export const geo = (x: number, y: number, m?: Manifest): [number, number] => {
  const g = m?.grid ?? DEFAULT_GRID;
  const rm = regionMetrics(m);
  const conv = getConverter(g);
  return conv.inverse([rm.originX + x, rm.originY - y]) as [number, number];
};

export function pairOf(m: Manifest, a: number, b: number) {
  return m.pairs.find(
    (p) => p.years[0] === Math.min(a, b) && p.years[1] === Math.max(a, b),
  );
}

// Frame Bellandur on narrow screens. Explicit share coordinates always take precedence.
const portrait =
  typeof window !== "undefined" &&
  window.matchMedia("(max-width: 760px) and (orientation: portrait)").matches;

export const baseView = portrait
  ? { x: 2880, y: 5250, span: 5800 }
  : { x: 4090, y: 5430, span: 8150 };

export function defaultBaseView(m?: Manifest) {
  if (m?.view) {
    return portrait && m.view.portrait
      ? m.view.portrait
      : { x: m.view.x, y: m.view.y, span: m.view.span };
  }
  if (!m?.grid || (m.grid.width ?? 400) === 400) {
    return baseView;
  }
  const rm = regionMetrics(m);
  return {
    x: Math.round(rm.worldW / 2),
    y: Math.round(rm.worldH / 2),
    span: Math.round(Math.max(rm.worldW, rm.worldH) * 0.85),
  };
}

export const shorelineView = {
  x: 3200,
  y: 6050,
  span: 4700,
  split: 0.5,
  square: "r10c05",
};

export function initial(m: Manifest, q: URLSearchParams): View {
  const last =
    (!q.has("a") && !q.has("b") && pairOf(m, 2010, 2025)) || m.pairs.at(-1)!;
  const a = Number(q.get("a") ?? last.years[0]),
    b = Number(q.get("b") ?? last.years[1]);
  const pair = pairOf(m, a, b);
  if (!pair) throw Error("This date pair is unavailable in this release.");

  const rm = regionMetrics(m);
  const bv = defaultBaseView(m);
  const extent = m.extent?.length === 4 ? m.extent : [77.64, 12.9, 77.76, 13];
  const minLon = Math.min(extent[0], extent[2]) - 0.01;
  const maxLon = Math.max(extent[0], extent[2]) + 0.01;
  const minLat = Math.min(extent[1], extent[3]) - 0.01;
  const maxLat = Math.max(extent[1], extent[3]) + 0.01;

  const num = (k: string, d: number, l: number, h: number) =>
    q.has(k) && Number.isFinite(Number(q.get(k)))
      ? clamp(Number(q.get(k)), l, h)
      : d;
  const [defaultLon, defaultLat] = geo(bv.x, bv.y, m);
  const [e, n] = getConverter(m.grid).forward([
    num("lon", defaultLon, minLon, maxLon),
    num("lat", defaultLat, minLat, maxLat),
  ]);

  const square = q.get("square") || "";
  const squareMatch = /^r(\d{2})c(\d{2})$/.exec(square);
  const validSquare =
    squareMatch &&
    Number(squareMatch[1]) < rm.rows &&
    Number(squareMatch[2]) < rm.cols
      ? square
      : "";

  return {
    a,
    b,
    split: num(
      "split",
      !q.has("a") && !q.has("b") && !portrait ? 0.34 : 0.5,
      0,
      1,
    ),
    x: clamp(Math.round(e - rm.originX), 0, rm.worldW),
    y: clamp(Math.round(rm.originY - n), 0, rm.worldH),
    span: num(
      "span",
      q.has("height")
        ? num("height", 10000, rm.minSpan, rm.maxSpan) * 1.1547
        : bv.span,
      rm.minSpan,
      rm.maxSpan,
    ),
    square: validSquare,
    layer: q.get("layer") === "change" && pair.approved ? "change" : "rgb",
    grid: q.get("grid") === "1",
    labels: q.get("labels") !== "0",
    ...(q.get("static") === "1" ? { staticView: true } : {}),
  };
}

export function params(release: string, v: View, m?: Manifest) {
  const [lon, lat] = geo(v.x, v.y, m);
  return new URLSearchParams({
    release,
    a: String(v.a),
    b: String(v.b),
    split: v.split.toFixed(4),
    lon: lon.toFixed(7),
    lat: lat.toFixed(7),
    span: String(Math.round(v.span)),
    layer: v.layer,
    ...(v.square ? { square: v.square } : {}),
    ...(v.grid ? { grid: "1" } : {}),
    ...(!v.labels ? { labels: "0" } : {}),
    ...(v.staticView ? { static: "1" } : {}),
  });
}

export async function json<T>(url: string, signal?: AbortSignal): Promise<T> {
  const r = await fetch(url, {
    signal,
    cache: url === "/current.json" ? "no-store" : "default",
  });
  if (!r.ok) throw Error(`Unable to read ${url} (${r.status})`);
  return r.json();
}

export async function discover() {
  const q = new URLSearchParams(location.search);
  const release =
    q.get("release") ??
    (await json<{ release: string }>("/current.json")).release;
  if (!/^[\w-]+$/.test(release)) throw Error("Invalid release ID.");
  const root = "/releases/" + release + "/";
  const m = await json<Manifest>(root + "manifest.json");
  if (
    m.schema !== 1 ||
    m.release !== release ||
    !isSupportedGrid(m.grid) ||
    !m.pairs.length ||
    !m.pairs.every(
      (p) =>
        p.years.every((y) =>
          m.dates.some((d) => d.available && d.year === y),
        ) &&
        (!p.approved || (p.mask && p.overlay)),
    )
  )
    throw Error("Unsupported or incomplete release.");
  return { m, root, view: initial(m, q) };
}
