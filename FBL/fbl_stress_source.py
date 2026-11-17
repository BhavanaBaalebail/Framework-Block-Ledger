"""
Stress-source evidence for existing RCA.

Additive only: does not replace parse_rca / Unified_RCA.sh / recoveryRca.js
classifications. Uses live metrics plus SQLite telemetry_history when present.

Infrastructure Stress and Process Stress are independent /100 severity scores
(they need not sum to 100). Process Contribution is the share of the affected
resource attributable to the dominant process. Infrastructure score is a
renormalized weighted mix of resource pressure; thermal is a 10% component
and cannot alone drive the score to 100.
Correlation uses |r|: <0.30 weak, 0.30–0.70 moderate, >0.70 strong.
Correlation is co-movement, not causation. Classification uses contribution,
severity, correlation, and multi-resource evidence — not process_score vs infra_score.
"""

from __future__ import annotations

import json
import logging
import math
from typing import Any, Optional

logger = logging.getLogger("hardware-monitor.stress_source")

# FBL linkHealthService.js — CPU/GPU util and RAM
CPU_WARN, CPU_CRIT = 80.0, 90.0
GPU_WARN, GPU_CRIT = 80.0, 90.0
RAM_WARN, RAM_CRIT = 80.0, 90.0
DISK_BUSY_WARN, DISK_BUSY_CRIT = 70.0, 80.0
NIC_WARN, NIC_CRIT = 70.0, 80.0  # production NIC util, not demo 10/20
CPU_TEMP_WARN, CPU_TEMP_CRIT = 75.0, 85.0
GPU_TEMP_WARN, GPU_TEMP_CRIT = 80.0, 90.0

MIN_CORR_SAMPLES = 6
CORR_WEAK = 0.30
CORR_STRONG = 0.70
INFRA_HIGH = 70.0
# Independent severity floor for "process stress is significant" — NOT compared to infra score.
PROCESS_SEVERITY_SIGNIFICANT = 40.0
# Fraction of the affected infrastructure resource attributable to the dominant process.
CONTRIBUTION_MEANINGFUL = 0.35
CONTRIBUTION_STRONG = 0.50
PROCESS_SIGNIFICANT_LOAD = 40.0

INFRA_WEIGHTS = {
    "cpu": 0.30,
    "ram": 0.20,
    "gpu": 0.15,
    "disk": 0.15,
    "network": 0.10,
    "thermal": 0.10,
}


def _num(value: Any) -> Optional[float]:
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _as_list(value: Any) -> list:
    if value is None:
        return []
    if isinstance(value, list):
        return value
    return [value]


def _band_score(value: Optional[float], warn: float, crit: float) -> Optional[float]:
    """Map a utilization onto 0–100 using existing warning/critical bands."""
    if value is None:
        return None
    if crit <= warn:
        crit = warn + 1.0
    if value <= 0:
        return 0.0
    if value >= crit:
        return 100.0
    if value >= warn:
        return round(70.0 + 30.0 * (value - warn) / (crit - warn), 1)
    return round(max(0.0, 70.0 * (value / warn)), 1)


def _parse_payload(sample: dict[str, Any]) -> dict[str, Any]:
    raw = sample.get("payload") or sample.get("metrics_json")
    if isinstance(raw, dict):
        return raw
    if isinstance(raw, str) and raw.strip():
        try:
            data = json.loads(raw)
            return data if isinstance(data, dict) else {}
        except (TypeError, json.JSONDecodeError):
            return {}
    return {}


def _primary_gpu(metrics: dict[str, Any]) -> dict[str, Any]:
    gpus = metrics.get("gpu")
    items = _as_list(gpus)
    return items[0] if items and isinstance(items[0], dict) else {}


def _max_disk_busy(metrics: dict[str, Any]) -> Optional[float]:
    perf = (metrics.get("disk") or {}).get("performance")
    values = [_num(p.get("busy_percent")) for p in _as_list(perf) if isinstance(p, dict)]
    values = [v for v in values if v is not None]
    if values:
        return max(values)
    return _num((metrics.get("disk") or {}).get("busy_percent"))


def _max_nic_util(metrics: dict[str, Any]) -> Optional[float]:
    values = [
        _num(n.get("utilization_percent"))
        for n in _as_list(metrics.get("nic"))
        if isinstance(n, dict)
    ]
    values = [v for v in values if v is not None]
    return max(values) if values else None


