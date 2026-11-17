"""
Device Aging — demo-ready exposure scores for Predictive Health.

Uses ONLY real FBL telemetry (utilization, temperature, SMART power-on hours,
and actual elapsed poll intervals). Does not invent values or alter OLS
Predictive Maintenance predictions.

Toggle: AGING_ENABLED (env / aging.env). Default on.
Reference hours are DEMO/engineering limits, not manufacturer lifetimes.
"""

from __future__ import annotations

import logging
import os
from pathlib import Path
from typing import Any, Optional

logger = logging.getLogger("hardware-monitor.aging")

# ---------------------------------------------------------------------------
# Config (DEMO / engineering references — not lifetime guarantees)
# ---------------------------------------------------------------------------

_ENV_PATH = Path(__file__).resolve().parent / "aging.env"


def _load_aging_env() -> None:
    if not _ENV_PATH.is_file():
        return
    try:
        for line in _ENV_PATH.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, val = line.partition("=")
            key, val = key.strip(), val.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = val
    except Exception:
        logger.exception("Failed to read aging.env")


_load_aging_env()


def _env_bool(name: str, default: bool = True) -> bool:
    raw = os.environ.get(name)
    if raw is None:
        return default
    return str(raw).strip().lower() in ("1", "true", "yes", "on")


def _env_float(name: str, default: float) -> float:
    raw = os.environ.get(name)
    if raw is None or str(raw).strip() == "":
        return default
    try:
        return float(raw)
    except (TypeError, ValueError):
        return default


AGING_ENABLED = _env_bool("AGING_ENABLED", True)

# DEMO/engineering reference limits (hours) — not manufacturer guarantees.
OPERATING_REFERENCE_HOURS = _env_float("OPERATING_REFERENCE_HOURS", 40000.0)
WORKLOAD_REFERENCE_HOURS = _env_float("WORKLOAD_REFERENCE_HOURS", 10000.0)
THERMAL_REFERENCE_HOURS = _env_float("THERMAL_REFERENCE_HOURS", 2000.0)

# Minimum real observation time before scores are shown (seconds).
MIN_OBSERVATION_SECONDS = _env_float("AGING_MIN_OBSERVATION_SECONDS", 300.0)

# If poll gap exceeds this, treat as resume (do not count downtime as exposure).
MAX_INTERVAL_SECONDS = _env_float("AGING_MAX_INTERVAL_SECONDS", 120.0)

# Workload / thermal thresholds — aligned with FBL link-health warning levels.
# NIC uses production-oriented 70% (linkHealth demo values are 10/20 for testing).
CPU_UTIL_HIGH = _env_float("AGING_CPU_UTIL_HIGH", 80.0)
GPU_UTIL_HIGH = _env_float("AGING_GPU_UTIL_HIGH", 80.0)
RAM_UTIL_HIGH = _env_float("AGING_RAM_UTIL_HIGH", 80.0)
DISK_BUSY_HIGH = _env_float("AGING_DISK_BUSY_HIGH", 25.0)  # matches IO_BUSY warningMin
NIC_UTIL_HIGH = _env_float("AGING_NIC_UTIL_HIGH", 70.0)
CPU_TEMP_HIGH = _env_float("AGING_CPU_TEMP_HIGH", 75.0)
GPU_TEMP_HIGH = _env_float("AGING_GPU_TEMP_HIGH", 80.0)

WEIGHT_OPERATING = 0.40
WEIGHT_WORKLOAD = 0.30
WEIGHT_THERMAL = 0.30

COMPONENTS = ("device", "cpu", "gpu", "ram", "disk", "nic")


def clamp01_100(value: Optional[float]) -> Optional[float]:
    if value is None:
        return None
    return round(max(0.0, min(100.0, float(value))), 1)


def status_from_score(score: Optional[float]) -> Optional[str]:
    if score is None:
        return None
    if score < 20:
        return "LOW"
    if score < 40:
        return "MODERATE"
    if score < 60:
        return "ELEVATED"
    if score < 80:
        return "HIGH"
    return "CRITICAL"


