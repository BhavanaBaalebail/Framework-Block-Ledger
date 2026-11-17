from __future__ import annotations

import unittest

import fbl_stress_source as ss


def _cpu_metrics(cpu, ram=20, procs=None, temp=50, gpu=None):
    return {
        "cpu": {"usage_percent": cpu, "temperature_celsius": temp},
        "memory": {"usage_percent": ram},
        "gpu": [{"gpu_utilization_percent": gpu}] if gpu is not None else [],
        "nic": [],
        "disk": {"performance": []},
        "top_processes": {"cpu": procs if procs is not None else []},
    }


class StressSourceTests(unittest.TestCase):
    def test_process_heavy_not_dominated_by_temp(self):
        metrics = _cpu_metrics(
            43,
            ram=22,
            temp=86,
            procs=[{"pid": 9, "process": "stress-ng-cpu", "cpu_percent": 100, "memory_percent": 1}],
        )
        samples = []
        for i in range(8):
            samples.append({
                "cpu_usage_percent": 40 + (i % 3),
                "payload": {
                    "cpu": {"usage_percent": 40 + (i % 3)},
                    "top_processes": {
                        "cpu": [{"pid": 9, "process": "stress-ng-cpu", "cpu_percent": 95 + (i % 2)}]
                    },
                },
            })
        out = ss.analyze(metrics, samples, {"id": "threshold-cpu-usage", "component": "CPU"})
        self.assertLess(out["infrastructure_score"], 100)
        self.assertGreaterEqual(out["process_score"], 90)
        self.assertEqual(out["dominant_process"], "stress-ng-cpu")
        self.assertEqual(out["stress_source"], "PROCESS_ORIGINATED")
        self.assertNotIn("strong", out["explanation"].lower())
        if out.get("correlation") is not None:
            self.assertEqual(ss.correlation_strength(out["correlation"]), "weak")
            self.assertEqual(out["correlation_strength"], "weak")
            self.assertIn("weak", out["explanation"].lower())

    def test_correlation_0157_is_weak(self):
        self.assertEqual(ss.correlation_strength(0.157), "weak")
        self.assertEqual(ss.correlation_strength(0.5), "moderate")
        self.assertEqual(ss.correlation_strength(0.71), "strong")
        self.assertNotEqual(ss.correlation_strength(0.157), "strong")

    def test_thermal_alone_does_not_make_infra_100(self):
        metrics = _cpu_metrics(10, ram=10, temp=90, procs=[])
        parts = ss.infrastructure_components(metrics)
        self.assertLess(parts["infrastructure_score"], 70)
        self.assertNotEqual(parts["infrastructure_score"], 100)

    def test_infrastructure_heavy(self):
        metrics = _cpu_metrics(
            95,
            ram=90,
            gpu=90,
            temp=60,
            procs=[{"pid": 1, "process": "kthreadd", "cpu_percent": 1.2, "memory_percent": 0.1}],
        )
        out = ss.analyze(metrics, [], {"id": "threshold-cpu-usage", "component": "CPU"})
        self.assertEqual(out["stress_source"], "INFRASTRUCTURE_ORIGINATED")
        self.assertGreaterEqual(out["infrastructure_score"], 70)
        self.assertNotIn("dominant_process", out)

    def test_mixed_stress(self):
        metrics = {
            "cpu": {"usage_percent": 92, "temperature_celsius": 60},
            "memory": {"usage_percent": 88},
            "gpu": [{"gpu_utilization_percent": 91}],
            "nic": [],
            "disk": {"performance": [{"busy_percent": 12}]},
            "top_processes": {
                "cpu": [{"pid": 9, "process": "chrome", "cpu_percent": 85, "memory_percent": 20}],
            },
        }
        out = ss.analyze(metrics, [], {"id": "threshold-cpu-usage", "component": "CPU"})
        self.assertEqual(out["stress_source"], "MIXED")

    def test_insufficient_data(self):
        out = ss.analyze({"cpu": {"usage_percent": 10}}, [], {"id": "threshold-cpu-usage"})
        self.assertEqual(out["stress_source"], "INSUFFICIENT_EVIDENCE")

    def test_missing_process_telemetry(self):
        metrics = {"cpu": {"usage_percent": 95}, "memory": {"usage_percent": 20}}
        out = ss.analyze(metrics, [], {"id": "threshold-cpu-usage"})
        self.assertEqual(out["stress_source"], "INSUFFICIENT_EVIDENCE")
        self.assertTrue(any("missing" in e.lower() for e in out["evidence"]))

    def test_no_dominant_process(self):
        procs = [{"pid": i, "process": f"p{i}", "cpu_percent": 8, "memory_percent": 1} for i in range(8)]
        metrics = _cpu_metrics(94, ram=30, procs=procs)
        out = ss.analyze(metrics, [], {"id": "threshold-cpu-usage"})
        self.assertEqual(out["stress_source"], "INFRASTRUCTURE_ORIGINATED")
        self.assertNotIn("dominant_process", out)

    def test_process_originated_with_strong_correlation(self):
        metrics = _cpu_metrics(93, ram=40, procs=[
            {"pid": 42, "process": "java", "cpu_percent": 87, "memory_percent": 12},
        ])
        samples = []
        for i in range(8):
            cpu = 40 + i * 7
            proc = 35 + i * 7
            samples.append({
                "cpu_usage_percent": cpu,
                "payload": {
                    "cpu": {"usage_percent": cpu},
                    "top_processes": {"cpu": [{"pid": 42, "process": "java", "cpu_percent": proc}]},
                },
            })
        out = ss.analyze(metrics, samples, {"id": "threshold-cpu-usage"})
        self.assertEqual(out["stress_source"], "PROCESS_ORIGINATED")
        self.assertEqual(out["dominant_process"], "java")
        self.assertGreater(out["correlation"], 0.7)
        self.assertEqual(out["correlation_strength"], "strong")
        self.assertIn("strong", out["explanation"].lower())
        self.assertIn("does not establish causation", out["explanation"].lower())

    def test_gpu_dominant_is_highest_compute_not_list_order(self):
        """Xorg first in list must not win over glmark2 with higher SM%."""
        metrics = {
            "cpu": {"usage_percent": 20},
            "memory": {"usage_percent": 30},
            "gpu": [{"gpu_utilization_percent": 100, "temperature_celsius": 70}],
            "nic": [],
            "disk": {"performance": []},
            "top_processes": {
                "gpu": [
                    {
                        "pid": 2338,
                        "process": "Xorg",
                        "gpu_compute_percent": 28,
                        "gpu_memory_percent": 5,
                        "cpu_percent": 49,
                    },
                    {
                        "pid": 9001,
                        "process": "glmark2",
                        "gpu_compute_percent": 68,
                        "gpu_memory_percent": 12,
                        "cpu_percent": 8,
                    },
                ]
            },
        }
        dom = ss.dominant_process(metrics, "gpu")
        self.assertIsNotNone(dom)
        self.assertEqual(dom["name"], "glmark2")
        self.assertEqual(dom["gpu"], 68)
        out = ss.analyze(metrics, [], {"id": "threshold-gpu-utilization", "component": "GPU"})
        self.assertEqual(out["dominant_process"], "glmark2")
        self.assertTrue(any("glmark2" in e and "68" in e for e in out["evidence"]))
        self.assertFalse(any("Xorg is the dominant" in e for e in out["evidence"]))

    def test_gpu_insufficient_without_compute_percent(self):
        metrics = {
            "cpu": {"usage_percent": 10},
            "memory": {"usage_percent": 20},
            "gpu": [{"gpu_utilization_percent": 90}],
            "top_processes": {
                "gpu": [
                    {"pid": 1, "process": "Xorg", "gpu_memory_mb": 200, "cpu_percent": 40},
                    {"pid": 2, "process": "other", "gpu_memory_mb": 50},
                ]
            },
        }
        self.assertIsNone(ss.dominant_process(metrics, "gpu"))
        out = ss.analyze(metrics, [], {"id": "threshold-gpu-utilization", "component": "GPU"})
        self.assertTrue(
            any("insufficient to identify a dominant process" in e.lower() for e in out["evidence"])
        )

    def test_gpu_100_glmark2_66_strong_correlation_is_process(self):
        """GPU 100% with glmark2 66% and strong corr must not be INFRASTRUCTURE."""
        metrics = {
            "cpu": {"usage_percent": 25},
            "memory": {"usage_percent": 30},
            "gpu": [{"gpu_utilization_percent": 100, "temperature_celsius": 68}],
            "nic": [],
            "disk": {"performance": []},
            "top_processes": {
                "gpu": [
                    {
                        "pid": 2338,
                        "process": "Xorg",
                        "gpu_compute_percent": 28,
                        "cpu_percent": 10,
                    },
                    {
                        "pid": 9001,
                        "process": "glmark2",
                        "gpu_compute_percent": 66,
                        "cpu_percent": 8,
                    },
                ]
            },
        }
        samples = []
        for i in range(8):
            gpu = 70 + i * 4
            proc = 45 + i * 3
            samples.append({
                "gpu_utilization_percent": gpu,
                "payload": {
                    "gpu": [{"gpu_utilization_percent": gpu}],
                    "top_processes": {
                        "gpu": [
                            {"pid": 9001, "process": "glmark2", "gpu_compute_percent": proc},
                            {"pid": 2338, "process": "Xorg", "gpu_compute_percent": 20},
                        ]
                    },
                },
            })
        out = ss.analyze(metrics, samples, {"id": "threshold-gpu-utilization", "component": "GPU"})
        self.assertEqual(out["dominant_process"], "glmark2")
        self.assertEqual(out["process_contribution"], 66.0)
        self.assertGreater(out["correlation"], 0.7)
        self.assertEqual(out["correlation_strength"], "strong")
        self.assertEqual(out["stress_source"], "PROCESS_ORIGINATED")
        self.assertNotEqual(out["stress_source"], "INFRASTRUCTURE_ORIGINATED")
        # Independent scores — must not require process_score > infrastructure_score.
        self.assertLess(out["process_score"], 70)
        self.assertIn("process contribution", out["explanation"].lower())
        self.assertIn("strong", out["explanation"].lower())
        self.assertIn("does not establish causation", out["explanation"].lower())
        # Scores need not sum to 100.
        self.assertNotEqual(
            round((out["infrastructure_score"] or 0) + (out["process_score"] or 0)), 100
        )

    def test_gpu_100_no_significant_process_is_infrastructure(self):
        metrics = {
            "cpu": {"usage_percent": 20},
            "memory": {"usage_percent": 25},
            "gpu": [{"gpu_utilization_percent": 100}],
            "top_processes": {
                "gpu": [
                    {"pid": i, "process": f"p{i}", "gpu_compute_percent": 8}
                    for i in range(6)
                ]
            },
        }
        out = ss.analyze(metrics, [], {"id": "threshold-gpu-utilization", "component": "GPU"})
        self.assertEqual(out["stress_source"], "INFRASTRUCTURE_ORIGINATED")
        self.assertNotIn("dominant_process", out)
        self.assertIn("infrastructure-level stress", out["explanation"].lower())

    def test_high_cpu_one_dominant_process(self):
        metrics = _cpu_metrics(
            96,
            ram=35,
            procs=[{"pid": 7, "process": "stress-ng-cpu", "cpu_percent": 92, "memory_percent": 2}],
        )
        out = ss.analyze(metrics, [], {"id": "threshold-cpu-usage", "component": "CPU"})
        self.assertEqual(out["stress_source"], "PROCESS_ORIGINATED")
        self.assertEqual(out["dominant_process"], "stress-ng-cpu")
        self.assertGreaterEqual(out["process_contribution"], 90)

    def test_multiple_infrastructure_resources_stressed(self):
        metrics = _cpu_metrics(
            95,
            ram=92,
            gpu=91,
            temp=60,
            procs=[{"pid": 1, "process": "idle", "cpu_percent": 2, "memory_percent": 0.2}],
        )
        out = ss.analyze(metrics, [], {"id": "threshold-cpu-usage"})
        self.assertEqual(out["stress_source"], "INFRASTRUCTURE_ORIGINATED")
        self.assertTrue(any("multiple infrastructure" in e.lower() for e in out["evidence"]))

    def test_mixed_infra_plus_process_with_weak_correlation(self):
        """Meaningful but not-strong contribution + weak corr → MIXED when pressure is high."""
        metrics = _cpu_metrics(
            92,
            ram=40,
            procs=[{"pid": 11, "process": "worker", "cpu_percent": 38, "memory_percent": 5}],
        )
        # Precomputed series with |r| < 0.30 (weak) while live contribution stays ~41%.
        pairs = [
            (76, 33),
            (94, 36),
            (93, 30),
            (71, 33),
            (71, 37),
            (84, 37),
            (93, 33),
            (80, 33),
        ]
        samples = []
        for cpu, proc in pairs:
            samples.append({
                "cpu_usage_percent": cpu,
                "payload": {
                    "cpu": {"usage_percent": cpu},
                    "top_processes": {
                        "cpu": [{"pid": 11, "process": "worker", "cpu_percent": proc}]
                    },
                },
            })
        out = ss.analyze(metrics, samples, {"id": "threshold-cpu-usage"})
        self.assertGreaterEqual(out["process_contribution"], 35)
        self.assertLess(out["process_contribution"], 50)
        self.assertIsNotNone(out.get("correlation"))
        self.assertEqual(out["correlation_strength"], "weak")
        self.assertNotEqual(out["correlation_strength"], "strong")
        self.assertEqual(out["stress_source"], "MIXED")
        self.assertIn("mixed stress", out["explanation"].lower())

    def test_scores_are_independent_severities(self):
        metrics = {
            "cpu": {"usage_percent": 30},
            "memory": {"usage_percent": 25},
            "gpu": [{"gpu_utilization_percent": 100}],
            "top_processes": {
                "gpu": [{"pid": 1, "process": "glmark2", "gpu_compute_percent": 66}]
            },
        }
        out = ss.analyze(metrics, [], {"id": "threshold-gpu-utilization", "component": "GPU"})
        self.assertIn("process_contribution", out)
        self.assertAlmostEqual(out["process_contribution"], 66.0)
        self.assertIn("independent", out["disclaimer"].lower())
        self.assertIn("need not sum to 100", out["disclaimer"].lower())


if __name__ == "__main__":
    unittest.main()
