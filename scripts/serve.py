"""Local launcher for the already compiled static viewer."""

import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen


def main():
    site = Path(__file__).resolve().parents[1] / "apps/web/dist"
    host = "127.0.0.1"
    port = 4186
    url = f"http://{host}:{port}/"
    try:
        with urlopen(url + "current.json", timeout=1) as response:
            if response.read(1024) == (site / "current.json").read_bytes():
                webbrowser.open(url)
                return
    except (URLError, TimeoutError):
        pass
    handler = partial(SimpleHTTPRequestHandler, directory=str(site))
    try:
        server = ThreadingHTTPServer((host, port), handler)
    except OSError:
        server = ThreadingHTTPServer((host, 0), handler)
    with server:
        url = f"http://{host}:{server.server_port}/"
        print("CHRONOS", url, "  Close this window to stop the server.")
        webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