def exposure_factor(hours: Optional[float], reference: float) -> Optional[float]:
    if hours is None or reference <= 0:
        return None
    return clamp01_100(100.0 * float(hours) / float(reference))


def compute_aging_score(
    operating_hours: Optional[float],
    workload_hours: Optional[float],
    thermal_hours: Optional[float],
    *,
    thermal_available: bool,
    workload_available: bool,
    operating_available: bool = True,
) -> Optional[float]:
    """
    Weighted score from normalized hour quantities using only available factors.
    Missing telemetry is NOT treated as zero stress.
    """
    parts: list[tuple[float, float]] = []
    if operating_available and operating_hours is not None:
        parts.append((WEIGHT_OPERATING, exposure_factor(operating_hours, OPERATING_REFERENCE_HOURS)))
    if workload_available and workload_hours is not None:
        parts.append((WEIGHT_WORKLOAD, exposure_factor(workload_hours, WORKLOAD_REFERENCE_HOURS)))
    if thermal_available and thermal_hours is not None:
        parts.append((WEIGHT_THERMAL, exposure_factor(thermal_hours, THERMAL_REFERENCE_HOURS)))
    if not parts:
        return None
    wsum = sum(w for w, _ in parts)
    if wsum <= 0:
        return None
    return clamp01_100(sum(w * v for w, v in parts) / wsum)


def _num(value: Any) -> Optional[float]:
    if value is None or value == "":
        return None
    try:
        n = float(value)
        if n != n:
            return None
        return n
    except (TypeError, ValueError):
        return None


def _as_list(value: Any) -> list:
    if value is None:
        return []
    return value if isinstance(value, list) else [value]


def extract_smart_power_on_hours(metrics: Optional[dict[str, Any]]) -> Optional[float]:
    """Max SMART power-on hours across disks when present."""
    smart = (metrics or {}).get("disk", {}).get("smart") or {}
    if not isinstance(smart, dict):
        return None
    vals = []
    for entry in smart.values():
        if not isinstance(entry, dict):
            continue
        poh = _num(entry.get("power_on_hours"))
        if poh is not None and poh >= 0:
            vals.append(poh)
    return max(vals) if vals else None


