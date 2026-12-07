#!/usr/bin/env python3
"""
MSF Projektboard – Demo-Server (Prototyp V1.0)

Startet einen kleinen Webserver im Prototyp-Ordner und hält die Daten zentral
im Arbeitsspeicher. So sehen Laptop, Handy und Tablet im selben Netzwerk live
dieselben Daten (FA_05 «einmal erfassen», FA_07 «mobil»).

Start:
    Windows:       py server.py          (oder server-starten.bat doppelklicken)
    Linux / macOS: python3 server.py
    Anderer Port:  py server.py 8081

Nur Python-Standardbibliothek, keine Installation nötig.
Nur für die Demo gedacht: kein Login-Schutz, keine Verschlüsselung (NFA_04 folgt in V2).
"""

import json
import os
import socket
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
ROOT = os.path.dirname(os.path.abspath(__file__))
MAX_BODY = 2 * 1024 * 1024  # 2 MB reichen für die Testdaten locker

_lock = threading.Lock()
_data = {"rev": 0, "state": None}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        # Nie zwischenspeichern, damit alle Geräte immer den aktuellen Stand laden
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        # Nur Schreibzugriffe anzeigen, sonst füllt das Polling die Konsole
        if self.command == "POST":
            sys.stdout.write("%s  %s\n" % (self.address_string(), fmt % args))

    def _send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        url = urlparse(self.path)
        if url.path != "/api/state":
            return super().do_GET()
        since = parse_qs(url.query).get("since", [None])[0]
        with _lock:
            # Nichts Neues? Dann nur die Revisionsnummer zurückgeben (spart Daten)
            if since is not None and since == str(_data["rev"]) and _data["state"] is not None:
                return self._send_json(200, {"rev": _data["rev"], "unchanged": True})
            return self._send_json(200, _data)

    def do_POST(self):
        if urlparse(self.path).path != "/api/state":
            return self.send_error(404)
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0 or length > MAX_BODY:
            return self._send_json(400, {"error": "Ungültige Grösse"})
        try:
            payload = json.loads(self.rfile.read(length))
            state = payload["state"]
            if not isinstance(state, dict):
                raise TypeError
        except (ValueError, KeyError, TypeError):
            return self._send_json(400, {"error": "Ungültige Daten"})

        with _lock:
            # Konfliktschutz: nur speichern, wenn der Client vom aktuellen Stand ausging
            if not payload.get("force") and payload.get("baseRev") != _data["rev"]:
                return self._send_json(409, {"rev": _data["rev"]})
            new_rev = _data["rev"] + 1
            state["rev"] = new_rev
            _data["rev"] = new_rev
            _data["state"] = state
        return self._send_json(200, {"rev": new_rev})


def local_ip():
    """Ermittelt die IP-Adresse im lokalen Netz (für das Handy)."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))  # es wird nichts gesendet
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def main():
    try:
        server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    except OSError:
        print(f"Port {PORT} ist belegt. Starte mit einem anderen Port, z. B.: py server.py {PORT + 1}")
        sys.exit(1)

    ip = local_ip()
    line = "=" * 58
    print(line)
    print("  MSF Projektboard – Demo-Server läuft")
    print(line)
    print(f"  Laptop:  http://localhost:{PORT}")
    print(f"  Handy:   http://{ip}:{PORT}   (gleiches WLAN / Hotspot)")
    print(line)
    print("  Beenden mit Ctrl+C\n")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer gestoppt.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
