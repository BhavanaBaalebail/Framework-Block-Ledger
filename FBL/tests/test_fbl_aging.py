"""Unit tests for Device Aging — real elapsed-time exposure, no fabricated metrics."""

from __future__ import annotations

import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

# Isolate DB before importing modules that bind TELEMETRY_DB_PATH.
_TMP = tempfile.NamedTemporaryFile(suffix="_aging_test.db", delete=False)
_TMP.close()
os.environ["TELEMETRY_DB_PATH"] = _TMP.name
os.environ["AGING_ENABLED"] = "1"
os.environ["AGING_MIN_OBSERVATION_SECONDS"] = "60"

import telemetry_db  # noqa: E402
import fbl_aging as aging  # noqa: E402


def _metrics(
    *,
    cpu=20,
    ram=30,
    gpu=10,
    disk_busy=5,
    nic=5,
    cpu_temp=50,
    gpu_temp=55,
    smart_poh=None,
):
    out = {
        "cpu": {"usage_percent": cpu, "temperature_celsius": cpu_temp},
        "memory": {"usage_percent": ram},
        "gpu": [{"gpu_utilization_percent": gpu, "temperature_celsius": gpu_temp}],
        "nic": [{"utilization_percent": nic}],
        "disk": {"performance": [{"busy_percent": disk_busy}], "smart": {}},
    }
    if smart_poh is not None:
        out["disk"]["smart"] = {"sda": {"power_on_hours": smart_poh, "health": "PASSED"}}
    return out