def infrastructure_components(metrics: dict[str, Any]) -> dict[str, Any]:
    cpu = metrics.get("cpu") or {}
    mem = metrics.get("memory") or {}
    gpu = _primary_gpu(metrics)
    parts = {
        "cpu": {
            "value": _num(cpu.get("usage_percent")),
            "score": _band_score(_num(cpu.get("usage_percent")), CPU_WARN, CPU_CRIT),
        },
        "ram": {
            "value": _num(mem.get("usage_percent")),
            "score": _band_score(_num(mem.get("usage_percent")), RAM_WARN, RAM_CRIT),
        },
        "gpu": {
            "value": _num(gpu.get("gpu_utilization_percent")),
            "score": _band_score(_num(gpu.get("gpu_utilization_percent")), GPU_WARN, GPU_CRIT),
        },
        "disk": {
            "value": _max_disk_busy(metrics),
            "score": _band_score(_max_disk_busy(metrics), DISK_BUSY_WARN, DISK_BUSY_CRIT),
        },
        "network": {
            "value": _max_nic_util(metrics),
            "score": _band_score(_max_nic_util(metrics), NIC_WARN, NIC_CRIT),
        },
        "cpu_temp": {
            "value": _num(cpu.get("temperature_celsius")),
            "score": _band_score(_num(cpu.get("temperature_celsius")), CPU_TEMP_WARN, CPU_TEMP_CRIT),
        },
        "gpu_temp": {
            "value": _num(gpu.get("temperature_celsius")),
            "score": _band_score(_num(gpu.get("temperature_celsius")), GPU_TEMP_WARN, GPU_TEMP_CRIT),
        },
    }
    thermal_scores = [s for s in (parts["cpu_temp"]["score"], parts["gpu_temp"]["score"]) if s is not None]
    thermal = max(thermal_scores) if thermal_scores else None
    weighted = {
        "cpu": parts["cpu"]["score"],
        "ram": parts["ram"]["score"],
        "gpu": parts["gpu"]["score"],
        "disk": parts["disk"]["score"],
        "network": parts["network"]["score"],
        "thermal": thermal,
    }
    present = {k: v for k, v in weighted.items() if v is not None}
    weight_sum = sum(INFRA_WEIGHTS[k] for k in present)
    infra = None
    if weight_sum > 0:
        infra = round(sum(present[k] * INFRA_WEIGHTS[k] for k in present) / weight_sum, 1)
    util_keys = ("cpu", "ram", "gpu", "disk", "network")
    stressed = [
        name for name in util_keys
        if parts[name]["score"] is not None and parts[name]["score"] >= INFRA_HIGH
    ]
    return {
        "parts": parts,
        "infrastructure_score": infra,
        "stressed": stressed,
        "pressure_high": len(stressed) > 0,
        "thermal_score": thermal,
    }


def _proc_name(proc: dict[str, Any]) -> str:
    return str(proc.get("process") or proc.get("command") or proc.get("name") or "unknown")


def _proc_cpu(proc: dict[str, Any]) -> Optional[float]:
    return _num(proc.get("cpu_percent") or proc.get("cpu"))


def _proc_mem(proc: dict[str, Any]) -> Optional[float]:
    return _num(proc.get("memory_percent") or proc.get("mem") or proc.get("memory"))


def _proc_gpu(proc: dict[str, Any]) -> Optional[float]:
    # Prefer nvidia-smi per-process SM/compute % (same field Recovery Actions uses).
    return _num(
        proc.get("gpu_compute_percent")
        or proc.get("gpu_percent")
        or proc.get("sm")
        or proc.get("gpu_utilization_percent")
        or proc.get("utilization")
    )


def _proc_io(proc: dict[str, Any]) -> Optional[float]:
    return _num(proc.get("io_total_kbps") or proc.get("total_kbps") or proc.get("total_mbps"))


def _focus_from_fault(fault: Optional[dict[str, Any]]) -> str:
    text = " ".join(
        str(x or "")
        for x in (
            (fault or {}).get("id"),
            (fault or {}).get("component"),
            (fault or {}).get("metricName"),
        )
    ).lower()
    if "gpu" in text:
        return "gpu"
    if "ram" in text or "memory" in text:
        return "ram"
    if "nic" in text or "network" in text:
        return "network"
    if "disk" in text or "io-" in text or "i/o" in text:
        return "disk"
    if "cpu" in text:
        return "cpu"
    return "cpu"


