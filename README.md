<div align="center">

<img src="apps/web/public/mark.svg" alt="CHRONOS Logo" width="76" height="76" />

# CHRONOS

**Multi-Temporal Earth Observation & Land-Cover Comparison Engine**

*Explore calibrated Landsat surface reflectance across time with sub-pixel registration, interactive split-screen 3D/2D comparison, per-square pixel auditing, and reproducible science gates.*

<p>
  <a href="https://github.com/KRAZATEC/CHRONOS/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/KRAZATEC/CHRONOS/ci.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=white&label=CI" alt="CI Status" /></a>
  <img src="https://img.shields.io/badge/Python-3.12%2B-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python 3.12+" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript 5.9" />
  <img src="https://img.shields.io/badge/CesiumJS-1.137-6CADDF?style=for-the-badge&logo=cesium&logoColor=white" alt="CesiumJS 1.137" />
  <img src="https://img.shields.io/badge/Imagery-USGS%20Landsat%20C2%20L2-2E7D32?style=for-the-badge" alt="USGS Landsat C2 L2" />
</p>

<p>
  <a href="#-quick-start">Quick Start</a> •
  <a href="#-interactive-controls">Interactive Controls</a> •
  <a href="#-architecture">Architecture</a> •
  <a href="#-science-pipeline--quality-gates">Science Pipeline</a> •
  <a href="#-scaling-to-all-of-india">Scaling to India</a> •
  <a href="#-testing--verification">Testing</a>
</p>

</div>

---

## ✨ What is CHRONOS?

CHRONOS is a **verifiable satellite time-machine and scientific audit viewer**. Rather than showing uncalibrated screenshots or speculative AI predictions, every pixel in a CHRONOS release is backed by strict provenance, cloud/saturation masking, automated sub-pixel registration checks, and SHA-256 checksums.

The bundled **`blr-01`** pilot covers **East Bengaluru (Jan–Mar 2010, 2020, and 2025)** using processed **USGS Landsat Collection 2 Level-2 Tier 1** reflectance—working completely offline with **no API keys, no external basemap, and no cloud credentials required**.

| Capability | How CHRONOS Handles It |
| :--- | :--- |
| **Dual-Renderer Split View** | WebGL2 **CesiumJS** globe with nearest-neighbor tile sampling + automatic **Static 2D fallback** (`?static=1`, missing tiles, or no WebGL) |
| **Honest Missing-Data Handling** | The `2000` stop explicitly records catalogue unavailability; masked/cloudy pixels display a hatched pattern rather than synthetic fill |
| **Sub-Pixel Grid Auditing** | Click any square (`r00c00`–`r14c19`) to inspect aligned **20 × 20 pixel crops**, usable pixel counts, and full historical records |
| **Conservative ML Gating** | Estimated land-cover change overlays remain **withheld** unless independent labels, F1/precision/recall gates, and joint coverage thresholds pass |
| **Region-Agnostic Releases** | Manifest-driven projections (`EPSG:32642–32647`, `3857`, `4326`, or custom `proj4`), grid sizes, place labels, and external `https://` tile endpoints |

---

## 🚀 Quick Start

### Option A: One-Click Windows Launcher
If `apps/web/dist` is already built, double-click **`Start CHRONOS.cmd`**. It launches a local Python static server on `127.0.0.1:4186` and opens your browser automatically.

### Option B: Developer Mode (Fresh Checkout)
Requires **Node 22+** and **Python 3.12+** (only standard library needed to unpack and verify `data/blr-01.zip`).

```powershell
# 1. Install web dependencies
npm ci

# 2. Unpack & checksum-verify data/blr-01.zip, then launch Vite dev server
npm run dev
```

<details>
<summary><b>📦 Production Build & Preview Commands</b></summary>

```powershell
# Typecheck + build static bundle into apps/web/dist/
npm run build

# Serve production build locally on port 4186
npm run preview -- --port 4186
```

Once running on port `4186`, jump straight to a pinned shoreline comparison:
`http://127.0.0.1:4186/?release=blr-01&a=2010&b=2025&split=0.46&square=r09c05&layer=rgb`

> **Tip:** Host `apps/web/dist` at the web root of any static HTTP server. Cache versioned `/releases/<id>/` assets immutably while revalidating `current.json` and `index.html`.

</details>

---

## 🎮 Interactive Controls

<details open>
<summary><b>🧭 Map Navigation, Keyboard Shortcuts & Deep-Linking</b></summary>

