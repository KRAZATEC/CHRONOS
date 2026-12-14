import {
  useState,
  useRef,
  useCallback,
  useLayoutEffect,
  type PointerEvent,
} from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Minus,
  LocateFixed,
  Grid2X2,
  Maximize,
  Minimize,
  MapPin,
  Tags,
  Waves,
  X,
  ArrowRight,
} from "lucide-react";
import {
  geo,
  clamp,
  pick,
  xy,
  defaultBaseView,
  regionMetrics,
  resolveUrl,
  type View,
  type Manifest,
  type DateInfo,
  type Pair,
  type PlaceLabel,
} from "./state";
import Globe from "./Globe";

type Props = {
  m: Manifest;
  root: string;
  v: View;
  update: (s: Partial<View>) => void;
  a: DateInfo;
  b: DateInfo;
  pair: Pair;
  guide: boolean;
  explore: () => void;
  dismissGuide: () => void;
  full: boolean;
  expand: () => void;
};

const DEFAULT_BLR_PLACES: PlaceLabel[] = [
  { x: 82, y: 207, name: "Bellandur Lake", water: true },
  { x: 335, y: 157, name: "Varthur Lake", water: true },
  { x: 183, y: 128, name: "Marathahalli", priority: true },
  { x: 116, y: 243, name: "Bellandur" },
  { x: 291, y: 107, name: "Kundalahalli" },
  { x: 349, y: 204, name: "Varthur" },
  { x: 70, y: 130, name: "HAL Airport" },
  { x: 222, y: 214, name: "Panathur", priority: true },
  { x: 300, y: 47, name: "Whitefield" },
  { x: 105, y: 53, name: "Kaggadasapura" },
];