def select_process_pool(metrics: dict[str, Any], focus: str) -> list[dict[str, Any]]:
    top = metrics.get("top_processes") or {}
    if not isinstance(top, dict):
        return []
    if focus == "gpu":
        return [p for p in _as_list(top.get("gpu")) if isinstance(p, dict)]
    if focus == "disk":
        return [p for p in _as_list(top.get("disk")) if isinstance(p, dict)]
    if focus == "network":
        return [
            p
            for p in (_as_list(top.get("nic")) + _as_list(top.get("network")))
            if isinstance(p, dict)
        ]
    return [p for p in _as_list(top.get("cpu")) if isinstance(p, dict)]


def dominant_process(metrics: dict[str, Any], focus: str) -> Optional[dict[str, Any]]:
    pool = select_process_pool(metrics, focus)
    if not pool:
        return None

    if focus == "gpu":
        ranked = []
        for proc in pool:
            compute = _proc_gpu(proc)
            if compute is None:
                continue
            ranked.append((compute, proc))
        if not ranked:
            return None
        ranked.sort(key=lambda item: item[0], reverse=True)
        top = ranked[0][1]
        return {
            "name": _proc_name(top),
            "pid": top.get("pid"),
            "cpu": _proc_cpu(top),
            "memory": _proc_mem(top),
            "gpu": _proc_gpu(top),
            "io": _proc_io(top),
            "load": ranked[0][0],
        }

    def key(proc: dict[str, Any]) -> float:
        if focus == "ram":
            return _proc_mem(proc) or 0.0
        if focus == "disk" or focus == "network":
            return _proc_io(proc) or 0.0
        return _proc_cpu(proc) or 0.0

    ranked = sorted(pool, key=key, reverse=True)
    top = ranked[0]
    return {
        "name": _proc_name(top),
        "pid": top.get("pid"),
        "cpu": _proc_cpu(top),
        "memory": _proc_mem(top),
        "gpu": _proc_gpu(top),
        "io": _proc_io(top),
        "load": key(top),
    }


def process_stress_score(dom: Optional[dict[str, Any]], focus: str) -> Optional[float]:
    """Independent of infrastructure score. 100% process CPU → ~100 process stress."""
    if not dom:
        return None
    cpu_s = _band_score(dom.get("cpu"), CPU_WARN, CPU_CRIT)
    mem_s = _band_score(dom.get("memory"), RAM_WARN, RAM_CRIT)
    gpu_s = _band_score(dom.get("gpu"), GPU_WARN, GPU_CRIT)
    if focus == "ram":
        return mem_s if mem_s is not None else cpu_s
    if focus == "gpu":
        return gpu_s if gpu_s is not None else cpu_s
    if focus in ("disk", "network"):
        scores = [s for s in (cpu_s, mem_s) if s is not None]
        if scores:
            return max(scores)
        return 70.0 if (dom.get("io") or 0) > 0 else None
    scores = [s for s in (cpu_s, mem_s) if s is not None]
    return max(scores) if scores else None


def pearson(xs: list[float], ys: list[float]) -> Optional[float]:
    n = len(xs)
    if n < MIN_CORR_SAMPLES or n != len(ys):
        return None
    mx = sum(xs) / n
    my = sum(ys) / n
    num = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    dx = sum((x - mx) ** 2 for x in xs)
    dy = sum((y - my) ** 2 for y in ys)
    if dx <= 0 or dy <= 0:
        return None
    return round(num / math.sqrt(dx * dy), 3)


def correlation_strength(value: Optional[float]) -> Optional[str]:
    if value is None:
        return None
    mag = abs(value)
    if mag < CORR_WEAK:
        return "weak"
    if mag <= CORR_STRONG:
        return "moderate"
    return "strong"


def _series_from_history(samples: list[dict[str, Any]], focus: str) -> dict[str, list[float]]:
    sys_vals: list[float] = []
    proc_vals: list[float] = []
    for sample in samples:
        payload = _parse_payload(sample)
        metrics = payload if payload.get("cpu") or payload.get("top_processes") else sample
        if focus == "ram":
            sys_v = _num((metrics.get("memory") or {}).get("usage_percent")) or _num(
                sample.get("memory_usage_percent")
            )
        elif focus == "gpu":
            sys_v = _num(_primary_gpu(metrics).get("gpu_utilization_percent")) or _num(
                sample.get("gpu_utilization_percent")
            )
        elif focus == "disk":
            sys_v = _max_disk_busy(metrics) or _num(sample.get("io_busy_percent"))
        elif focus == "network":
            sys_v = _max_nic_util(metrics) or _num(sample.get("nic_utilization_percent"))
        else:
            sys_v = _num((metrics.get("cpu") or {}).get("usage_percent")) or _num(
                sample.get("cpu_usage_percent")
            )
        dom = dominant_process(metrics if metrics.get("top_processes") else payload, focus)
        if focus == "ram":
            proc_v = (dom or {}).get("memory")
        elif focus == "gpu":
            proc_v = (dom or {}).get("gpu")
        elif focus in ("disk", "network"):
            proc_v = (dom or {}).get("io")
        else:
            proc_v = (dom or {}).get("cpu")
        if sys_v is None or proc_v is None:
            continue
        sys_vals.append(float(sys_v))
        proc_vals.append(float(proc_v))
    return {"system": sys_vals, "process": proc_vals}


