"""Bundle source, the pilot and built viewer, leaving raw data and local state behind."""

from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


def bundle():
    target = Path("output/CHRONOS.zip")
    target.parent.mkdir(exist_ok=True)
    directories = [
        "apps/web/dist",
        "apps/web/src",
        "pipeline",
        "ml",
        "scripts",
        "docs",
        "tests",
        "contracts",
        "config",
    ]
    files = [
        "README.md",
        "Makefile",
        "Start CHRONOS.cmd",
        ".gitignore",
        "package.json",
        "package-lock.json",
        "pyproject.toml",
        "uv.lock",
        "tsconfig.json",
        "playwright.config.ts",
        "apps/web/vite.config.js",
        "apps/web/index.html",
        "apps/web/public/mark.svg",
        "data/blr-01.zip",
    ]
    with ZipFile(target, "w", ZIP_DEFLATED) as archive:
        for file in files:
            archive.write(file)
        for folder in directories:
            for p in sorted(Path(folder).rglob("*")):
                if (
                    p.is_file()
                    and "__pycache__" not in p.parts
                    and p.suffix not in {".pyc", ".log"}
                ):
                    archive.write(p)
        for license_path in Path("node_modules").glob("**/LICENSE*"):
            if license_path.is_file():
                archive.write(
                    license_path,
                    Path("notices") / license_path.relative_to("node_modules"),
                )
        archive.write(
            "node_modules/cesium/ThirdParty.json", "notices/cesium/ThirdParty.json"
        )
    with ZipFile(target) as archive:
        if archive.testzip() is not None:
            raise ValueError("Archive integrity failure")
        for p in [
            "Start CHRONOS.cmd",
            "apps/web/dist/index.html",
            "apps/web/dist/current.json",
            "apps/web/dist/releases/blr-01/manifest.json",
            "apps/web/dist/cesium/Cesium.js",
        ]:
            archive.getinfo(p)
        print(
            target,
            len(archive.namelist()),
            "files verified",
            target.stat().st_size,
            "bytes",
        )


if __name__ == "__main__":
    bundle()
