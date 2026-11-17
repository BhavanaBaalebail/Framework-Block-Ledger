/**
 * Client-side Device Aging from real SQLite telemetry samples.
 * Used when /api/aging is unavailable. Does not invent metrics.
 */

const OPERATING_REFERENCE_HOURS = 40000;
const WORKLOAD_REFERENCE_HOURS = 10000;
const THERMAL_REFERENCE_HOURS = 2000;
const MIN_OBSERVATION_SECONDS = 300;
const MAX_INTERVAL_SECONDS = 120;

const CPU_UTIL_HIGH = 80;
const GPU_UTIL_HIGH = 80;
const RAM_UTIL_HIGH = 80;
const DISK_BUSY_HIGH = 25;
const NIC_UTIL_HIGH = 70;
const CPU_TEMP_HIGH = 75;
const GPU_TEMP_HIGH = 80;

function num(v) {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function clamp01_100(v) {
  if (v == null) return null;
  return Math.round(Math.max(0, Math.min(100, Number(v))) * 10) / 10;
}

function statusFromScore(score) {
  if (score == null) return null;
  if (score < 20) return "LOW";
  if (score < 40) return "MODERATE";
  if (score < 60) return "ELEVATED";
  if (score < 80) return "HIGH";
  return "CRITICAL";
}

function exposureFactor(hours, reference) {
  if (hours == null || !(reference > 0)) return null;
  return clamp01_100((100 * hours) / reference);
}

function computeScore(op, wl, th, { thermalAvailable, workloadAvailable }) {
  const parts = [];
  if (op != null) parts.push([0.4, exposureFactor(op, OPERATING_REFERENCE_HOURS)]);
  if (workloadAvailable && wl != null) {
    parts.push([0.3, exposureFactor(wl, WORKLOAD_REFERENCE_HOURS)]);
  }
  if (thermalAvailable && th != null) {
    parts.push([0.3, exposureFactor(th, THERMAL_REFERENCE_HOURS)]);
  }
  if (!parts.length) return null;
  const wsum = parts.reduce((s, [w]) => s + w, 0);
  return clamp01_100(parts.reduce((s, [w, v]) => s + w * v, 0) / wsum);
}

function formatObservationPeriod(seconds) {
  const total = Math.max(0, Math.round(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h} h ${m} min`;
  if (m > 0) return `${m} min ${s} s`;
  return `${s} s`;
}

function sampleTs(sample) {
  const t = num(sample?.collected_at) ?? num(sample?.timestamp);
  if (t == null) return null;
  // collected_at may be unix seconds; ISO strings handled via Date if needed
  if (typeof sample?.timestamp === "string" && sample.timestamp.includes("T") && t > 1e12) {
    return t / 1000;
  }
  if (t > 1e12) return t / 1000;
  return t;
}

function parsePayload(sample) {
  const raw = sample?.payload || sample?.metrics_json;
  if (raw && typeof raw === "object") return raw;
  if (typeof raw === "string" && raw.trim()) {
    try {
      const p = JSON.parse(raw);
      return p && typeof p === "object" ? p : {};
    } catch {
      return {};
    }
  }
  return {};
}

function signalsFromSample(sample) {
  const payload = parsePayload(sample);
  const cpu = payload.cpu || {};
  const mem = payload.memory || {};
  const gpu0 = Array.isArray(payload.gpu) ? payload.gpu[0] || {} : {};
  const nicUtil = Array.isArray(payload.nic)
    ? Math.max(
        ...payload.nic.map((n) => num(n?.utilization_percent)).filter((v) => v != null),
        Number.NEGATIVE_INFINITY
      )
    : null;
  const perf = payload.disk?.performance;
  let diskBusy = null;
  if (Array.isArray(perf) && perf.length) {
    diskBusy = Math.max(
      ...perf.map((p) => num(p?.busy_percent)).filter((v) => v != null),
      Number.NEGATIVE_INFINITY
    );
    if (!Number.isFinite(diskBusy)) diskBusy = null;
  }
  return {
    cpuUtil: num(cpu.usage_percent) ?? num(sample.cpu_usage_percent),
    cpuTemp: num(cpu.temperature_celsius) ?? num(sample.cpu_temperature_celsius),
    ramUtil: num(mem.usage_percent) ?? num(sample.memory_usage_percent),
    gpuUtil: num(gpu0.gpu_utilization_percent) ?? num(sample.gpu_utilization_percent),
    gpuTemp: num(gpu0.temperature_celsius) ?? num(sample.gpu_temperature_celsius),
    diskBusy: diskBusy ?? num(sample.io_busy_percent),
    nicUtil: Number.isFinite(nicUtil) ? nicUtil : num(sample.nic_utilization_percent),
  };
}

function blankAcc() {
  return {
    operating_hours: 0,
    workload_hours: 0,
    thermal_hours: 0,
    observation_hours: 0,
    thermal_available: false,
    workload_available: false,
  };
}

function buildView(acc, component) {
  const obsS = (acc.observation_hours || 0) * 3600;
  const sufficient = obsS >= MIN_OBSERVATION_SECONDS;
  const opExp = sufficient ? exposureFactor(acc.operating_hours, OPERATING_REFERENCE_HOURS) : null;
  const wlExp =
    sufficient && acc.workload_available
      ? exposureFactor(acc.workload_hours, WORKLOAD_REFERENCE_HOURS)
      : null;
  const thExp =
    sufficient && acc.thermal_available
      ? exposureFactor(acc.thermal_hours, THERMAL_REFERENCE_HOURS)
      : null;
  const score = sufficient
    ? computeScore(acc.operating_hours, acc.workload_hours, acc.thermal_hours, {
        thermalAvailable: acc.thermal_available,
        workloadAvailable: acc.workload_available,
      })
    : null;
  return {
    component,
    sufficient_history: sufficient,
    observation_hours: Math.round((acc.observation_hours || 0) * 10000) / 10000,
    observation_period: formatObservationPeriod(obsS),
    observation_seconds: Math.round(obsS * 10) / 10,
    operating_hours: Math.round((acc.operating_hours || 0) * 10000) / 10000,
    operating_source: "fbl_runtime",
    workload_hours: acc.workload_available
      ? Math.round((acc.workload_hours || 0) * 10000) / 10000
      : null,
    workload_available: acc.workload_available,
    thermal_hours: acc.thermal_available
      ? Math.round((acc.thermal_hours || 0) * 10000) / 10000
      : null,
    thermal_available: acc.thermal_available,
    thermal_status: acc.thermal_available ? "available" : "N/A",
    operating_exposure: opExp,
    workload_exposure: wlExp,
    thermal_exposure: thExp,
    aging_score: score,
    status: statusFromScore(score),
    data_status: sufficient ? "ok" : "Insufficient telemetry history",
  };
}

/**
 * Accumulate exposure from ordered telemetry history samples (real elapsed deltas).
 */
export function buildAgingFromSamples(samples = []) {
  const ordered = [...samples]
    .map((s) => ({ s, t: sampleTs(s) }))
    .filter((x) => x.t != null)
    .sort((a, b) => a.t - b.t);

  const device = blankAcc();
  const components = {
    cpu: blankAcc(),
    gpu: blankAcc(),
    ram: blankAcc(),
    disk: blankAcc(),
    nic: blankAcc(),
  };

  for (let i = 1; i < ordered.length; i += 1) {
    const prevT = ordered[i - 1].t;
    const curT = ordered[i].t;
    const elapsedS = curT - prevT;
    if (elapsedS <= 0 || elapsedS > MAX_INTERVAL_SECONDS) continue;
    const elapsedH = elapsedS / 3600;
    const sig = signalsFromSample(ordered[i].s);

    device.observation_hours += elapsedH;
    device.operating_hours += elapsedH;

    const high =
      (sig.cpuUtil != null && sig.cpuUtil >= CPU_UTIL_HIGH) ||
      (sig.gpuUtil != null && sig.gpuUtil >= GPU_UTIL_HIGH) ||
      (sig.ramUtil != null && sig.ramUtil >= RAM_UTIL_HIGH) ||
      (sig.diskBusy != null && sig.diskBusy >= DISK_BUSY_HIGH) ||
      (sig.nicUtil != null && sig.nicUtil >= NIC_UTIL_HIGH);
    if (
      sig.cpuUtil != null ||
      sig.gpuUtil != null ||
      sig.ramUtil != null ||
      sig.diskBusy != null ||
      sig.nicUtil != null
    ) {
      device.workload_available = true;
    }
    if (high) device.workload_hours += elapsedH;

    if (sig.cpuTemp != null || sig.gpuTemp != null) device.thermal_available = true;
    if (
      (sig.cpuTemp != null && sig.cpuTemp >= CPU_TEMP_HIGH) ||
      (sig.gpuTemp != null && sig.gpuTemp >= GPU_TEMP_HIGH)
    ) {
      device.thermal_hours += elapsedH;
    }

    const apply = (name, util, utilHigh, temp, tempHigh) => {
      const row = components[name];
      row.observation_hours += elapsedH;
      row.operating_hours += elapsedH;
      if (util != null) {
        row.workload_available = true;
        if (util >= utilHigh) row.workload_hours += elapsedH;
      }
      if (tempHigh != null) {
        if (temp != null) {
          row.thermal_available = true;
          if (temp >= tempHigh) row.thermal_hours += elapsedH;
        }
      }
    };

    apply("cpu", sig.cpuUtil, CPU_UTIL_HIGH, sig.cpuTemp, CPU_TEMP_HIGH);
    apply("gpu", sig.gpuUtil, GPU_UTIL_HIGH, sig.gpuTemp, GPU_TEMP_HIGH);
    apply("ram", sig.ramUtil, RAM_UTIL_HIGH, null, null);
    apply("disk", sig.diskBusy, DISK_BUSY_HIGH, null, null);
    apply("nic", sig.nicUtil, NIC_UTIL_HIGH, null, null);
  }

  const deviceView = buildView(device, "device");
  return {
    enabled: true,
    source: "telemetry_history",
    device: deviceView,
    components: {
      cpu: buildView(components.cpu, "cpu"),
      gpu: buildView(components.gpu, "gpu"),
      ram: buildView(components.ram, "ram"),
      disk: buildView(components.disk, "disk"),
      nic: buildView(components.nic, "nic"),
    },
    disclaimer:
      "Aging Score uses real FBL telemetry exposure only. Reference hours are DEMO/engineering limits, not manufacturer lifetimes. Aging does not modify Predictive Maintenance OLS predictions.",
  };
}