def _process_leads(sys_vals: list[float], proc_vals: list[float]) -> Optional[bool]:
    if len(sys_vals) < MIN_CORR_SAMPLES:
        return None
    mid = len(sys_vals) // 2
    proc_first = proc_vals[mid] - proc_vals[0]
    sys_second = sys_vals[-1] - sys_vals[mid]
    if proc_first > 0 and sys_second > 0 and proc_first >= sys_vals[0] * 0.05:
        return True
    return False


def _significant_process(
    dom: Optional[dict[str, Any]], process_score: Optional[float], contribution: Optional[float]
) -> bool:
    """True when a process meaningfully contributes — not when process_score > infra_score."""
    if not dom:
        return False
    if contribution is not None and contribution >= CONTRIBUTION_MEANINGFUL:
        return True
    if process_score is not None and process_score >= PROCESS_SEVERITY_SIGNIFICANT:
        return True
    if (dom.get("load") or 0) >= PROCESS_SIGNIFICANT_LOAD:
        return True
    return False


def classify(
    *,
    infra_score: Optional[float],
    process_score: Optional[float],
    contribution: Optional[float],
    correlation: Optional[float],
    process_telemetry_present: bool,
    dominant: Optional[dict[str, Any]],
    stressed: list[str],
    sample_count: int,
    pressure_high: bool,
) -> str:
    """
    Classify from evidence. Infrastructure Stress and Process Stress are independent
    severity scores (/100) and must NOT be compared against each other.
    Process Contribution (share of the affected resource) drives process attribution.
    """
    if not process_telemetry_present:
        return "INSUFFICIENT_EVIDENCE"
    if infra_score is None and process_score is None:
        return "INSUFFICIENT_EVIDENCE"

    has_dom = dominant is not None
    contrib_ok = contribution is not None and contribution >= CONTRIBUTION_MEANINGFUL
    contrib_strong = contribution is not None and contribution >= CONTRIBUTION_STRONG
    proc_sev_ok = (
        (process_score is not None and process_score >= PROCESS_SEVERITY_SIGNIFICANT)
        or (has_dom and (dominant.get("load") or 0) >= PROCESS_SIGNIFICANT_LOAD)
    )
    corr_strong = correlation is not None and abs(correlation) > CORR_STRONG
    corr_moderate_or_better = correlation is not None and abs(correlation) >= CORR_WEAK
    corr_weak = correlation is not None and abs(correlation) < CORR_WEAK
    multi_infra = len(stressed) >= 2
    temporal_support = (
        correlation is None  # history unavailable — live contribution still usable
        or corr_moderate_or_better
        or contrib_strong
    )

    process_case = has_dom and contrib_ok and proc_sev_ok and temporal_support

    if process_case and multi_infra and pressure_high:
        return "MIXED"
    if process_case:
        return "PROCESS_ORIGINATED"
    if pressure_high and not contrib_ok:
        return "INFRASTRUCTURE_ORIGINATED"
    if pressure_high and contrib_ok and multi_infra:
        return "MIXED"
    if pressure_high and contrib_ok and corr_weak and not contrib_strong:
        return "MIXED"
    if pressure_high:
        return "INFRASTRUCTURE_ORIGINATED"
    if sample_count < MIN_CORR_SAMPLES and not process_case:
        return "INSUFFICIENT_EVIDENCE"
    return "INSUFFICIENT_EVIDENCE"