def extract_component_signals(metrics: Optional[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    """Live utilization / temperature signals from real metrics (None = unavailable)."""
    metrics = metrics or {}
    cpu = metrics.get("cpu") or {}
    mem = metrics.get("memory") or {}
    gpus = _as_list(metrics.get("gpu"))
    gpu0 = gpus[0] if gpus and isinstance(gpus[0], dict) else {}
    nics = _as_list(metrics.get("nic"))
    nic_utils = [_num(n.get("utilization_percent")) for n in nics if isinstance(n, dict)]
    nic_util = max([v for v in nic_utils if v is not None], default=None)
    perf = _as_list((metrics.get("disk") or {}).get("performance"))
    busy_vals = [_num(p.get("busy_percent")) for p in perf if isinstance(p, dict)]
    disk_busy = max([v for v in busy_vals if v is not None], default=None)
    if disk_busy is None:
        disk_busy = _num((metrics.get("disk") or {}).get("busy_percent"))

    return {
        "cpu": {
            "util": _num(cpu.get("usage_percent")),
            "temp": _num(cpu.get("temperature_celsius")),
            "util_high": CPU_UTIL_HIGH,
            "temp_high": CPU_TEMP_HIGH,
        },
        "gpu": {
            "util": _num(gpu0.get("gpu_utilization_percent")),
            "temp": _num(gpu0.get("temperature_celsius")),
            "util_high": GPU_UTIL_HIGH,
            "temp_high": GPU_TEMP_HIGH,
        },
        "ram": {
            "util": _num(mem.get("usage_percent")),
            "temp": None,
            "util_high": RAM_UTIL_HIGH,
            "temp_high": None,
        },
        "disk": {
            "util": disk_busy,
            "temp": None,
            "util_high": DISK_BUSY_HIGH,
            "temp_high": None,
        },
        "nic": {
            "util": nic_util,
            "temp": None,
            "util_high": NIC_UTIL_HIGH,
            "temp_high": None,
        },
    }


def format_observation_period(seconds: float) -> str:
    total = max(0, int(round(seconds)))
    h, rem = divmod(total, 3600)
    m, s = divmod(rem, 60)
    if h > 0:
        return f"{h} h {m} min"
    if m > 0:
        return f"{m} min {s} s"
    return f"{s} s"


def build_component_view(row: dict[str, Any]) -> dict[str, Any]:
    """API/UI view for one component (or device aggregate)."""
    obs_h = float(row.get("observation_hours") or 0.0)
    obs_s = obs_h * 3600.0
    sufficient = obs_s >= MIN_OBSERVATION_SECONDS

    op_h = _num(row.get("operating_hours"))
    wl_h = _num(row.get("workload_hours"))
    th_h = _num(row.get("thermal_hours"))
    thermal_available = bool(row.get("thermal_available"))
    workload_available = bool(row.get("workload_available"))
    operating_available = op_h is not None

    op_exp = exposure_factor(op_h, OPERATING_REFERENCE_HOURS) if sufficient and operating_available else None
    wl_exp = (
        exposure_factor(wl_h, WORKLOAD_REFERENCE_HOURS)
        if sufficient and workload_available and wl_h is not None
        else None
    )
    th_exp = (
        exposure_factor(th_h, THERMAL_REFERENCE_HOURS)
        if sufficient and thermal_available and th_h is not None
        else None
    )

    score = None
    status = None
    if sufficient:
        score = compute_aging_score(
            op_h,
            wl_h,
            th_h,
            thermal_available=thermal_available and th_exp is not None,
            workload_available=workload_available and wl_exp is not None,
            operating_available=op_exp is not None,
        )
        status = status_from_score(score)

    out: dict[str, Any] = {
        "component": row.get("component"),
        "sufficient_history": sufficient,
        "observation_hours": round(obs_h, 4),
        "observation_period": format_observation_period(obs_s),
        "observation_seconds": round(obs_s, 1),
        "operating_hours": None if op_h is None else round(op_h, 4),
        "operating_source": row.get("operating_source"),
        "workload_hours": None if not workload_available else round(float(wl_h or 0.0), 4),
        "workload_available": workload_available,
        "thermal_hours": None if not thermal_available else round(float(th_h or 0.0), 4),
        "thermal_available": thermal_available,
        "thermal_status": "available" if thermal_available else "N/A",
        "operating_exposure": op_exp,
        "workload_exposure": wl_exp,
        "thermal_exposure": th_exp,
        "aging_score": score,
        "status": status,
        "data_status": "ok" if sufficient else "Insufficient telemetry history",
        "references": {
            "operating_hours": OPERATING_REFERENCE_HOURS,
            "workload_hours": WORKLOAD_REFERENCE_HOURS,
            "thermal_hours": THERMAL_REFERENCE_HOURS,
            "note": (
                "DEMO/engineering reference limits for normalizing exposure — "
                "not manufacturer lifetime guarantees."
            ),
        },
    }
    if row.get("smart_power_on_hours") is not None:
        out["smart_power_on_hours"] = row["smart_power_on_hours"]
    return out


def _blank_state(component: str, now: float) -> dict[str, Any]:
    return {
        "component": component,
        "operating_hours": 0.0,
        "workload_hours": 0.0,
        "thermal_hours": 0.0,
        "observation_hours": 0.0,
        "last_sample_at": None,
        "thermal_available": 0,
        "workload_available": 0,
        "operating_source": "fbl_runtime",
        "smart_power_on_hours": None,
        "updated_at": now,
        "extras_json": None,
    }


def update_from_poll(
    metrics: Optional[dict[str, Any]],
    collected_at: Optional[float] = None,
) -> Optional[dict[str, Any]]:
    """
    Accumulate real elapsed poll time into exposure counters.
    Persists via telemetry_db. Safe no-op when AGING_ENABLED is false.
    """
    if not AGING_ENABLED:
        return None

    import time

    import telemetry_db

    now = float(collected_at if collected_at is not None else time.time())
    signals = extract_component_signals(metrics)
    smart_poh = extract_smart_power_on_hours(metrics)

    try:
        states = telemetry_db.get_aging_states()
    except Exception:
        logger.exception("Aging: failed to load state")
        return None

    device = states.get("device") or _blank_state("device", now)
    last = _num(device.get("last_sample_at"))

    if last is None:
        # First observation — seed timestamps only (no invented exposure).
        for name in COMPONENTS:
            row = states.get(name) or _blank_state(name, now)
            row["last_sample_at"] = now
            row["updated_at"] = now
            if name == "disk" and smart_poh is not None:
                row["operating_hours"] = float(smart_poh)
                row["operating_source"] = "smart_power_on"
                row["smart_power_on_hours"] = float(smart_poh)
            if name in signals:
                sig = signals[name]
                row["workload_available"] = 1 if sig.get("util") is not None else 0
                row["thermal_available"] = 1 if sig.get("temp") is not None else 0
            try:
                telemetry_db.upsert_aging_state(row)
            except Exception:
                logger.exception("Aging: failed to seed %s", name)
        return get_aging_summary()

    elapsed_s = now - last
    if elapsed_s <= 0:
        return get_aging_summary()

    count_interval = elapsed_s <= MAX_INTERVAL_SECONDS
    elapsed_h = elapsed_s / 3600.0 if count_interval else 0.0

    # Device + per-component accumulation
    for name in COMPONENTS:
        row = states.get(name) or _blank_state(name, now)
        if count_interval:
            row["observation_hours"] = float(row.get("observation_hours") or 0.0) + elapsed_h

            # Operating hours: FBL runtime accumulation; disk prefers SMART when larger.
            if name == "disk" and smart_poh is not None:
                prev = float(row.get("operating_hours") or 0.0)
                row["operating_hours"] = max(prev + elapsed_h, float(smart_poh))
                row["operating_source"] = "smart_power_on"
                row["smart_power_on_hours"] = float(smart_poh)
            elif name == "device":
                prev = float(row.get("operating_hours") or 0.0)
                fbl_next = prev + elapsed_h
                if smart_poh is not None and smart_poh >= fbl_next:
                    row["operating_hours"] = float(smart_poh)
                    row["operating_source"] = "smart_power_on"
                    row["smart_power_on_hours"] = float(smart_poh)
                else:
                    row["operating_hours"] = fbl_next
                    row["operating_source"] = "fbl_runtime"
                    if smart_poh is not None:
                        row["smart_power_on_hours"] = float(smart_poh)
            else:
                row["operating_hours"] = float(row.get("operating_hours") or 0.0) + elapsed_h
                row["operating_source"] = "fbl_runtime"

            if name in ("cpu", "gpu", "ram", "disk", "nic"):
                sig = signals[name]
                util = sig.get("util")
                temp = sig.get("temp")
                if util is not None:
                    row["workload_available"] = 1
                    if util >= float(sig["util_high"]):
                        row["workload_hours"] = float(row.get("workload_hours") or 0.0) + elapsed_h
                if temp is not None and sig.get("temp_high") is not None:
                    row["thermal_available"] = 1
                    if temp >= float(sig["temp_high"]):
                        row["thermal_hours"] = float(row.get("thermal_hours") or 0.0) + elapsed_h
                elif sig.get("temp_high") is None:
                    # Component has no thermal channel (RAM/Disk/NIC).
                    row["thermal_available"] = 0

            if name == "device":
                # Device workload: any high util component; thermal: CPU or GPU.
                any_high = False
                for cname in ("cpu", "gpu", "ram", "disk", "nic"):
                    sig = signals[cname]
                    if sig.get("util") is not None and sig["util"] >= float(sig["util_high"]):
                        any_high = True
                        break
                row["workload_available"] = 1 if any(
                    signals[c].get("util") is not None for c in ("cpu", "gpu", "ram", "disk", "nic")
                ) else int(row.get("workload_available") or 0)
                if any_high:
                    row["workload_hours"] = float(row.get("workload_hours") or 0.0) + elapsed_h

                cpu_t = signals["cpu"].get("temp")
                gpu_t = signals["gpu"].get("temp")
                thermal_hit = False
                if cpu_t is not None:
                    row["thermal_available"] = 1
                    if cpu_t >= CPU_TEMP_HIGH:
                        thermal_hit = True
                if gpu_t is not None:
                    row["thermal_available"] = 1
                    if gpu_t >= GPU_TEMP_HIGH:
                        thermal_hit = True
                if thermal_hit:
                    row["thermal_hours"] = float(row.get("thermal_hours") or 0.0) + elapsed_h

        row["last_sample_at"] = now
        row["updated_at"] = now
        try:
            telemetry_db.upsert_aging_state(row)
        except Exception:
            logger.exception("Aging: failed to upsert %s", name)

    # Periodic snapshot of device score (every successful counted interval).
    if count_interval:
        try:
            summary = get_aging_summary()
            device_view = (summary or {}).get("device") or {}
            if device_view.get("sufficient_history"):
                telemetry_db.insert_aging_snapshot(
                    {
                        "collected_at": now,
                        "component": "device",
                        "operating_hours": device_view.get("operating_hours"),
                        "workload_hours": device_view.get("workload_hours"),
                        "thermal_hours": device_view.get("thermal_hours"),
                        "observation_hours": device_view.get("observation_hours"),
                        "operating_exposure": device_view.get("operating_exposure"),
                        "workload_exposure": device_view.get("workload_exposure"),
                        "thermal_exposure": device_view.get("thermal_exposure"),
                        "aging_score": device_view.get("aging_score"),
                        "status": device_view.get("status"),
                        "payload": device_view,
                    }
                )
        except Exception:
            logger.exception("Aging: snapshot failed")

    return get_aging_summary()


def get_aging_summary() -> dict[str, Any]:
    import telemetry_db

    if not AGING_ENABLED:
        return {
            "enabled": False,
            "message": "Device Aging is disabled (AGING_ENABLED=0).",
        }

    states = telemetry_db.get_aging_states()
    components = {}
    for name in COMPONENTS:
        row = states.get(name) or _blank_state(name, 0.0)
        components[name] = build_component_view(row)

    device = components.get("device") or {}
    return {
        "enabled": True,
        "device": device,
        "components": {k: v for k, v in components.items() if k != "device"},
        "disclaimer": (
            "Aging Score uses real FBL telemetry exposure only. "
            "Reference hours are DEMO/engineering limits, not manufacturer lifetimes. "
            "Aging does not modify Predictive Maintenance OLS predictions."
        ),
        "config": {
            "operating_reference_hours": OPERATING_REFERENCE_HOURS,
            "workload_reference_hours": WORKLOAD_REFERENCE_HOURS,
            "thermal_reference_hours": THERMAL_REFERENCE_HOURS,
            "min_observation_seconds": MIN_OBSERVATION_SECONDS,
            "thresholds": {
                "cpu_util": CPU_UTIL_HIGH,
                "gpu_util": GPU_UTIL_HIGH,
                "ram_util": RAM_UTIL_HIGH,
                "disk_busy": DISK_BUSY_HIGH,
                "nic_util": NIC_UTIL_HIGH,
                "cpu_temp": CPU_TEMP_HIGH,
                "gpu_temp": GPU_TEMP_HIGH,
            },
        },
    }


def register_aging_routes(app) -> None:
    from flask import jsonify

    @app.route("/api/aging", methods=["GET"])
    def api_aging():
        try:
            return jsonify(get_aging_summary())
        except Exception as exc:
            logger.exception("Aging API failed")
            return jsonify({"enabled": AGING_ENABLED, "error": str(exc)}), 500

    logger.info(
        "FBL Device Aging routes registered (/api/aging); enabled=%s",
        AGING_ENABLED,
    )
