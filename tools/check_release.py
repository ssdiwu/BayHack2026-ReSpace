import argparse
import hashlib
import re
import shutil
import struct
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parents[1]
REQUIRED = {
    "AGENTS.md", "DOC.md", "SPEC.md", "DESIGN.md", "tools/check_release.py",
    "README.md", "LICENSE", "cover.png", "demo.html", "CONTRIBUTING.md",
    "启动易场.command", "workbench/index.html", "workbench/vendor/THREE-LICENSE.txt",
    "workbench/app.js", "workbench/scene.js", "workbench/geometry.js",
    "workbench/data.js", "workbench/atelier.js", "workbench/style.css",
    "workbench/vendor/three.core.min.js", "workbench/vendor/three.module.min.js",
    "workbench/vendor/addons/controls/OrbitControls.js",
    "workbench/vendor/addons/geometries/RoundedBoxGeometry.js",
    "workbench/vendor/addons/loaders/GLTFLoader.js",
    "workbench/vendor/addons/utils/BufferGeometryUtils.js",
    "web/index.html", "web/chair.jpg", "web/segment.js", "web/app.js", "web/style.css",
    "web/vendor/ort.wasm.min.js", "web/vendor/ort-wasm-simd-threaded.wasm",
    "web/vendor/ort-wasm-simd-threaded.mjs", "web/vendor/u2netp.onnx",
    "decision/package-lock.json", "decision/assistant/package-lock.json",
    "decision/assistant/启动本机助手.command", "decision/assistant/server.mjs",
    "decision/assistant/pi.mjs", "decision/assistant/study.mjs",
    "decision/decision.test.mjs", "decision/rotation.test.mjs", "decision/placement.test.mjs",
    "decision/planner.test.mjs", "decision/assistant-study.test.mjs",
}
PRIVATE = re.compile(
    r"(^|/)(\.env[^/]*|\.npmrc|\.netrc|\.ssh|\.ollama|\.openai|node_modules|"
    r"__pycache__|dist|id_rsa|id_ed25519|\.DS_Store)(/|$)|"
    r"\.(pem|key|p12|pfx|log|sqlite3?|zip|tar|gz|heic|glb|mov|mp4|wav|gguf)$", re.I
)


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def export_index(folder):
    entries = git("ls-files", "--stage", "-z").split(b"\0")
    for entry in filter(None, entries):
        properties, raw_name = entry.split(b"\t", 1)
        mode, object_id, stage = properties.split()
        name = raw_name.decode()
        require(stage == b"0" and mode in (b"100644", b"100755"), f"需复核文件类型或冲突 {name}")
        require(not PRIVATE.search(name), f"疑似私有文件或构建产物 {name}")
        data = git("cat-file", "blob", object_id)
        require(not re.search(rb"(?:/(?:Users|home)/|[A-Za-z]:[\\/]Users[\\/])[^/\\\s]+[/\\]", data),
                f"含本机用户目录 {name}")
        path = folder / name
        path.parent.mkdir(parents=True, exist_ok=True)
        require(not path.exists(), f"文件名冲突 {name}")
        path.write_bytes(data)
        path.chmod(int(mode, 8) & 0o777)


def check_files(folder, competition):
    for name in sorted(REQUIRED):
        path = folder / name
        require(path.is_file() and path.stat().st_size, f"缺少文件或文件为空 {name}")
    for document in folder.rglob("*.md"):
        for link in re.findall(r"\]\(([^)]+)\)", document.read_text(encoding="utf-8")):
            parsed = urlsplit(link)
            if parsed.scheme in ("http", "https") or link.startswith("#"):
                continue
            target = (document.parent / unquote(parsed.path)).resolve()
            require(target.is_relative_to(folder) and target.exists(), f"文档链接失效 {document.name} {link}")
    image = (folder / "cover.png").read_bytes()
    require(image.startswith(b"\x89PNG\r\n\x1a\n") and 24 <= len(image) <= 8_000_000, "封面格式或大小错误")
    width, height = struct.unpack(">II", image[16:24])
    require(width > height > 0, "封面须为横版")
    model = (folder / "web/vendor/u2netp.onnx").read_bytes()
    require(hashlib.sha256(model).hexdigest() == "309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8",
            "抠图模型与来源记录不一致")
    deck = folder / "deck.pdf"
    if competition or deck.exists():
        require(deck.is_file(), "比赛材料未齐，缺少根目录 deck.pdf")
        content = deck.read_bytes()
        require(content.startswith(b"%PDF-") and b"%%EOF" in content[-1024:], "请复核 deck.pdf 格式")
    else:
        print("本轮检查源码交付。比赛材料尚缺 deck.pdf。", flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--competition", action="store_true")
    args = parser.parse_args()
    for tool in ("git", "gitleaks", "node", "npm"):
        require(shutil.which(tool), f"请先安装 {tool}")
    require(git("rev-parse", "--is-shallow-repository").strip() == b"false", "历史不完整，请使用完整克隆")
    require(not git("ls-files", "--others", "--exclude-standard", "-z"), "有未跟踪文件，请先逐项核对")
    git("diff", "--exit-code", "--quiet")
    git("diff", "--cached", "--check")
    tree = git("write-tree").decode().strip()
    print(f"待查 Git 目录树 {tree}", flush=True)
    with tempfile.TemporaryDirectory(prefix="respace-") as temp:
        folder = Path(temp).resolve()
        export_index(folder)
        check_files(folder, args.competition)
        subprocess.run(["gitleaks", "git", "--redact=100", "--log-opts=HEAD", "."], cwd=ROOT, check=True)
        subprocess.run(["gitleaks", "dir", "--redact=100", "."], cwd=folder, check=True)
        decision = folder / "decision"
        install = ["npm", "ci", "--ignore-scripts", "--no-audit", "--no-fund"]
        subprocess.run(install, cwd=decision, check=True)
        subprocess.run(["npm", "test"], cwd=decision, check=True)
        subprocess.run(["npm", "run", "build"], cwd=decision, check=True)
        assistant = decision / "assistant"
        subprocess.run([*install, "--engine-strict"], cwd=assistant, check=True)
        subprocess.run(["node", "--check", "server.mjs"], cwd=assistant, check=True)
        subprocess.run(["node", "--input-type=module", "-e", "import './pi.mjs'"], cwd=assistant, check=True)
        require((folder / "demo.html").read_bytes() == (decision / "dist/易场-完整演示.html").read_bytes(),
                "根目录 demo.html 与重建结果不一致")
    require(tree == git("write-tree").decode().strip(), "检查期间暂存内容发生变化")
    print("源码检查通过。仍需人工复核媒体、公开范围和实际浏览器操作。")


if __name__ == "__main__":
    main()
