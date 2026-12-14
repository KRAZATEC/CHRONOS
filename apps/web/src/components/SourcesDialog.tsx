import { useEffect, useRef } from "react";
import { ChevronDown, Download, ExternalLink, X } from "lucide-react";
import { useFile } from "../hooks";
import { resolveUrl, type DateInfo, type Manifest, type Pair, type Quality } from "../state";

type Source = {
  scenes: {
    utc: string;
    product: string;
    clear: number;
    uri: string;
    decision: string;
  }[];
  policy: string;
  counts?: number[];
};

function SourceRow({ d, root }: { d: DateInfo; root: string }) {
  const url = resolveUrl(root, d.source);
  const data = useFile<Source>(url);
  return (
    <details open={!d.available}>
      <summary>
        <strong>{d.year}</strong>
        {d.sensor}
        <small>
          {d.available ? (d.coverage * 100).toFixed(3) + "%" : "Unavailable"}
        </small>
        <ChevronDown size={16} />
      </summary>
      {d.reason && <p>{d.reason}</p>}
      {data?.error ? (
        <p>
          Source unavailable ({data.error}){" "}
          <button className="text" onClick={data.retry}>
            Retry
          </button>
        </p>
      ) : (
        data?.value &&
        d.available && (
          <>
            <p>{data.value.policy}</p>
            {data.value.scenes.map((s) => (
              <a
                className="scene"
                href={s.uri}
                target="_blank"
                rel="noreferrer"
                key={s.product}
              >
                <span>
                  {s.utc.substring(0, 10)} · {s.decision} ·{" "}
                  {(s.clear * 100).toFixed(1)}% clear
                  <br />
                  {s.product}
                </span>
                <ExternalLink size={13} />
              </a>
            ))}
          </>
        )
      )}
      <a download href={url}>
        <Download size={15} /> Source record
      </a>
    </details>
  );
}

type Props = {
  open: boolean;
  onClose: () => void;
  m: Manifest;
  root: string;
  pair: Pair;
  quality?: ReturnType<typeof useFile<Quality>>;
};

export function SourcesDialog({
  open,
  onClose,
  m,
  root,
  pair,
  quality,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const q = quality?.value;

  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialog.current) onClose();
      }}
    >
      <article>
        <div className="heading">
          <h2>Sources &amp; methods</h2>
          <button aria-label="Close sources" onClick={onClose}>
            <X />
          </button>
        </div>
        <div className="meta">
          {m.area} &nbsp; / &nbsp; {m.release}
        </div>
        <h3>Observed imagery</h3>
        <p>{m.method}</p>
        {m.dates.map((d) => (
          <SourceRow key={d.year} d={d} root={root} />
        ))}
        <h3>Alignment · {pair.years.join("–")}</h3>
        {q ? (
          <>
            <p>
              Median offset of {q.registration.median_m} m across{" "}
              {q.registration.controls.length} matched patches. Target ≤ 15 m.
              Automated matching can miss local shifts.
            </p>
            <h3>
              Estimated change · {pair.approved ? "Enabled" : "Withheld"}
            </h3>
            {q.model_id && (
              <p>
                {q.model_id} · Precision {q.precision} · Recall {q.recall} ·{" "}
                {q.uncertainty}
              </p>
            )}
            <p>{q.limitations}</p>
            <a href={resolveUrl(root, pair.quality)} download>
              <Download size={15} />
              Quality report
            </a>
          </>
        ) : quality?.error ? (
          <p>
            Quality report unavailable{" "}
            <button className="text" onClick={quality.retry}>
              Retry
            </button>
          </p>
        ) : (
          <p>Loading…</p>
        )}
        <p>
          {m.attribution}.{" "}
          <a
            href="https://www.usgs.gov/landsat-missions/landsat-collection-2-surface-reflectance"
            rel="noreferrer"
            target="_blank"
          >
            USGS Collection 2 <ExternalLink size={13} />
          </a>
        </p>
      </article>
    </dialog>
  );
}
