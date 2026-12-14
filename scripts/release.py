"""Standard-library bootstrap for the redistributable imagery-only pilot."""

import hashlib
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
public = root / "apps/web/public"
release = public / "releases/blr-01"
bundle = root / "data/blr-01.zip"
if "--pack" in sys.argv:
    bundle.parent.mkdir(exist_ok=True)
    with ZipFile(bundle, "x", ZIP_DEFLATED) as archive:
        for p in sorted(release.rglob("*")):
            if p.is_file():
                archive.write(p, p.relative_to(release))
if not release.exists():
    with ZipFile(bundle) as archive:
        archive.extractall(release)
for line in (release / "checksums.sha256").read_text().splitlines():
    file = release / line[66:]
    if hashlib.sha256(file.read_bytes()).hexdigest() != line[:64]:
        raise ValueError(f"Corrupt pilot release file: {file}")
pointer = public / "current.json"
if not pointer.exists():
    pointer.write_text('{"release":"blr-01"}\n')
