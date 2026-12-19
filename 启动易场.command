#!/usr/bin/env python3
import sys
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import urlopen


root = Path(__file__).resolve().parent
address = ("127.0.0.1", 8080)
url = "http://127.0.0.1:8080/workbench/"


class Workbench(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        resource = Path(super().translate_path(path)).resolve()
        if resource.is_relative_to(root / "workbench"):
            return str(resource)
        return str(root / "workbench" / "missing-resource")

    def list_directory(self, path):
        self.send_error(404)

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=root, **kwargs)


if not (root / "workbench/assets/chair-02-hybrid.glb").is_file():
    sys.exit("缺少本地椅子模型，请检查 workbench/assets/chair-02-hybrid.glb。")
try:
    server = ThreadingHTTPServer(address, Workbench)
except OSError:
    try:
        with urlopen(url, timeout=2) as response:
            if response.read(65536) != (root / "workbench/index.html").read_bytes():
                sys.exit("8080 端口正被其他应用使用。")
    except OSError:
        sys.exit("无法启动本地工作台，请检查 8080 端口。")
    webbrowser.open(url)
else:
    print(f"易场已启动 {url}　按 Control+C 结束。", flush=True)
    webbrowser.open(url)
    with server:
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
