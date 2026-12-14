import {
  ArrowRightLeft,
  CalendarDays,
  Check,
  CloudOff,
  Layers3,
  ScanLine,
} from "lucide-react";
import {
  resolveUrl,
  type DateInfo,
  type Manifest,
  type Pair,
  type View,
} from "../state";

type Props = {
  m: Manifest;
  root: string;
  v: View;
  a: DateInfo;
  b: DateInfo;
  pair: Pair;
  menu: number;
  setMenu: (year: number) => void;
  onSelectSide: (side: "a" | "b", year: number) => void;
  onOpenSources: () => void;
  update: (next: Partial<View>) => void;
};

export function TimelineFooter({
  m,
  root,
  v,
  a,
  b,
  pair,
  menu,
  setMenu,
  onSelectSide,
  onOpenSources,
  update,
}: Props) {
  const change = v.layer === "change";
  return (
    <footer>
      <div className="time">
        <h3>
          <CalendarDays />
          Timeline
        </h3>
        <span>Jan–Mar · Choose a year</span>
      </div>
      <div className="years">
        {m.dates.map((d) => {
          const side = d === a ? "a" : d === b ? "b" : "";
          return (
            <div className={"stop " + side} key={d.year}>
              <button
                className={"thumb " + (!d.available ? "missing" : "")}
                aria-label={
                  d.year +
                  (side === "a"
                    ? " · Left"
                    : side === "b"
                      ? " · Right"
                      : d.available
                        ? ""
                        : " · Unavailable")
                }
                aria-expanded={d.available ? menu === d.year : undefined}
                style={
                  d.available
                    ? {
                        backgroundImage:
                          "linear-gradient(10deg,#081013e6,transparent 95%),url(" +
                          resolveUrl(root, d.preview) +
                          ")",
                      }
                    : {}
                }
                onClick={() => {
                  if (!d.available) {
                    onOpenSources();
                    return;
                  }
                  setMenu(menu === d.year ? 0 : d.year);
                }}
                title={d.reason ?? "Assign year to a side"}
              >
                {side && (
                  <span className="badge">
                    {side === "a" ? "Left" : "Right"}
                  </span>
                )}
                <strong>{d.year}</strong>
                {!d.available && (
                  <small>
                    <CloudOff size={13} />
                    Unavailable
                  </small>
                )}
              </button>
              {menu === d.year && (
                <div className="menu panel">
                  {(["a", "b"] as const).map((k) => (
                    <button
                      className={k}
                      key={k}
                      onClick={() => onSelectSide(k, d.year)}
                    >
                      {k === "a" ? "Set left" : "Set right"}
                      {k === side && <Check size={14} />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <button
        className="swap"
        title="Swap years"
        aria-label="Swap years"
        onClick={() => update({ a: v.b, b: v.a })}
      >
        <ArrowRightLeft />
        <span>Swap</span>
      </button>
      {pair.approved && (
        <div className="layers">
          <button
            aria-pressed={!change}
            onClick={() => update({ layer: "rgb" })}
          >
            <Layers3 />
            Observed imagery{!change && <Check />}
          </button>
          <button
            aria-pressed={change}
            title="Vegetation to built-up"
            onClick={() => update({ layer: "change" })}
          >
            <ScanLine />
            Estimated change
            {change && <Check />}
          </button>
        </div>
      )}
    </footer>
  );
}
