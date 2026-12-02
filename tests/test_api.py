"""End-to-end tests for BellyConnect matching engine, SQLite persistence & CJB->DEL scenario."""

import os
import tempfile
import unittest

from backend.db import (
    SHIPMENT_STATUSES,
    advance_shipment_status,
    create_consolidation_batch,
    create_manifest_for_batch,
    create_shipment,
    dispatch_batch,
    get_full_state,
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


class BellyConnectTestSuite(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
        self.tmp.close()
        self.db_path = self.tmp.name
        init_db(self.db_path, force_reseed=True)

    def tearDown(self) -> None:
        if os.path.exists(self.db_path):
            os.unlink(self.db_path)

    def test_seed_state_completeness(self) -> None:
        state = get_full_state(self.db_path)
        self.assertEqual(len(state["hubs"]), 12)
        self.assertGreaterEqual(len(state["flights"]), 15)
        self.assertGreaterEqual(len(state["shipments"]), 15)
        self.assertEqual(len(state["statuses"]), 11)
        self.assertEqual(state["settings"]["revenue_per_kg"], 45.0)
        self.assertEqual(state["settings"]["airline_cost_per_kg"], 30.0)

    def test_volumetric_and_quote_math(self) -> None:
        vol_w = compute_volumetric_weight(55, 45, 35, packages=4, divisor=5000)
        self.assertAlmostEqual(vol_w, 69.3, places=1)
        chg = compute_chargeable_weight(100, vol_w)
        self.assertEqual(chg, 100.0)
        vol_cbm = compute_volume_cbm(55, 45, 35, packages=4)
        self.assertAlmostEqual(vol_cbm, 0.347, places=2)
        q = calculate_indicative_quote(100, 45.0, 3.0, "Standard")
        self.assertEqual(q["freight_cost"], 4500.0)

    def test_validation_guards(self) -> None:
        with self.assertRaises(ValueError):
            create_shipment(
                {
                    "origin_code": "CJB",
                    "destination_code": "DEL",
                    "pickup_address": "A",
                    "delivery_address": "B",
                    "cargo_category": "Auto parts",
                    "packages": 1,
                    "actual_weight_kg": 5,  # below 10 kg
                    "pickup_date": "2026-12-03",
                },
                self.db_path,
            )
        with self.assertRaises(ValueError):
            create_shipment(
                {
                    "origin_code": "CJB",
                    "destination_code": "CJB",  # same city
                    "pickup_address": "A",
                    "delivery_address": "B",
                    "cargo_category": "Auto parts",
                    "packages": 2,
                    "actual_weight_kg": 550,
                    "pickup_date": "2026-12-03",
                },
                self.db_path,
            )

    def test_coimbatore_to_delhi_100kg_end_to_end_scenario(self) -> None:
        # 1. SME books 100 kg Auto parts CJB -> DEL
        state_before = get_full_state(self.db_path)
        matches = match_flights_for_cargo(state_before["flights"], "CJB", "DEL", 100.0, 0.35, "Standard")
        self.assertGreaterEqual(len(matches), 1)
        best_flight = matches[0]
        self.assertTrue(best_flight["fits_capacity"])

        created = create_shipment(
            {
                "origin_code": "CJB",
                "destination_code": "DEL",
                "pickup_address": "Plot 42, SIDCO Industrial Estate, Coimbatore",
                "delivery_address": "Okhla Industrial Estate Phase III, New Delhi",
                "cargo_category": "Auto parts",
                "packages": 4,
                "actual_weight_kg": 100.0,
                "length_cm": 55,
                "width_cm": 45,
                "height_cm": 35,
                "declared_value_inr": 165000,
                "pickup_date": "2026-12-03",
                "delivery_preference": "Standard",
                "flight_id": best_flight["flight_id"],
                "flight_number": best_flight["flight_number"],
                "indicative_rate_per_kg": 45.0,
            },
            self.db_path,
        )
        sid = created["id"]
        self.assertEqual(created["total_cost_inr"], 4500.0)
        self.assertEqual(created["status"], "Pickup Scheduled")

        # 2. Hub operator receives and verifies cargo at Coimbatore Hub
        received = receive_shipment_at_hub(sid, verified_weight_kg=100.0, db_path=self.db_path)
        self.assertEqual(received["status"], "Received at Origin Hub")

        # 3. Aggregate with existing Delhi-bound cargo at CJB (320 kg + 100 kg = 420 kg)
        state_mid = get_full_state(self.db_path)
        cjb_del_pool = [
            s["id"]
            for s in state_mid["shipments"]
            if s["origin_code"] == "CJB"
            and s["destination_code"] == "DEL"
            and s["status"] == "Received at Origin Hub"
        ]
        self.assertIn(sid, cjb_del_pool)

        batch = create_consolidation_batch(
            "CJB",
            "DEL",
            cjb_del_pool,
            best_flight["flight_id"],
            db_path=self.db_path,
        )
        self.assertEqual(batch["total_weight_kg"], 420.0)
        self.assertEqual(batch["origin_code"], "CJB")
        self.assertEqual(batch["destination_code"], "DEL")

        # 4. Create manifest & dispatch batch
        manifest = create_manifest_for_batch(batch["id"], db_path=self.db_path)
        self.assertTrue(manifest["id"].startswith("MAN-CJB-DEL-"))

        dispatched = dispatch_batch(batch["id"], db_path=self.db_path)
        self.assertEqual(dispatched["status"], "Dispatched")

        # Flight available weight should decrease by 420 kg
        state_post_dispatch = get_full_state(self.db_path)
        flt_after = next(f for f in state_post_dispatch["flights"] if f["id"] == best_flight["flight_id"])
        self.assertAlmostEqual(
            flt_after["available_weight_kg"],
            best_flight["available_weight_kg"] - 420.0,
            places=1,
        )

        # 5. Progress shipment through remaining tracking milestones -> Delivered
        for expected_status in ["In Transit", "Arrived at Destination", "Out for Delivery", "Delivered"]:
            updated = advance_shipment_status(sid, db_path=self.db_path)
            self.assertEqual(updated["status"], expected_status)

        final_state = get_full_state(self.db_path)
        events = [e for e in final_state["tracking_events"] if e["shipment_id"] == sid]
        self.assertEqual([e["status"] for e in events], SHIPMENT_STATUSES)

    def test_admin_settings_update(self) -> None:
        updated = update_settings({"revenue_per_kg": 50, "airline_cost_per_kg": 32}, self.db_path)
        self.assertEqual(updated["revenue_per_kg"], 50.0)
        self.assertEqual(updated["airline_cost_per_kg"], 32.0)


if __name__ == "__main__":
    unittest.main()