| Interaction | Mouse / Touch | Keyboard (Focused Map / Slider) |
| :--- | :--- | :--- |
| **Compare Years** | Drag the vertical divider handle | `Tab` to divider → `←` / `→` |
| **Pan Camera** | Click & drag anywhere on map | `←` `↑` `↓` `→` (steps by 1 grid square) |
| **Zoom In / Out** | Scroll wheel or two-finger pinch | `+` / `=` to zoom in, `-` to zoom out |
| **Inspect Square** | Tap / click any grid cell | `Enter` to inspect center square |
| **Switch Years** | Click any timeline thumbnail → `Set left` / `Set right` | — |
| **Swap Sides** | Click **Swap** button in footer | — |
| **Dismiss Panels** | Click backdrop or `×` | `Esc` closes dialog / share / menu / square |

#### URL State Parameters (Live-Synced & Shareable)
Every pan, zoom, divider move, square pin, and layer toggle stays synced in the URL:

| Parameter | Example | Purpose |
| :--- | :--- | :--- |
| `release` | `blr-01` | Release directory under `/releases/` |
| `a` / `b` | `2010` / `2025` | Left and right comparison years |
| `split` | `0.4600` | Divider position (`0.0` to `1.0`) |
| `lon` / `lat` / `span` | `77.70` / `12.95` / `8150` | Camera center coordinates and ground span (m) |
| `square` | `r09c05` | Pinned inspection cell (`r{row}c{col}`) |
| `layer` | `rgb` \| `change` | Observed RGB vs. validated change overlay |
| `grid` / `labels` | `1` / `0` | Toggle grid overlay (`1`) or place labels (`0`) |
| `static` | `1` | Force aligned 2D preview mode without WebGL |

</details>

<details>
<summary><b>⏱️ 90-Second Guided Tour (Bellandur Lake, East Bengaluru)</b></summary>

1. **0–15 s:** Open the app and locate **Bellandur Lake** and the **HAL Airport** runway in the `2010` vs. `2025` seasonal composites.
2. **15–35 s:** Drag the divider across the airport runway and lake margins. Select `2020` in the timeline to compare intermediate years, then click **Swap**.
3. **35–55 s:** Click **Explore a shoreline** (or click any grid cell) to inspect the **20 × 20 pixel crops**, usable pixel counts, and expand **Full date history**.
4. **55–75 s:** Review the change-estimate status (withheld in `blr-01` because no external historical labels are included).
5. **75–90 s:** Open **Sources** to inspect scene IDs, cloud-clear fractions, registration offsets, and download JSON quality reports—then click **Share view** to restore the exact state in a new tab.

</details>

---

## 🏗️ Architecture

```mermaid
flowchart LR
    subgraph Pipeline["🐍 Science & Packaging Pipeline (Python)"]
        STAC["STAC / Raw Clips\n(Landsat C2 L2)"] --> PREP["pipeline.prepare\nMask QA + Align Grid"]
        PREP --> COMP["pipeline.composite\nJan–Mar Median (≥2 Dates)"]
        COMP --> REG["pipeline.registration\n14×14 Patch NCC Checks"]
        REG --> PKG["pipeline.package\nTiles, Crops & Manifest"]
        COMP --> ML["ml.train / ml.evaluate\nOptional Gated Change"]
        ML --> PKG
        PKG --> VER["pipeline.verify\nJSON Schema + SHA-256 Gates"]
    end

    subgraph Web["⚛️ Interactive Viewer (React + TypeScript + CesiumJS)"]
        VER --> MAN["manifest.json\nGrid, Bounds, Dates, Pairs"]
        MAN --> GLOBE["Globe.tsx\nCesiumJS Split-Screen WebGL2"]
        MAN --> MAP["Map.tsx\nPan/Zoom, Grid, Places, Static 2D"]
        MAN --> INSP["InspectorPanel.tsx\n20×20 Crops & Square Stats"]
        MAN --> SRC["SourcesDialog.tsx\nProvenance & Quality Audit"]
    end
```

<details>
<summary><b>📂 Repository Structure</b></summary>

```text
CHRONOS/
├── apps/web/                   # React 19 + Vite + CesiumJS frontend
│   ├── src/
│   │   ├── state.ts            # Manifest discovery, proj4 CRS math, URL state
│   │   ├── hooks.ts            # Abortable fetch + retry hook (useFile)
│   │   ├── Globe.tsx           # CesiumJS WebGL2 split-screen renderer
│   │   ├── Map.tsx             # Interactive canvas, grid, places, static fallback
│   │   ├── main.tsx            # App shell, keyboard shortcuts, URL sync
│   │   └── components/         # InspectorPanel, SourcesDialog, TimelineFooter
│   └── public/mark.svg         # Brand mark
├── pipeline/                   # Reproducible Earth observation pipeline
│   ├── inventory.py            # Planetary Computer STAC search & download ledger
│   ├── prepare.py              # QA_PIXEL / QA_RADSAT masking & grid alignment
│   ├── composite.py            # Multi-date median compositing & coverage checks
│   ├── registration.py         # Sub-pixel normalized cross-correlation checks
│   ├── tiles.py                # Web Mercator XYZ tile pyramid generator
│   ├── package.py              # Release packager + SHA-256 manifest builder
│   └── verify.py               # Strict release gate & schema validator
├── ml/                         # Optional, strictly gated change modeling
│   ├── features.py             # Spectral indices & feature extraction
│   ├── train.py / evaluate.py  # Model training & precision/recall/F1 auditing
│   └── change.py               # Per-square transition & area summarizer
├── config/east-blr/            # Pilot region config (grid, policy, inventory)
├── contracts/                  # JSON Schemas (manifest, pair, quality, source, square)
├── data/blr-01.zip             # Redistributable offline pilot release archive
├── scripts/                    # Release bootstrapper, bundle helper & Windows server
├── tests/                      # Pytest, synthetic fixture, Vitest & Playwright E2E
└── .github/workflows/ci.yml    # Automated lint, test, verify & build CI
```

