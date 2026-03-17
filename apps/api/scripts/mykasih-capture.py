"""
mitmproxy add-on script — captures MyKasih mobile-app API traffic.

SETUP
─────
1.  Start the proxy:
        mitmdump -s scripts/mykasih-capture.py -p 8080

2.  On your phone (same Wi-Fi) / Android emulator:
      • Settings → Wi-Fi → Proxy → Manual
        Host: <your-PC-IP>  Port: 8080
      • Visit  http://mitm.it  and install the mitmproxy CA cert
        (Android: Settings → Security → Install cert from storage)

3.  Open the MyKasih app, browse "Senarai Barangan"
    (or scan a barcode / check balance — any action that fetches data).

4.  All requests/responses hitting *.mykasih.* domains are logged to:
        scripts/mykasih-captured-apis.json   (append-mode)

5.  Press Ctrl+C to stop mitmdump when done.

OUTPUT
──────
Each entry in the JSON array contains:
  { method, url, request_headers, request_body,
    status_code, response_headers, response_body, timestamp }

Once you have the output, run:
    node scripts/mykasih-analyze.js
to inspect the captured endpoints and plan the integration.
"""

import json
import os
import time
from mitmproxy import http

CAPTURE_FILE = os.path.join(os.path.dirname(__file__), "mykasih-captured-apis.json")
DOMAINS = ("mykasih.net", "mykasih.com", "mykasih.com.my", "dialogasia.com")

# Load existing captures or start fresh
if os.path.exists(CAPTURE_FILE):
    with open(CAPTURE_FILE, "r", encoding="utf-8") as f:
        try:
            captures = json.load(f)
        except json.JSONDecodeError:
            captures = []
else:
    captures = []


def _safe_body(raw: bytes | None) -> str | None:
    """Decode body to string; return None for empty/binary payloads."""
    if not raw:
        return None
    try:
        text = raw.decode("utf-8")
        # Try to parse as JSON to pretty-print
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            return text
    except UnicodeDecodeError:
        return f"<binary {len(raw)} bytes>"


def _matches_mykasih(host: str) -> bool:
    return any(domain in host for domain in DOMAINS)


def response(flow: http.HTTPFlow) -> None:
    host = flow.request.pretty_host
    if not _matches_mykasih(host):
        return

    entry = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "method": flow.request.method,
        "url": flow.request.pretty_url,
        "request_headers": dict(flow.request.headers),
        "request_body": _safe_body(flow.request.get_content()),
        "status_code": flow.response.status_code,
        "response_headers": dict(flow.response.headers),
        "response_body": _safe_body(flow.response.get_content()),
    }

    captures.append(entry)

    # Flush to disk after every capture
    with open(CAPTURE_FILE, "w", encoding="utf-8") as f:
        json.dump(captures, f, indent=2, ensure_ascii=False, default=str)

    print(
        f"[MyKasih] {entry['method']} {entry['url']}  →  {entry['status_code']}  "
        f"({len(captures)} total captured)"
    )