class DeviceAgingTests(unittest.TestCase):
    def setUp(self):
        telemetry_db.init_db()
        with telemetry_db._db_lock:
            conn = telemetry_db._connect()
            try:
                conn.execute("DELETE FROM aging_state")
                conn.execute("DELETE FROM aging_snapshots")
                conn.commit()
            finally:
                conn.close()
        # Re-bind module config used by tests
        aging.MIN_OBSERVATION_SECONDS = 60.0
        aging.MAX_INTERVAL_SECONDS = 120.0
        aging.AGING_ENABLED = True

    def tearDown(self):
        pass

    @classmethod
    def tearDownClass(cls):
        try:
            Path(_TMP.name).unlink(missing_ok=True)
        except Exception:
            pass

    def test_operating_hour_accumulation(self):
        t0 = 1_700_000_000.0
        aging.update_from_poll(_metrics(), t0)
        aging.update_from_poll(_metrics(), t0 + 30)
        summary = aging.get_aging_summary()
        # 30s = 30/3600 hours
        self.assertAlmostEqual(summary["device"]["operating_hours"], 30 / 3600.0, places=3)
        self.assertAlmostEqual(summary["components"]["cpu"]["operating_hours"], 30 / 3600.0, places=3)

    def test_workload_exposure_uses_elapsed_time(self):
        t0 = 1_700_000_100.0
        aging.update_from_poll(_metrics(cpu=20), t0)
        aging.update_from_poll(_metrics(cpu=90), t0 + 20)  # high CPU for 20s
        aging.update_from_poll(_metrics(cpu=10), t0 + 40)  # not high
        summary = aging.get_aging_summary()
        self.assertAlmostEqual(summary["components"]["cpu"]["workload_hours"], 20 / 3600.0, places=3)
        # Second interval not high → still 20s worth
        self.assertAlmostEqual(summary["device"]["workload_hours"], 20 / 3600.0, places=3)

    def test_thermal_exposure_only_above_threshold(self):
        t0 = 1_700_000_200.0
        aging.update_from_poll(_metrics(cpu_temp=50), t0)
        aging.update_from_poll(_metrics(cpu_temp=80), t0 + 15)  # above 75°C
        aging.update_from_poll(_metrics(cpu_temp=60), t0 + 30)
        summary = aging.get_aging_summary()
        self.assertTrue(summary["components"]["cpu"]["thermal_available"])
        self.assertAlmostEqual(summary["components"]["cpu"]["thermal_hours"], 15 / 3600.0, places=3)

    def test_score_calculation_and_clamping(self):
        self.assertEqual(aging.clamp01_100(-5), 0.0)
        self.assertEqual(aging.clamp01_100(150), 100.0)
        self.assertEqual(aging.clamp01_100(42.34), 42.3)

        score = aging.compute_aging_score(
            40000,
            10000,
            2000,
            thermal_available=True,
            workload_available=True,
        )
        self.assertEqual(score, 100.0)
        self.assertEqual(aging.status_from_score(score), "CRITICAL")
        self.assertEqual(aging.status_from_score(10), "LOW")
        self.assertEqual(aging.status_from_score(25), "MODERATE")
        self.assertEqual(aging.status_from_score(45), "ELEVATED")
        self.assertEqual(aging.status_from_score(65), "HIGH")

    def test_missing_thermal_renormalizes_weights(self):
        # Only operating + workload → weights 0.4+0.3 renormalized
        score = aging.compute_aging_score(
            20000.0,
            5000.0,
            None,
            thermal_available=False,
            workload_available=True,
            operating_available=True,
        )
        self.assertEqual(score, 50.0)

    def test_ram_thermal_marked_na(self):
        t0 = 1_700_000_300.0
        aging.update_from_poll(_metrics(), t0)
        aging.update_from_poll(_metrics(), t0 + 10)
        ram = aging.get_aging_summary()["components"]["ram"]
        self.assertFalse(ram["thermal_available"])
        self.assertEqual(ram["thermal_status"], "N/A")

    def test_insufficient_observation_history(self):
        t0 = 1_700_000_400.0
        aging.update_from_poll(_metrics(), t0)
        aging.update_from_poll(_metrics(), t0 + 10)  # only 10s << 60s min
        device = aging.get_aging_summary()["device"]
        self.assertFalse(device["sufficient_history"])
        self.assertEqual(device["data_status"], "Insufficient telemetry history")
        self.assertIsNone(device["aging_score"])
        self.assertIn("10", device["observation_period"])

    def test_sufficient_history_exposes_score(self):
        t0 = 1_700_000_500.0
        aging.update_from_poll(_metrics(), t0)
        # Jump observation by writing state then one more poll — simulate 70s
        aging.update_from_poll(_metrics(cpu=85, cpu_temp=80), t0 + 70)
        device = aging.get_aging_summary()["device"]
        self.assertTrue(device["sufficient_history"])
        self.assertIsNotNone(device["aging_score"])
        self.assertIsNotNone(device["status"])

    def test_smart_power_on_hours_for_disk(self):
        t0 = 1_700_000_600.0
        aging.update_from_poll(_metrics(smart_poh=1234), t0)
        aging.update_from_poll(_metrics(smart_poh=1234), t0 + 10)
        disk = aging.get_aging_summary()["components"]["disk"]
        self.assertEqual(disk["operating_source"], "smart_power_on")
        self.assertGreaterEqual(disk["operating_hours"], 1234)

    def test_persistence_across_restart(self):
        t0 = 1_700_000_700.0
        aging.update_from_poll(_metrics(cpu=90), t0)
        aging.update_from_poll(_metrics(cpu=90), t0 + 30)
        before = aging.get_aging_summary()["device"]["operating_hours"]

        # Simulate process restart: re-import state from DB only
        states = telemetry_db.get_aging_states()
        self.assertIn("device", states)
        self.assertAlmostEqual(states["device"]["operating_hours"], before, places=3)

        # New poll continues accumulation (does not reset)
        aging.update_from_poll(_metrics(cpu=10), t0 + 60)
        after = aging.get_aging_summary()["device"]["operating_hours"]
        self.assertGreater(after, before)

    def test_large_gap_does_not_count_downtime(self):
        t0 = 1_700_000_800.0
        aging.update_from_poll(_metrics(), t0)
        # Gap > MAX_INTERVAL_SECONDS → resume without counting downtime
        aging.update_from_poll(_metrics(), t0 + 500)
        device = aging.get_aging_summary()["device"]
        self.assertEqual(device["operating_hours"], 0.0)
        self.assertEqual(device["observation_hours"], 0.0)

    def test_aging_does_not_require_fake_metrics(self):
        """Unavailable GPU must not invent thermal/workload."""
        t0 = 1_700_000_900.0
        metrics = {
            "cpu": {"usage_percent": 15, "temperature_celsius": 40},
            "memory": {"usage_percent": 20},
            "gpu": [],
            "nic": [],
            "disk": {"performance": []},
        }
        aging.update_from_poll(metrics, t0)
        aging.update_from_poll(metrics, t0 + 10)
        gpu = aging.get_aging_summary()["components"]["gpu"]
        self.assertFalse(gpu["workload_available"])
        self.assertFalse(gpu["thermal_available"])
        self.assertEqual(gpu["thermal_status"], "N/A")


if __name__ == "__main__":
    unittest.main()