</details>

---

## 🔬 Science Pipeline & Quality Gates

All science products are reproducible from source via `uv` and gated by [pipeline/verify.py](pipeline/verify.py) before a release can be activated:

| Gate | Threshold (`config/east-blr/policy.json`) | Purpose |
| :--- | :--- | :--- |
| **Clear Dates per Pixel** | `≥ 2` distinct UTC dates | Prevents single-scene cloud/artifact contamination |
| **Annual Coverage** | `≥ 90%` (`0.90`) | Rejects sparse seasonal windows (e.g., Year `2000` is marked unavailable) |
| **Registration Controls** | `≥ 10` matches, max offset `≤ 15 m` | Ensures multi-year spatial alignment (median offsets `2.97–4.13 m` in `blr-01`) |
| **Joint Square Coverage** | `≥ 320 / 400` usable pixels | Suppresses change estimates over low-coverage squares |
| **ML Approval Gate** | Macro-F1 `≥ 0.80`, Precision/Recall `≥ 0.75` | Prevents unvalidated change maps from shipping |

<details>
<summary><b>🛠️ Rebuild Science Products from Scratch</b></summary>

Requires [uv](https://docs.astral.sh/uv/) and internet access to Microsoft Planetary Computer STAC / Azure Storage (temporary SAS tokens are never written to releases):

```powershell
uv sync --frozen --python 3.12

# Run step-by-step (or simply: make verify RELEASE=blr-02)
uv run --frozen python -m pipeline.inventory --existing --download
uv run --frozen python -m pipeline.prepare
uv run --frozen python -m pipeline.composite
uv run --frozen python -m pipeline.registration
uv run --frozen python -m pipeline.package blr-02
uv run --frozen python -m pipeline.verify blr-02

# After visual review, activate the staged release & rebuild the web app
uv run --frozen python -m pipeline.verify blr-02 --activate
npm run build
```

Use `CHRONOS_CONFIG=config/<region>` to target a custom region directory. Deep technical details are documented in [docs/method.md](docs/method.md) and [ml/labels/README.md](ml/labels/README.md).

</details>

---

## 🌏 Scaling to All of India

CHRONOS separates the **viewer engine** from **region definitions** so you can publish city-scale offline bundles alongside a **country-wide India release**:

1. **Custom Grids & Projections**: Set `grid.epsg` (supports `32642–32647` across India's UTM zones, `3857`, `4326`, or any custom `grid.proj4` string), `grid.width`, `grid.height`, `grid.square`, and `extent` in `manifest.json`.
2. **External Dynamic Tile Servers**: Point `dates[*].tiles` and `pairs[*].overlay` to `https://.../{z}/{x}/{y}.png` endpoints (such as **TiTiler** over Cloud-Optimized GeoTIFFs or Microsoft Planetary Computer Data APIs) instead of pre-rendering millions of static PNG tiles.
3. **Custom Places & Guided Tours**: Define `places` and `guide` directly inside `manifest.json` without modifying frontend TypeScript code.

---

## 🧪 Testing & Verification

Every pull request and push to `main` is verified by [ci.yml](.github/workflows/ci.yml):

```powershell
# Python lint, unit tests, fixture audit & release checksum gate
uv run --frozen ruff check .
uv run --frozen python -m pytest -q
uv run --frozen python tests/fixtures/check_summary.py
uv run --frozen python -m pipeline.verify blr-01

# Web typecheck, unit tests, production build & Playwright E2E suite
npx tsc --noEmit
npm test
npm run build
npm run e2e
```

---

## 📜 Credits & Attribution

- **Satellite Imagery**: Landsat Collection 2 Level-2 Surface Reflectance courtesy of the **U.S. Geological Survey (USGS)**, accessed via **Microsoft Planetary Computer**.
- **Built With**: React, TypeScript, Vite, CesiumJS, proj4, Lucide, Rasterio, PyProj, Scikit-Learn, SciPy, and Playwright.

<div align="center">
  <sub>See <a href="docs/method.md">docs/method.md</a> for full methodology, registration audits, and data rights.</sub>
</div>
