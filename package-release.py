"""Build release archives from local esbuild and the four precompiled Go launchers."""

import hashlib
import json
import sys
import plistlib
import subprocess
import tarfile
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parent
NAME = "CSE 220 Practice"
VERSION = "1.1.1"
NODE = "v24.24.0"
CACHE = ROOT / ".cache" / f"node-{NODE}"
DIST = ROOT / "dist"
TARGETS = ("linux-x64", "win-x64", "darwin-x64", "darwin-arm64")
# Pin the official SHASUMS256.txt so cached checksums are verified too.
MANIFEST_SHA256 = "b32739fdcdf461db1b6a446350f9fbc8fe147e65bc38976015c6553181de21cb"
# Only ship application files. Never copy local catalogs, runtimes or caches.
FILES = (
    "exam.css", "debugger.css", "exam.js", "debugger.js", "study.js", "cheat-data.js",
    "c-track.js", "mips-track.js", "Trace.java", "trace.js",
    "launcher.js", "setup-runner.js", "server.js", "runner.js", "catalog.js",
    "imports.js", "problems.js", "practical.js", "file-lab.js", "app.js", "editor.js",
    "import-ui.js", "package.json", "prompt.txt", "Containerfile", "run.sh",
    ".containerignore", "public/index.html", "public/style.css",
)


def sha256(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def download(filename, expected):
    path = CACHE / filename
    if path.is_file() and sha256(path) == expected:
        return path
    with TemporaryDirectory(dir=CACHE) as tmp:
        part = Path(tmp) / filename
        subprocess.run([
            "curl", "-fsSL", "--retry", "3", "--proto", "=https",
            f"https://nodejs.org/dist/{NODE}/{filename}", "-o", part,
        ], check=True)
        if sha256(part) != expected:
            raise ValueError(f"Node SHA256 mismatch for {filename}")
        part.replace(path)
    return path


def runtime(target, checksums):
    base = f"node-{NODE}-{target}"
    windows = target == "win-x64"
    filename = base + (".zip" if windows else ".tar.xz")
    path = download(filename, checksums[filename])
    if windows:
        with zipfile.ZipFile(path) as source:
            return source.read(f"{base}/node.exe"), source.read(f"{base}/LICENSE")
    members = {}
    with tarfile.open(path, "r:xz") as source:
        for member in source:
            if member.name in (f"{base}/bin/node", f"{base}/LICENSE"):
                members[member.name] = source.extractfile(member).read()
                if len(members) == 2:
                    break
    return members[f"{base}/bin/node"], members[f"{base}/LICENSE"]


def package(target, checksums, files, stage):
    node, license_text = runtime(target, checksums)
    suffix = ".exe" if target == "win-x64" else ""
    output = stage / f"CSE-220-Practice-v{VERSION}-{target}.zip"
    with zipfile.ZipFile(output, "w") as archive:
        def add(path, data, executable=False):
            entry = zipfile.ZipInfo(path)
            entry.create_system = 3
            entry.external_attr = (0o100755 if executable else 0o100644) << 16
            archive.writestr(entry, data, zipfile.ZIP_DEFLATED, compresslevel=6)

        root = f"{NAME}/"
        if target.startswith("darwin-"):
            contents = f"{NAME}.app/Contents/"
            add(contents + "Info.plist", plistlib.dumps({
                "CFBundleName": NAME,
                "CFBundleExecutable": NAME,
                "CFBundleIdentifier": "com.cse220.practice",
                "CFBundlePackageType": "APPL",
                "CFBundleShortVersionString": VERSION,
                "CFBundleVersion": VERSION,
            }))
            root = contents + "MacOS/"
        launcher = ROOT / ".cache" / "launchers" / target
        add(root + NAME + suffix, launcher.read_bytes(), True)
        app = root + "app/"
        add(app + "node" + suffix, node, True)
        add(app + "LICENSE", license_text)
        for name, data in files.items():
            add(app + name, data, name == "run.sh")
    print(f"Built {output.name}", flush=True)
    return output


def browser_files():
    files = {name: (ROOT / name).read_bytes() for name in FILES}
    files["public/bundle.js"] = subprocess.check_output([
        "node_modules/.bin/esbuild", "app.js", "--bundle", "--minify",
    ], cwd=ROOT)
    return files


def portable(files, stage):
    # Only plain JS and runner sources. Node comes from the local installation.
    output = stage / "CSE-220-Practice-Portable.zip"
    prefix = "CSE 220 Practice/"
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
        for name, data in files.items():
            if name != "package.json":
                archive.writestr(prefix + name, data)
        archive.write(ROOT / "MAC.txt", prefix + "MAC.txt")
        archive.writestr(prefix + "package.json", json.dumps({
            "private": True, "type": "module", "scripts": {"dev": "node launcher.js --dev"}
        }))
    return output


def main():
    DIST.mkdir(exist_ok=True)
    files = browser_files()
    if sys.argv[1:] == ["--portable"]:
        print(portable(files, DIST))
        return
    CACHE.mkdir(parents=True, exist_ok=True)
    manifest = download("SHASUMS256.txt", MANIFEST_SHA256)
    checksums = {name: digest for digest, name in
                 (line.split() for line in manifest.read_text().splitlines())}
    with TemporaryDirectory(dir=DIST) as tmp:
        stage = Path(tmp)
        with ThreadPoolExecutor(max_workers=4) as pool:
            builds = [pool.submit(package, target, checksums, files, stage)
                      for target in TARGETS]
            archives = [build.result() for build in builds]
        archives.append(portable(files, stage))
        sums = stage / "SHA256SUMS"
        sums.write_text("".join(f"{sha256(p)}  {p.name}\n" for p in archives))
        for path in [*archives, sums]:
            path.replace(DIST / path.name)


if __name__ == "__main__":
    main()
