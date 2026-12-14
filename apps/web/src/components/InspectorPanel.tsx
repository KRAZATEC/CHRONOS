import { BookOpen, ChevronDown, CloudOff, MapPin, X } from "lucide-react";
import type { FileState } from "../hooks";
import {
  regionMetrics,
  resolveUrl,
  xy,
  type DateInfo,
  type Manifest,
  type Pair,
  type Square,
  type View,
} from "../state";

type Props = {
  m: Manifest;
  root: string;
  v: View;
  a: DateInfo;
  b: DateInfo;
  pair: Pair;
  rec?: FileState<{ squares: Record<string, Square> }>;
  onClose: () => void;
  onOpenSources: () => void;
};

export function InspectorPanel({
  m,
  root,
  v,
  a,
  b,
  pair,
  rec,
  onClose,
  onOpenSources,
}: Props) {
  const rm = regionMetrics(m);
  const summary = rec?.value?.squares[v.square];
  const change = v.layer === "change";

  function crop(d: DateInfo, side?: "a" | "b") {
    return (
      <div key={d.year} className={side}>
        <strong>
          {side === "a" ? "Left · " : side === "b" ? "Right · " : ""}
          {d.year}
        </strong>
        <div className="crop hatch">
          {d.available ? (
            <img
              alt={d.year + " imagery crop"}
              src={resolveUrl(root, d.crop.replace("{square}", v.square))}
            />
          ) : (
            <CloudOff size={19} />
          )}
        </div>
        <small>
          {d.available
            ? (d.usable[v.square] ?? 0) + " / " + rm.pixelsPerSquare + " usable"
            : "No data"}
        </small>
      </div>
    );
  }

  return (
    <aside
      className={
        xy(v.square, m)[0] + rm.squareSize / 2 < v.x ? "panel opposite" : "panel"
      }
    >
      <div className="heading">
        <h2>
          <MapPin size={20} />
          Pinned square
        </h2>
        <button aria-label="Close square" onClick={onClose}>
          <X />
        </button>
      </div>
      <div className="meta">
        {v.square.toUpperCase()} &nbsp; / &nbsp; {rm.squareSize} ×{" "}
        {rm.squareSize} m
      </div>
      <div className="crops active-crops">
        {crop(a, "a")}
        {crop(b, "b")}
      </div>
      <div className="stat">
        Usable in both years
        <b>
          {summary
            ? summary.usable_pixels + " / " + rm.pixelsPerSquare
            : rec?.error
              ? "Unavailable"
              : "…"}
        </b>
      </div>
      <div className="key">
        <i className="hatch" />
        Missing pixels
      </div>
      {change && summary?.status === "ok" ? (
        <>
          <h3>Vegetation to built-up</h3>
          <p>
            {summary.mapped_hectares?.toFixed(2)} ha mapped ·{" "}
            {summary.changed_pixels} of {summary.comparable_pixels} comparable
            pixels ({(summary.change_fraction_of_comparable! * 100).toFixed(1)}
            %).
          </p>
        </>
      ) : (
        <p>
          {!pair.approved
            ? "Change estimates need independent validation."
            : change
              ? "Fewer than 320 comparable pixels. Estimate withheld."
              : "Select Estimated change to see mapped transitions."}
        </p>
      )}
      <details className="date-history" key={v.square}>
        <summary>
          Full date history <ChevronDown size={16} />
        </summary>
        <div className="crops">{m.dates.map((d) => crop(d))}</div>
        {m.dates
          .filter((d) => !d.available)
          .map((d) => (
            <p key={d.year}>
              {d.year} · {d.reason}
            </p>
          ))}
      </details>
      <button className="text" onClick={onOpenSources}>
        <BookOpen />
        View sources
      </button>
    </aside>
  );
}
