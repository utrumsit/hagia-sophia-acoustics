#!/usr/bin/env python3
"""Static dev server that disables HTTP caching, so edited ES modules always reload.

Usage: python3 tools/dev_server.py [port]   (serves the project root on 127.0.0.1)
"""
import http.server
import os
import sys


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, max-age=0")
        super().end_headers()

    def log_message(self, fmt, *args):  # keep the terminal quiet
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8378
    os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), NoCacheHandler) as httpd:
        print(f"Serving on http://127.0.0.1:{port}/", flush=True)
        httpd.serve_forever()
