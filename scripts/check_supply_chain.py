"""Offline checks for this npm workspace. Run from the repository root."""
import argparse
import base64
import collections
import hashlib
import json
from pathlib import Path
import re
import subprocess

WORKSPACES = {"apps/backend", "apps/frontend"}
REVIEWED_SCRIPTS = {("fsevents", "2.3.3")}
REGISTRY = re.compile(r"https://registry\.npmjs\.org/(?:@[\w.-]+/)?[\w.-]+/-/[\w.+~-]+\.tgz")


def require(ok, message):
    if not ok:
        raise SystemExit("FAIL: " + message)


ESBUILD = "node_modules/esbuild"
ESBUILD_RECORD_SHA256 = "3d94d14f5af1c69d56afaf03ecd87e91e26c936df39a8e7f183d91182d861fc8"


def check_esbuild(packages):
    # The pre-Storybook tree has no esbuild entries. Once present, require the
    # whole reviewed family, including optional packages for other platforms.
    actual = {}
    storybook = False
    for path, entry in packages.items():
        names = {path.split("node_modules/")[-1], str(entry.get("name", ""))}
        if "storybook" in names:
            storybook = True
        if any(name == "esbuild" or name.startswith("@esbuild/") for name in names):
            actual[path] = entry
    if not actual and not storybook:
        return
    raw = Path(__file__).with_name("esbuild_lock.json").read_bytes()
    require(hashlib.sha256(raw).hexdigest() == ESBUILD_RECORD_SHA256, "review esbuild fixture")
    expected = json.loads(raw)
    require(len(expected) == 27 and ESBUILD in expected and
            json.dumps(actual, sort_keys=True) == json.dumps(expected, sort_keys=True),
            "review esbuild lock records")


def check(inventory=False):
    lock = json.loads(Path("package-lock.json").read_text())
    packages = lock["packages"]
    require(lock["lockfileVersion"] == 3, "review lockfile format")
    links = {}
    for folder in ["", *sorted(WORKSPACES)]:
        manifest = json.loads((Path(folder) / "package.json").read_text())
        require(manifest.get("private") is True and manifest.get("license") == "MIT",
                f"{folder or 'root'}: check publishing and license metadata")
        if folder:
            links["node_modules/" + manifest["name"]] = folder
        else:
            require(set(manifest["workspaces"]) == WORKSPACES, "review workspace layout")
        for field in ("name", "version", "dependencies", "devDependencies", "license"):
            require(packages[folder].get(field) == manifest.get(field), f"{folder or 'root'}: stale {field}")
    require(links.keys() <= packages.keys(), "missing workspace links")
    # The six children ship inside the pinned parent tarball. Fail closed on
    # any path or metadata drift, including a new URL, link or lifecycle flag.
    parent = "node_modules/@tailwindcss/oxide-wasm32-wasi"
    subtree = {k: v for k, v in packages.items() if k == parent or k.startswith(parent + "/")}
    if subtree:
        expected = json.loads(Path(__file__).with_name("oxide_bundle.json").read_text())
        require(len(expected) == 7 and parent in expected and
                json.dumps(subtree, sort_keys=True) == json.dumps(expected, sort_keys=True),
                "review oxide bundle metadata")
    check_esbuild(packages)
    licenses = collections.Counter()
    for path, entry in sorted(packages.items()):
        if path in WORKSPACES or not path:
            continue
        if path in links:
            require(entry.get("link") is True and entry["resolved"] == links[path], "invalid workspace link")
            continue
        name = path.split("node_modules/")[-1]
        version = entry["version"]
        if path in subtree and path != parent:
            require(entry.get("inBundle") is True and not any(
                key in entry for key in ("link", "resolved", "integrity", "hasInstallScript")
            ), f"{path}: invalid bundled source")
            licenses[entry["license"]] += 1
            if inventory:
                print(path, version, entry["license"], sep="\t")
            continue
        require("inBundle" not in entry, f"{path}: unexpected bundle marker")
        require(not entry.get("link") and REGISTRY.fullmatch(entry.get("resolved", "")),
                f"{path}: review dependency source")
        digest = entry.get("integrity", "")
        require(re.fullmatch(r"sha512-[A-Za-z0-9+/]{86}==", digest)
                and len(base64.b64decode(digest[7:], validate=True)) == 64,
                f"{path}: expected SHA-512 integrity metadata")
        require(not entry.get("hasInstallScript") or (name, version) in REVIEWED_SCRIPTS or
                path == ESBUILD,
                f"{path}: review lifecycle scripts before updating policy")
        license_id = entry.get("license")
        require(isinstance(license_id, str) and license_id.strip(), f"{path}: review missing license")
        licenses[license_id] += 1
        if inventory:
            print(path, version, license_id, sep="\t")
    require(licenses, "empty inventory")
    print("Registry entries by declared license:", dict(sorted(licenses.items())))
    tracked = subprocess.check_output(["git", "ls-files", "-z"]).decode().split("\0")
    for path in tracked:
        name = Path(path).name.lower()
        env = (name == ".env" or name.startswith(".env.")) and not name.endswith(".example")
        require(not (env or name in {".npmrc", "id_rsa", "id_ed25519", "storagestate.json", "storage-state.json"}
                     or name.endswith((".key", ".pem", ".p12", ".pfx", ".har", ".sarif"))
                     or set(path.lower().split("/")) & {".auth", "test-results", "playwright-report"}),
                "review sensitive tracked path " + repr(path))
    print("PASS: lock metadata and tracked path policy. Review package contents and history separately.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--inventory", action="store_true")
    check(parser.parse_args().inventory)