def explanation(
    kind: str,
    dom: Optional[dict[str, Any]],
    correlation: Optional[float],
    *,
    sys_focus: Optional[float] = None,
    proc_focus: Optional[float] = None,
    focus: str = "cpu",
    contribution_pct: Optional[float] = None,
) -> str:
    name = (dom or {}).get("name")
    strength = correlation_strength(correlation)
    focus_label = "CPU" if focus == "cpu" else focus.upper()
    if focus == "gpu":
        focus_label = "GPU"
    sys_txt = f"{sys_focus:g}%" if sys_focus is not None else "unknown"
    if focus == "gpu" and proc_focus is not None:
        proc_txt = f"{proc_focus:g}% compute"
    else:
        proc_txt = f"{proc_focus:g}%" if proc_focus is not None else "unknown"

    if kind == "PROCESS_ORIGINATED":
        who = name or "The dominant process"
        line = (
            f"{who} is the dominant {focus_label} consumer at {proc_txt}. "
            f"System {focus_label} utilization is {sys_txt}."
        )
        if contribution_pct is not None:
            line += f" Process contribution is approximately {contribution_pct:g}% of observed {focus_label} utilization."
        if correlation is not None and strength:
            line += (
                f" Process/system {focus_label} correlation is {strength} ({correlation:g}). "
                f"The evidence indicates significant process-level contribution to the observed {focus_label} stress. "
                "Correlation alone does not establish causation."
            )
        else:
            line += (
                " Historical correlation is unavailable; the live snapshot indicates "
                "significant process-level contribution, not proven causation."
            )
        return line
    if kind == "INFRASTRUCTURE_ORIGINATED":
        return (
            "No individual process sufficiently explains the observed infrastructure load; "
            "evidence indicates infrastructure-level stress. "
            "Correlation indicates co-movement, not causation."
        )
    if kind == "MIXED":
        extra = ""
        if correlation is not None and strength:
            extra = f" Process/system correlation is {strength} ({correlation:g})."
        return (
            "Both infrastructure-level resource pressure and process-level consumption are present. "
            f"The evidence indicates mixed stress.{extra} "
            "Correlation indicates co-movement, not causation."
        )
    return "Insufficient evidence to classify infrastructure vs process stress."


