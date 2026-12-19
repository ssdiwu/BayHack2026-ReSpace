#!/usr/bin/env python3
import argparse
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


root = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description="启动易场发布会试排")
parser.add_argument("--port", type=int, default=8080)
parser.add_argument("--no-browser", action="store_true")
args = parser.parse_args()
if not 1 <= args.port <= 65535:
    parser.error("端口需为 1 到 65535 的整数")
address = ("127.0.0.1", args.port)
url = f"http://127.0.0.1:{args.port}/workbench/"
if (root / "workbench/assets/chair-02-hybrid.glb").is_file():
    url += "?chair=local"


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


try:
    server = ThreadingHTTPServer(address, Workbench)
except OSError as error:
    parser.error(f"无法启动本地工作台，{error}。端口被占用时可用 --port 指定其他端口。")
else:
    with server:
        print(f"易场已启动 {url}　按 Control+C 结束。", flush=True)
        if not args.no_browser:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
