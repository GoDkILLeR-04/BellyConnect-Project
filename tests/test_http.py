"""HTTP integration test for BellyConnect REST API & static frontend serving."""

import json
import os
import subprocess
import sys
import tempfile
import threading
import unittest
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import server
from backend.db import init_db


class BellyConnectHttpTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
        self.tmp.close()
        self.orig_db = server.DB_PATH
        server.DB_PATH = self.tmp.name
        init_db(server.DB_PATH, force_reseed=True)

        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.BellyConnectHandler)
        self.port = self.httpd.server_address[1]
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self) -> None:
        self.httpd.shutdown()
        self.httpd.server_close()
        server.DB_PATH = self.orig_db
        if os.path.exists(self.tmp.name):
            os.unlink(self.tmp.name)

    def _get(self, path: str) -> tuple[int, str, bytes]:
        with urllib.request.urlopen(f"http://127.0.0.1:{self.port}{path}") as resp:
            return resp.status, resp.headers.get("Content-Type", ""), resp.read()

    def _post(self, path: str, payload: dict) -> tuple[int, dict]:
        req = urllib.request.Request(
            f"http://127.0.0.1:{self.port}{path}",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))

    def test_vercel_entrypoint_and_health(self) -> None:
        self.assertTrue(hasattr(server, "handler"))
        self.assertTrue(issubclass(server.handler, BaseHTTPRequestHandler))

        code, ctype, health_raw = self._get("/api/health")
        self.assertEqual(code, 200)
        self.assertIn("application/json", ctype)
        health = json.loads(health_raw.decode("utf-8"))
        self.assertTrue(health["ok"])

        env = dict(os.environ, VERCEL="1")
        out = subprocess.check_output(
            [sys.executable, "-c", "import server, backend.db; print(backend.db.DB_PATH); print(hasattr(server, 'handler'))"],
            env=env,
            text=True,
        ).strip().splitlines()
        self.assertEqual(out[0], "/tmp/bellyconnect.db")
        self.assertEqual(out[1], "True")

    def test_frontend_assets_and_api_flow(self) -> None:
        code, ctype, html = self._get("/")
        self.assertEqual(code, 200)
        self.assertIn("text/html", ctype)
        self.assertIn(b"BellyConnect", html)

        code, ctype, css = self._get("/css/design-system.css")
        self.assertEqual(code, 200)
        self.assertIn("text/css", ctype)
        self.assertIn(b"--navy-900", css)

        code, ctype, js = self._get("/js/app.js")
        self.assertEqual(code, 200)
        self.assertIn("javascript", ctype)

        code, _, state_raw = self._get("/api/state")
        self.assertEqual(code, 200)
        state = json.loads(state_raw.decode("utf-8"))
        self.assertEqual(len(state["hubs"]), 12)

        q_code, q_res = self._post("/api/quote", {
            "origin_code": "CJB",
            "destination_code": "DEL",
            "actual_weight_kg": 100,
            "packages": 4,
            "length_cm": 55,
            "width_cm": 45,
            "height_cm": 35,
            "delivery_preference": "Standard",
        })
        self.assertEqual(q_code, 200)
        self.assertEqual(q_res["quote"]["freight_cost"], 4500.0)
        self.assertGreaterEqual(len(q_res["routes"]), 1)

        c_code, c_res = self._post("/api/shipments", {
            "origin_code": "CJB",
            "destination_code": "DEL",
            "pickup_address": "SIDCO Industrial Estate, Coimbatore",
            "delivery_address": "Okhla Phase III, New Delhi",
            "cargo_category": "Auto parts",
            "packages": 4,
            "actual_weight_kg": 100,
            "length_cm": 55,
            "width_cm": 45,
            "height_cm": 35,
            "declared_value_inr": 165000,
            "pickup_date": "2026-12-03",
            "delivery_preference": "Standard",
            "flight_id": q_res["routes"][0]["flight_id"],
            "flight_number": q_res["routes"][0]["flight_number"],
        })
        self.assertEqual(c_code, 201)
        sid = c_res["shipment"]["id"]
        self.assertTrue(sid.startswith("BC-2026-"))

        r_code, r_res = self._post(f"/api/shipments/{sid}/receive", {"verified_weight_kg": 100})
        self.assertEqual(r_code, 200)
        self.assertEqual(r_res["shipment"]["status"], "Received at Origin Hub")


if __name__ == "__main__":
    unittest.main()
