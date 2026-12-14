import { createRoot } from "react-dom/client";
import { useState, useEffect } from "react";
import {
  MapPin,
  BookOpen,
  Share2,
  Check,
  X,
  MousePointer2,
} from "lucide-react";
import {
  discover,
  params,
  shorelineView,
  pairOf,
  resolveUrl,
  type View,
  type Quality,
  type Square,
} from "./state";
import { useFile } from "./hooks";
import { MapView } from "./Map";
import { SourcesDialog } from "./components/SourcesDialog";
import { InspectorPanel } from "./components/InspectorPanel";
import { TimelineFooter } from "./components/TimelineFooter";
import "@fontsource-variable/space-grotesk/index.css";
import "@fontsource-variable/inter/index.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "cesium/Build/Cesium/Widgets/widgets.css";
import "./style.css";

type Data = Awaited<ReturnType<typeof discover>>;

function App({ m, root, view }: Data) {
  const [v, set] = useState(view),
    [sources, open] = useState(false),
    [full, expand] = useState(false),
    [message, tell] = useState(""),
    [share, copy] = useState(false);
  const [menu, choose] = useState(0);
  const [guide, showGuide] = useState(
    () =>
      (Boolean(m.guide) || m.release === "blr-01") &&
      !view.square &&
      !new URLSearchParams(location.search).has("a"),
  );

  const update = (next: Partial<View>) => set((prev) => ({ ...prev, ...next }));
  const a = m.dates.find((d) => d.year === v.a)!,
    b = m.dates.find((d) => d.year === v.b)!;
  const pair = pairOf(m, v.a, v.b)!;
  const rec = useFile<{ squares: Record<string, Square> }>(
    resolveUrl(root, pair.url),
  );
  const quality = useFile<Quality>(resolveUrl(root, pair.quality));

  function explore() {
    showGuide(false);
    const target = m.guide?.view ?? shorelineView;
    update({ ...target, a: pair.years[0], b: pair.years[1], layer: "rgb", labels: true });
  }

  useEffect(() => {
    const timer = setTimeout(() => tell(""), 3400);
    return () => clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (sources) open(false);
        else if (share) copy(false);
        else if (menu) choose(0);
        else if (v.square) update({ square: "" });
        else expand(false);
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [sources, share, menu, v.square]);

  const url = "?" + params(m.release, v, m);
  useEffect(() => {
    const id = setTimeout(() => history.replaceState(null, "", url), 100);
    return () => clearTimeout(id);
  }, [url]);

  function select(side: "a" | "b", year: number) {
    choose(0);
    const other = side === "a" ? "b" : "a";
    if (v[other] === year) {
      update({ a: v.b, b: v.a });
      return;
    }
    const p = pairOf(m, year, v[other]);
    if (!p) {
      tell("Alignment check unavailable for this pair.");
      return;
    }
    update({ [side]: year, layer: p.approved ? v.layer : "rgb" });
  }

  const shareUrl = location.origin + location.pathname + url;
  async function shareView() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      tell("View link copied");
    } catch {
      copy(true);
    }
  }

  const change = v.layer === "change";
  return (
    <div className={"app" + (full ? " full" : "")}>
      <header>
        <div className="brand">
          <img src="/mark.svg" alt="" />
          CHRONOS
        </div>
        <div className="location">
          <MapPin size={17} />
          {m.area}
          <span>{m.country ?? "India"}</span>
        </div>
        <div className="actions">
          <button onClick={() => open(true)}>
            <BookOpen />
            Sources
          </button>
          <button aria-label="Share view" className="share" onClick={shareView}>
            <Share2 />
            <span>Share view</span>
          </button>
        </div>
      </header>
      <MapView
        {...{ m, v, root, a, b, pair, update, full, guide, explore }}
        dismissGuide={() => showGuide(false)}
        expand={() => expand(!full)}
      />
      <TimelineFooter
        {...{ m, root, v, a, b, pair, menu, update }}
        setMenu={choose}
        onSelectSide={select}
        onOpenSources={() => open(true)}
      />
      {v.square && (
        <InspectorPanel
          {...{ m, root, v, a, b, pair, rec }}
          onClose={() => update({ square: "" })}
          onOpenSources={() => open(true)}
        />
      )}
      {change && (
        <div className="legend panel">
          🟧 Vegetation to built-up · {pair.years.join("–")}
        </div>
      )}
      <SourcesDialog
        open={sources}
        onClose={() => open(false)}
        m={m}
        root={root}
        pair={pair}
        quality={quality}
      />
      {share && (
        <div className="copy panel">
          <input
            aria-label="View link"
            autoFocus
            onFocus={(e) => e.target.select()}
            readOnly
            value={shareUrl}
          />
          <button onClick={() => copy(false)}>
            <X />
          </button>
        </div>
      )}
      {message && (
        <div role="status" className="toast panel">
          <Check size={18} />
          {message}
        </div>
      )}
      {menu !== 0 && (
        <button
          className="dismiss"
          aria-label="Close year selection"
          onClick={() => choose(0)}
        />
      )}
    </div>
  );
}

const root = createRoot(document.getElementById("root")!);
root.render(
  <div className="loading">
    <img width="36" src="/mark.svg" />
    Loading CHRONOS
  </div>,
);

discover()
  .then((data) => root.render(<App {...data} />))
  .catch((err) =>
    root.render(
      <div className="loading">
        <MousePointer2 />
        Could not load comparison<p>{err.message}</p>
        <button className="share" onClick={() => location.reload()}>
          Retry
        </button>
        <a href="/">Open current release</a>
      </div>,
    ),
  );