def analyze(
    metrics: Optional[dict[str, Any]] = None,
    samples: Optional[list[dict[str, Any]]] = None,
    fault: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    metrics = metrics or {}
    samples = samples or []
    focus = _focus_from_fault(fault)
    infra = infrastructure_components(metrics)
    pool = select_process_pool(metrics, focus)
    process_telemetry_present = isinstance(metrics.get("top_processes"), dict)
    dom = dominant_process(metrics, focus) if pool else None
    p_score = process_stress_score(dom, focus)

    sys_focus = {
        "cpu": infra["parts"]["cpu"]["value"],
        "ram": infra["parts"]["ram"]["value"],
        "gpu": infra["parts"]["gpu"]["value"],
        "disk": infra["parts"]["disk"]["value"],
        "network": infra["parts"]["network"]["value"],
    }.get(focus)
    proc_focus = None
    if dom:
        proc_focus = {
            "cpu": dom.get("cpu"),
            "ram": dom.get("memory"),
            "gpu": dom.get("gpu"),
            "disk": dom.get("io"),
            "network": dom.get("io"),
        }.get(focus)
    share = None
    contribution_pct = None
    if sys_focus and sys_focus > 0 and proc_focus is not None:
        share = round(min(float(proc_focus) / float(sys_focus), 1.0), 3)
        contribution_pct = round(share * 100.0, 1)

    series = _series_from_history(samples, focus)
    corr = pearson(series["system"], series["process"])
    strength = correlation_strength(corr)
    leads = _process_leads(series["system"], series["process"]) if corr is not None else None

    kind = classify(
        infra_score=infra["infrastructure_score"],
        process_score=p_score,
        contribution=share,
        correlation=corr,
        process_telemetry_present=process_telemetry_present,
        dominant=dom,
        stressed=infra["stressed"],
        sample_count=len(series["system"]),
        pressure_high=bool(infra.get("pressure_high")),
    )

    evidence: list[str] = []
    if infra["infrastructure_score"] is not None:
        evidence.append(
            f"Infrastructure Stress {infra['infrastructure_score']}/100 "
            "(independent severity of resource pressure; not a share of Process Stress)."
        )
    if p_score is not None:
        evidence.append(
            f"Process Stress {round(p_score, 1)}/100 "
            "(independent severity of process consumption; scores need not sum to 100)."
        )
    if dom:
        if focus == "gpu" and dom.get("gpu") is not None:
            evidence.append(
                f"{dom['name']} is the dominant GPU consumer at {dom['gpu']}% compute."
            )
        else:
            bits = []
            if dom.get("cpu") is not None:
                bits.append(f"CPU {dom['cpu']}%")
            if dom.get("memory") is not None:
                bits.append(f"memory {dom['memory']}%")
            evidence.append(
                f"{dom['name']} is the dominant {focus} consumer ({', '.join(bits) or 'top ranked'})."
            )
        if contribution_pct is not None and sys_focus is not None:
            evidence.append(
                f"Process Contribution ≈ {contribution_pct:g}% of observed {focus} utilization "
                f"(process {proc_focus} / system {sys_focus}%)."
            )
    elif process_telemetry_present:
        if focus == "gpu":
            evidence.append(
                "Per-process GPU attribution is insufficient to identify a dominant process."
            )
        else:
            evidence.append("Process list is present but no individual process dominates the load.")
    else:
        evidence.append("Process telemetry is missing.")
    if corr is not None and strength:
        evidence.append(
            f"Process/system {focus} correlation is {strength} ({corr}). "
            "Correlation indicates co-movement, not causation."
        )
    elif samples:
        evidence.append("Historical samples were too few or incomplete to compute correlation.")
    if leads:
        evidence.append("Process activity increased before system stress in this window (timing clue only).")
    if len(infra["stressed"]) >= 2:
        evidence.append(
            f"Multiple infrastructure resources independently elevated: {', '.join(infra['stressed'])}."
        )

    significant = _significant_process(dom, p_score, share)
    out: dict[str, Any] = {
        "stress_source": kind,
        "infrastructure_score": infra["infrastructure_score"],
        "process_score": None if p_score is None else round(p_score, 1),
        "evidence": evidence,
        "explanation": explanation(
            kind,
            dom,
            corr,
            sys_focus=sys_focus,
            proc_focus=proc_focus,
            focus=focus,
            contribution_pct=contribution_pct,
        ),
        "focus": focus,
        "disclaimer": (
            "Infrastructure Stress and Process Stress are independent severity scores (/100); "
            "they are not complementary percentages and need not sum to 100. "
            "Process Contribution is the share of the affected resource attributable to the dominant process. "
            "Correlation indicates co-movement, not causation."
        ),
    }
    if significant and dom:
        out["dominant_process"] = dom["name"]
        if dom.get("pid") is not None:
            out["dominant_pid"] = dom["pid"]
    if sys_focus is not None:
        out["system_cpu" if focus == "cpu" else f"system_{focus}"] = sys_focus
        if focus == "cpu":
            out["system_cpu"] = sys_focus
    if proc_focus is not None:
        if focus == "cpu":
            out["process_cpu"] = proc_focus
        elif focus == "ram":
            out["process_memory"] = proc_focus
        elif focus == "gpu":
            out["process_gpu"] = proc_focus
            out["process_metric"] = proc_focus
        else:
            out["process_metric"] = proc_focus
    if corr is not None:
        out["correlation"] = corr
        out["correlation_strength"] = strength
    ram = infra["parts"]["ram"]["value"]
    if ram is not None:
        out["system_ram"] = ram
    if share is not None:
        out["process_share"] = share
        out["process_contribution"] = contribution_pct
    return {k: v for k, v in out.items() if v is not None and v != []}


def analyze_from_storage(fault: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    try:
        import telemetry_db
    except Exception:
        return {
            "stress_source": "INSUFFICIENT_EVIDENCE",
            "evidence": ["Telemetry history module unavailable."],
            "explanation": explanation("INSUFFICIENT_EVIDENCE", None, None),
        }
    try:
        samples = telemetry_db.query_telemetry_history(range_key="15m", limit=180)
    except Exception:
        samples = []
    metrics: dict[str, Any] = {}
    if samples:
        metrics = _parse_payload(samples[-1])
        if not metrics:
            last = samples[-1]
            metrics = {
                "cpu": {
                    "usage_percent": last.get("cpu_usage_percent"),
                    "temperature_celsius": last.get("cpu_temperature_celsius"),
                },
                "memory": {"usage_percent": last.get("memory_usage_percent")},
                "gpu": [{
                    "gpu_utilization_percent": last.get("gpu_utilization_percent"),
                    "temperature_celsius": last.get("gpu_temperature_celsius"),
                }],
                "nic": [{"utilization_percent": last.get("nic_utilization_percent")}],
                "disk": {"performance": [{"busy_percent": last.get("io_busy_percent")}]},
            }
    return analyze(metrics, samples, fault)
