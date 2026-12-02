"""BellyConnect HTTP & REST API Server (Zero external dependencies)."""

from __future__ import annotations

import json
import mimetypes
import os
import sys
import threading
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Dict
from urllib.parse import urlparse

from backend.db import (
    DB_PATH,
    add_simulated_flight,
    advance_shipment_status,
    create_consolidation_batch,
    create_manifest_for_batch,
    create_shipment,
    dispatch_batch,
    get_full_state,
    get_settings,
    init_db,
    receive_shipment_at_hub,
    update_settings,
)
from backend.matching import (
    calculate_indicative_quote,
    compute_chargeable_weight,
    compute_volume_cbm,
    compute_volumetric_weight,
    match_flights_for_cargo,
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.join(BASE_DIR, "frontend")

_DB_INIT_LOCK = threading.Lock()
_INITIALIZED_DBS: set[str] = set()


def ensure_db_initialized(db_path: str) -> None:
    """Lazily initialize SQLite database once per path (supports Vercel cold starts)."""
    if db_path in _INITIALIZED_DBS and os.path.exists(db_path):
        return
    with _DB_INIT_LOCK:
        if db_path not in _INITIALIZED_DBS or not os.path.exists(db_path):
            init_db(db_path)
            _INITIALIZED_DBS.add(db_path)


class handler(BaseHTTPRequestHandler):
    """Vercel & local HTTP request handler (exported as top-level `handler`)."""

    server_version = "BellyConnectMVP/1.0"

    def log_message(self, format: str, *args: Any) -> None:
        # Keep console logs clean and readable
        sys.stderr.write(f"[BellyConnect] {self.address_string()} - {format % args}\n")

    def _send_json(self, data: Any, status: int = HTTPStatus.OK) -> None:
        body = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self) -> Dict[str, Any]:
        length = int(self.headers.get("Content-Length") or "0")
        if length <= 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8")
        return json.loads(raw) if raw else {}

    def _serve_static(self, rel_path: str) -> None:
        if rel_path in ("", "/"):
            rel_path = "index.html"
        rel_path = rel_path.lstrip("/")
        safe_path = os.path.normpath(os.path.join(FRONTEND_DIR, rel_path))
        if not safe_path.startswith(FRONTEND_DIR) or not os.path.isfile(safe_path):
            # SPA fallback to index.html for non-file routes
            safe_path = os.path.join(FRONTEND_DIR, "index.html")
        if not os.path.isfile(safe_path):
            self.send_error(HTTPStatus.NOT_FOUND, "Frontend assets not found")
            return
        mime, _ = mimetypes.guess_type(safe_path)
        if safe_path.endswith(".js"):
            mime = "application/javascript; charset=utf-8"
        elif safe_path.endswith(".css"):
            mime = "text/css; charset=utf-8"
        elif safe_path.endswith(".html"):
            mime = "text/html; charset=utf-8"
        with open(safe_path, "rb") as fh:
            data = fh.read()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", mime or "application/octet-stream")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:
        ensure_db_initialized(DB_PATH)
        parsed = urlparse(self.path or "/")
        path = parsed.path or "/"

        if path == "/api/health":
            self._send_json({"ok": True, "service": "BellyConnect MVP", "simulated": True})
            return

        if path == "/api/state":
            self._send_json(get_full_state(DB_PATH))
            return

        if not path.startswith("/api/"):
            self._serve_static(path)
            return

        self._send_json({"error": "Endpoint not found"}, HTTPStatus.NOT_FOUND)

    def do_POST(self) -> None:
        ensure_db_initialized(DB_PATH)
        parsed = urlparse(self.path or "/")
        path = parsed.path or "/"

        try:
            body = self._read_json()

            if path == "/api/quote":
                state = get_full_state(DB_PATH)
                settings = state["settings"]
                actual_w = float(body.get("actual_weight_kg", 100))
                pkgs = int(body.get("packages", 1))
                l_cm = float(body.get("length_cm", 50))
                w_cm = float(body.get("width_cm", 40))
                h_cm = float(body.get("height_cm", 35))
                divisor = float(settings.get("volumetric_divisor", 5000))
                vol_w = compute_volumetric_weight(l_cm, w_cm, h_cm, pkgs, divisor)
                chg_w = compute_chargeable_weight(actual_w, vol_w)
                vol_cbm = compute_volume_cbm(l_cm, w_cm, h_cm, pkgs)
                quote = calculate_indicative_quote(
                    chg_w,
                    float(settings.get("revenue_per_kg", 45)),
                    float(settings.get("hub_handling_per_kg", 3)),
                    body.get("delivery_preference", "Standard"),
                )
                matches = match_flights_for_cargo(
                    state["flights"],
                    body.get("origin_code", "CJB"),
                    body.get("destination_code", "DEL"),
                    chg_w,
                    vol_cbm,
                    body.get("delivery_preference", "Standard"),
                    deadline_hours=24 if "express" in str(body.get("delivery_preference", "")).lower() else 36,
                    base_rate_per_kg=float(settings.get("revenue_per_kg", 45)),
                )
                self._send_json({
                    "volumetric_weight_kg": vol_w,
                    "chargeable_weight_kg": chg_w,
                    "volume_cbm": vol_cbm,
                    "quote": quote,
                    "routes": matches,
                })
                return

            if path == "/api/shipments":
                created = create_shipment(body, DB_PATH)
                self._send_json({"shipment": created, "state": get_full_state(DB_PATH)}, HTTPStatus.CREATED)
                return

            if path.startswith("/api/shipments/") and path.endswith("/receive"):
                sid = path.split("/")[3]
                updated = receive_shipment_at_hub(
                    sid,
                    body.get("verified_weight_kg"),
                    body.get("operator_name", "Karthik Venkatesh"),
                    body.get("notes"),
                    DB_PATH,
                )
                self._send_json({"shipment": updated, "state": get_full_state(DB_PATH)})
                return

            if path.startswith("/api/shipments/") and path.endswith("/advance"):
                sid = path.split("/")[3]
                updated = advance_shipment_status(
                    sid,
                    body.get("target_status"),
                    body.get("note"),
                    DB_PATH,
                )
                self._send_json({"shipment": updated, "state": get_full_state(DB_PATH)})
                return

            if path == "/api/batches":
                batch = create_consolidation_batch(
                    body["origin_code"],
                    body["destination_code"],
                    body["shipment_ids"],
                    body["flight_id"],
                    body.get("created_by", "Karthik Venkatesh"),
                    DB_PATH,
                )
                self._send_json({"batch": batch, "state": get_full_state(DB_PATH)}, HTTPStatus.CREATED)
                return

            if path.startswith("/api/batches/") and path.endswith("/manifest"):
                bid = path.split("/")[3]
                manifest = create_manifest_for_batch(bid, body.get("generated_by", "Karthik Venkatesh"), DB_PATH)
                self._send_json({"manifest": manifest, "state": get_full_state(DB_PATH)})
                return

            if path.startswith("/api/batches/") and path.endswith("/dispatch"):
                bid = path.split("/")[3]
                batch = dispatch_batch(bid, DB_PATH)
                self._send_json({"batch": batch, "state": get_full_state(DB_PATH)})
                return

            if path == "/api/matching/recommend":
                state = get_full_state(DB_PATH)
                settings = state["settings"]
                matches = match_flights_for_cargo(
                    state["flights"],
                    body.get("origin_code", "CJB"),
                    body.get("destination_code", "DEL"),
                    float(body.get("total_weight_kg", 100)),
                    float(body.get("total_volume_cbm", 0.4)),
                    body.get("delivery_preference", "Standard"),
                    int(body.get("deadline_hours", 36)),
                    float(settings.get("revenue_per_kg", 45)),
                )
                self._send_json({"routes": matches})
                return

            if path == "/api/flights":
                flight = add_simulated_flight(body, DB_PATH)
                self._send_json({"flight": flight, "state": get_full_state(DB_PATH)}, HTTPStatus.CREATED)
                return

            if path == "/api/settings":
                updated = update_settings(body, DB_PATH)
                self._send_json({"settings": updated, "state": get_full_state(DB_PATH)})
                return

            if path == "/api/reset":
                init_db(DB_PATH, force_reseed=True)
                self._send_json({"reset": True, "state": get_full_state(DB_PATH)})
                return

            self._send_json({"error": "Endpoint not found"}, HTTPStatus.NOT_FOUND)
        except ValueError as exc:
            self._send_json({"error": str(exc)}, HTTPStatus.BAD_REQUEST)
        except Exception as exc:
            self._send_json({"error": f"Server error: {exc}"}, HTTPStatus.INTERNAL_SERVER_ERROR)


BellyConnectHandler = handler


def run_server(port: int = 8080) -> None:
    ensure_db_initialized(DB_PATH)
    server = ThreadingHTTPServer(("127.0.0.1", port), handler)
    print(f"BellyConnect MVP running at http://127.0.0.1:{port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8080"))
    run_server(port)