export function MapView({
  m,
  v,
  a,
  b,
  pair,
  root,
  update,
  guide,
  explore,
  dismissGuide,
  full,
  expand,
}: Props) {
  const el = useRef<HTMLDivElement>(null);
  const [size, resize] = useState([0, 0]),
    [w, h] = size;
  const [automaticFallback, flat] = useState(false);
  const fallback = v.staticView || automaticFallback;
  const [failed, error] = useState("");
  const fail = useCallback(() => flat(true), []);
  const [hover, point] = useState("");
  const [coord, position] = useState<number[]>();
  const pointers = useRef(new Map<number, number[]>());
  const start = useRef({ x: 0, y: 0, drag: false });

  const rm = regionMetrics(m);
  const bv = defaultBaseView(m);
  const places = m.places ?? (m.release === "blr-01" ? DEFAULT_BLR_PLACES : []);
  const max = Math.max(w, h, 1),
    scale = max / v.span;
  const left = w / 2 - v.x * scale,
    top = h / 2 - v.y * scale;
  const px = (n: number) => left + n * scale,
    py = (n: number) => top + n * scale;
  const imgStyle = {
    left,
    top,
    width: rm.worldW * scale,
    height: rm.worldH * scale,
  };
  const [lon, lat] = geo(coord?.[0] ?? v.x, coord?.[1] ?? v.y, m);
  const dist =
    scale > 0.3 ? 200 : scale > 0.15 ? 500 : scale > 0.05 ? 1000 : 10000;

  function pan(x: number, y: number, span = v.span) {
    update({
      x: clamp(x, 0, rm.worldW),
      y: clamp(y, 0, rm.worldH),
      span: clamp(span, rm.minSpan, rm.maxSpan),
    });
  }

  function zoom(factor: number, dx = 0, dy = 0) {
    const span = clamp(v.span * factor, rm.minSpan, rm.maxSpan);
    pan(
      v.x + (dx * (v.span - span)) / max,
      v.y + (dy * (v.span - span)) / max,
      span,
    );
  }

  useLayoutEffect(() => {
    const obs = new ResizeObserver(([entry]) =>
      resize([entry.contentRect.width, entry.contentRect.height]),
    );
    obs.observe(el.current!);
    return () => obs.disconnect();
  }, []);

  function local(e: PointerEvent) {
    const rect = el.current!.getBoundingClientRect();
    return [
      (e.clientX - rect.left - left) / scale,
      (e.clientY - rect.top - top) / scale,
    ];
  }

  function move(e: PointerEvent) {
    const [x, y] = local(e);
    position([x, y]);
    const set = pointers.current,
      old = set.get(e.pointerId);
    if (!old) {
      point(pick(x, y, m));
      return;
    }
    const s = start.current;
    if (Math.hypot(e.clientX - s.x, e.clientY - s.y) > 4 || set.size > 1)
      s.drag = true;
    if (!s.drag) return;
    point("");
    if (set.size === 2) {
      const other = Array.from(set.values()).find((p) => p !== old)!;
      zoom(
        Math.hypot(old[0] - other[0], old[1] - other[1]) /
          Math.max(1, Math.hypot(e.clientX - other[0], e.clientY - other[1])),
      );
    } else
      pan(
        v.x - (e.clientX - old[0]) / scale,
        v.y - (e.clientY - old[1]) / scale,
      );
    set.set(e.pointerId, [e.clientX, e.clientY]);
  }

  function sideLabel(side: "a" | "b", date: DateInfo) {
    return (
      <div
        className={"date panel " + side}
        aria-label={side === "a" ? "Left year" : "Right year"}
      >
        <span>{side === "a" ? "Left" : "Right"}</span>
        <strong>{date.year}</strong>
      </div>
    );
  }

  const split = (e: PointerEvent) =>
    update({
      split: clamp(
        (e.clientX - el.current!.getBoundingClientRect().left) / w,
        0,
        1,
      ),
    });

  const change = v.layer === "change";
  const urls = [a.preview, b.preview, ...(change ? [pair.mask!] : [])];
  const broken = urls.includes(failed);
  const guideTitle = m.guide?.title ?? "Along Bellandur Lake";
  const guideBody =
    m.guide?.body ??
    "Drag across the lake to compare blue water in 2010 with darker green margins in 2025. Use the HAL runway as a reference.";
  const guideCta = m.guide?.cta ?? "Explore a shoreline";

  return (
    <main className="map" ref={el}>
      <div
        className="surface"
        role="application"
        aria-label="Comparison map. Arrow keys to pan, plus and minus to zoom, Enter to inspect centre."
        tabIndex={0}
        onWheel={(e) =>
          zoom(
            Math.exp(clamp(e.deltaY, -200, 200) * 0.0018),
            e.clientX - w / 2,
            e.clientY - el.current!.getBoundingClientRect().top - h / 2,
          )
        }
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
          start.current = {
            x: e.clientX,
            y: e.clientY,
            drag: pointers.current.size > 1,
          };
        }}
        onPointerMove={move}
        onPointerLeave={() => {
          point("");
          position(undefined);
        }}
        onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
        onPointerUp={(e) => {
          pointers.current.delete(e.pointerId);
          if (!start.current.drag) {
            const [x, y] = local(e);
            update({ square: pick(x, y, m) });
            point("");
          }
        }}
        onKeyDown={(e) => {
          const step = rm.squareSize;
          switch (e.key) {
            case "ArrowLeft":
              pan(v.x - step, v.y);
              break;
            case "ArrowRight":
              pan(v.x + step, v.y);
              break;
            case "ArrowUp":
              pan(v.x, v.y - step);
              break;
            case "ArrowDown":
              pan(v.x, v.y + step);
              break;
            case "Enter":
              update({ square: pick(v.x, v.y, m) });
              break;
            case "+":
            case "=":
              zoom(0.75);
              break;
            case "-":
              zoom(1.33);
              break;
            default:
              return;
          }
          e.preventDefault();
        }}
      >
        <div style={imgStyle} className="raster hatch" />
        {urls.map((src, i) => (
          <div
            key={i}
            style={{
              clipPath:
                i === 0
                  ? "inset(0 " + (100 - 100 * v.split) + "% 0 0)"
                  : i === 1
                    ? "inset(0 0 0 " + 100 * v.split + "%)"
                    : undefined,
            }}
            className="clip"
          >
            <img
              key={src}
              draggable={false}
              style={imgStyle}
              alt=""
              onError={() => error(src)}
              className="raster"
              src={resolveUrl(root, src)}
            />
          </div>
        ))}
        {!fallback && w > 0 && (
          <Globe
            {...{ root, v, m, fail }}
            left={a.tiles}
            right={b.tiles}
            size={size.join()}
            overlay={change ? pair.overlay : undefined}
          />
        )}
        {[a, b].map(
          (d, i) =>
            d.coverage < 1 && (
              <div
                className="clip"
                key={d.year}
                style={{
                  clipPath:
                    i === 0
                      ? "inset(0 " + (100 - 100 * v.split) + "% 0 0)"
                      : "inset(0 0 0 " + 100 * v.split + "%)",
                }}
              >
                <div
                  className="raster hatch"
                  style={{
                    ...imgStyle,
                    maskImage:
                      "linear-gradient(white,white),url(" +
                      resolveUrl(root, d.preview) +
                      ")",
                    maskSize: "100% 100%",
                    maskComposite: "exclude",
                  }}
                />
              </div>
            ),
        )}
        <div className="shade" />
        {v.grid && (
          <div
            className="grid"
            style={{
              ...imgStyle,
              backgroundSize:
                rm.squareSize * scale + "px " + rm.squareSize * scale + "px",
            }}
          />
        )}
        {v.labels &&
          places.map(({ x, y, name, water, priority }) => {
            const labelX = px(x * rm.pixelSize),
              labelY = py(y * rm.pixelSize);
            if (
              labelX < 66 ||
              labelX > w - 66 ||
              labelY < 30 ||
              labelY > h - 28 ||
              (!water && scale < 0.078 && w >= 630) ||
              (w < 630 && !water && !priority && scale < 0.15)
            )
              return null;
            if (w < 630 && labelX > w - 115 && Math.abs(labelY - h / 2) < 175)
              return null;
            return (
              <div
                key={name}
                style={{ left: labelX, top: labelY }}
                className={"place " + (water ? "water" : "")}
              >
                {water ? <Waves size={18} /> : <i />}
                {name}
              </div>
            );
          })}
        {[v.square, hover].map((id, i) => {
          if (!id || (i && !v.grid)) return null;
          const [x, y] = xy(id, m);
          return (
            <div
              key={i}
              className={"box " + (i ? "hover" : "")}
              style={{
                left: px(x),
                top: py(y),
                width: rm.squareSize * scale,
                height: rm.squareSize * scale,
              }}
            >
              {!i && <MapPin size={21} />}
            </div>
          );
        })}
        <div className="target">+</div>
      </div>
      <div
        className="divider"
        style={
          {
            left: 100 * v.split + "%",
            "--handle-offset":
              clamp(w * v.split, 26, w - 26) - w * v.split + "px",
          } as React.CSSProperties
        }
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          split(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) split(e);
        }}
      >
        <div className="handle">
          <ChevronLeft />
          <ChevronRight />
        </div>
        <input
          type="range"
          min={0}
          max={1000}
          aria-label="Comparison divider"
          aria-valuetext={Math.round(v.split * 100) + " percent"}
          value={Math.round(v.split * 1000)}
          onChange={(e) => update({ split: +e.target.value / 1000 })}
        />
      </div>
      {!broken && (
        <>
          {sideLabel("a", a)}
          {sideLabel("b", b)}
        </>
      )}
      <div className="tools">
        <button
          title="Reset view"
          aria-label="Reset view"
          className="compass panel"
          onClick={() => update({ ...bv, split: 0.5 })}
        >
          <span>N</span>
          <svg width="21" height="23" viewBox="0 0 22 24">
            <path fill="#fff" d="M11 1 2 23l9-5 9 5Z" />
            <path fill="#829895" d="M11 1v17l9 5Z" />
          </svg>
        </button>
        <div className="panel">
          <button
            aria-label="Zoom in"
            title="Zoom in"
            onClick={() => zoom(0.75)}
          >
            <Plus />
          </button>
          <button
            aria-label="Zoom out"
            title="Zoom out"
            onClick={() => zoom(4 / 3)}
          >
            <Minus />
          </button>
        </div>
        <div className="panel">
          <button
            aria-label="Centre map"
            title="Centre map"
            onClick={() => update(bv)}
          >
            <LocateFixed />
          </button>
          <button
            title={`${rm.squareSize} m grid`}
            aria-label="Toggle square grid"
            aria-pressed={v.grid}
            onClick={() => update({ grid: !v.grid })}
          >
            <Grid2X2 />
          </button>
          <button
            title="Place labels"
            aria-label="Place labels"
            aria-pressed={v.labels}
            onClick={() => update({ labels: !v.labels })}
          >
            <Tags />
          </button>
          <button
            title="Expand map"
            aria-label="Expand map"
            aria-pressed={full}
            onClick={expand}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </div>
      <div className="scale">
        {dist >= 1000 ? dist / 1000 + " km" : dist + " m"}
        <i style={{ width: scale * dist }} />
      </div>
      {guide && !v.square && (
        <section
          className="shore-guide panel"
          aria-label={guideTitle + " introduction"}
        >
          <button
            className="guide-close"
            aria-label="Dismiss shoreline guide"
            onClick={dismissGuide}
          >
            <X size={17} />
          </button>
          <h1>{guideTitle}</h1>
          <p>{guideBody}</p>
          <button className="explore" onClick={explore}>
            {guideCta} <ArrowRight size={16} />
          </button>
        </section>
      )}
      <div className="coords">
        {lat.toFixed(4)}° N &nbsp; {lon.toFixed(4)}° E
      </div>
      <div className="credit" role="status">
        {fallback && (
          <strong>
            {v.staticView
              ? "Static view · requested"
              : "Static view · map unavailable"}
          </strong>
        )}
        <span>USGS Landsat · {rm.pixelSize} m pixels</span>
      </div>
      {broken && (
        <div className="error panel">
          Imagery unavailable{" "}
          <button onClick={() => location.reload()}>Retry</button>
        </div>
      )}
    </main>
  );
}
