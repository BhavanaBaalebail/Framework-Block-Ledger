/**
 * Stress-source evidence for existing RCA (infrastructure vs process).
 * Infrastructure Stress and Process Stress are independent /100 severity scores
 * (they need not sum to 100). Process Contribution is the share of the affected
 * resource attributable to the dominant process. |r|: <0.30 weak, 0.30–0.70
 * moderate, >0.70 strong. Co-movement, not causation.
 */

const CPU_WARN = 80;
const CPU_CRIT = 90;
const GPU_WARN = 80;
const GPU_CRIT = 90;
const RAM_WARN = 80;
const RAM_CRIT = 90;
const DISK_BUSY_WARN = 70;
const DISK_BUSY_CRIT = 80;
const NIC_WARN = 70;
const NIC_CRIT = 80;
const CPU_TEMP_WARN = 75;
const CPU_TEMP_CRIT = 85;
const GPU_TEMP_WARN = 80;
const GPU_TEMP_CRIT = 90;

const MIN_CORR_SAMPLES = 6;
const CORR_WEAK = 0.3;
const CORR_STRONG = 0.7;
const INFRA_HIGH = 70;
const PROCESS_SEVERITY_SIGNIFICANT = 40;
const CONTRIBUTION_MEANINGFUL = 0.35;
const CONTRIBUTION_STRONG = 0.5;
const PROCESS_SIGNIFICANT_LOAD = 40;

const INFRA_WEIGHTS = {
  cpu: 0.3,
  ram: 0.2,
  gpu: 0.15,
  disk: 0.15,
  network: 0.1,
  thermal: 0.1,
};

function num(value) {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function asList(value) {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

function bandScore(value, warn, crit) {
  if (value == null) return null;
  const c = crit <= warn ? warn + 1 : crit;
  if (value <= 0) return 0;
  if (value >= c) return 100;
  if (value >= warn) return Math.round((70 + (30 * (value - warn)) / (c - warn)) * 10) / 10;
  return Math.round(Math.max(0, 70 * (value / warn)) * 10) / 10;
}

export function parseSamplePayload(sample) {
  const raw = sample?.payload || sample?.metrics_json;
  if (raw && typeof raw === "object") return raw;
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

function primaryGpu(metrics) {
  const items = asList(metrics?.gpu);
  return items[0] && typeof items[0] === "object" ? items[0] : {};
}

function maxDiskBusy(metrics) {
  const perf = asList(metrics?.disk?.performance);
  const vals = perf.map((p) => num(p?.busy_percent)).filter((v) => v != null);
  if (vals.length) return Math.max(...vals);
  return num(metrics?.disk?.busy_percent);
}

function maxNicUtil(metrics) {
  const vals = asList(metrics?.nic)
    .map((n) => num(n?.utilization_percent))
    .filter((v) => v != null);
  return vals.length ? Math.max(...vals) : null;
}

export function infrastructureComponents(metrics) {
  const cpu = metrics?.cpu || {};
  const mem = metrics?.memory || {};
  const gpu = primaryGpu(metrics);
  const parts = {
    cpu: { value: num(cpu.usage_percent), score: bandScore(num(cpu.usage_percent), CPU_WARN, CPU_CRIT) },
    ram: { value: num(mem.usage_percent), score: bandScore(num(mem.usage_percent), RAM_WARN, RAM_CRIT) },
    gpu: {
      value: num(gpu.gpu_utilization_percent),
      score: bandScore(num(gpu.gpu_utilization_percent), GPU_WARN, GPU_CRIT),
    },
    disk: { value: maxDiskBusy(metrics), score: bandScore(maxDiskBusy(metrics), DISK_BUSY_WARN, DISK_BUSY_CRIT) },
    network: { value: maxNicUtil(metrics), score: bandScore(maxNicUtil(metrics), NIC_WARN, NIC_CRIT) },
    cpu_temp: {
      value: num(cpu.temperature_celsius),
      score: bandScore(num(cpu.temperature_celsius), CPU_TEMP_WARN, CPU_TEMP_CRIT),
    },
    gpu_temp: {
      value: num(gpu.temperature_celsius),
      score: bandScore(num(gpu.temperature_celsius), GPU_TEMP_WARN, GPU_TEMP_CRIT),
    },
  };
  const thermalScores = [parts.cpu_temp.score, parts.gpu_temp.score].filter((s) => s != null);
  const thermal = thermalScores.length ? Math.max(...thermalScores) : null;
  const weighted = {
    cpu: parts.cpu.score,
    ram: parts.ram.score,
    gpu: parts.gpu.score,
    disk: parts.disk.score,
    network: parts.network.score,
    thermal,
  };
  const present = Object.entries(weighted).filter(([, v]) => v != null);
  const weightSum = present.reduce((sum, [k]) => sum + INFRA_WEIGHTS[k], 0);
  let infrastructure_score = null;
  if (weightSum > 0) {
    infrastructure_score =
      Math.round((present.reduce((sum, [k, v]) => sum + v * INFRA_WEIGHTS[k], 0) / weightSum) * 10) / 10;
  }
  const utilKeys = ["cpu", "ram", "gpu", "disk", "network"];
  const stressed = utilKeys.filter((name) => parts[name].score != null && parts[name].score >= INFRA_HIGH);
  return {
    parts,
    infrastructure_score,
    stressed,
    pressure_high: stressed.length > 0,
    thermal_score: thermal,
  };
}

export function focusFromFault(fault) {
  const text = `${fault?.id || ""} ${fault?.component || ""} ${fault?.metricName || ""}`.toLowerCase();
  if (text.includes("gpu")) return "gpu";
  if (text.includes("ram") || text.includes("memory")) return "ram";
  if (text.includes("nic") || text.includes("network")) return "network";
  if (text.includes("disk") || text.includes("io-") || text.includes("i/o")) return "disk";
  return "cpu";
}

function procName(proc) {
  return String(proc?.process || proc?.command || proc?.name || "unknown");
}

function procCpu(proc) {
  return num(proc?.cpu_percent ?? proc?.cpu);
}
function procMem(proc) {
  return num(proc?.memory_percent ?? proc?.mem ?? proc?.memory);
}
function procGpu(proc) {
  // Prefer nvidia-smi per-process SM/compute % (same field Recovery Actions uses).
  return num(
    proc?.gpu_compute_percent ??
      proc?.gpu_percent ??
      proc?.sm ??
      proc?.gpu_utilization_percent ??
      proc?.utilization
  );
}
function procIo(proc) {
  return num(proc?.io_total_kbps ?? proc?.total_kbps ?? proc?.total_mbps);
}

export function selectProcessPool(metrics, focus) {
  const top = metrics?.top_processes;
  if (!top || typeof top !== "object") return null;
  if (focus === "gpu") return asList(top.gpu).filter((p) => p && typeof p === "object");
  if (focus === "disk") return asList(top.disk).filter((p) => p && typeof p === "object");
  if (focus === "network") {
    return [...asList(top.nic), ...asList(top.network)].filter((p) => p && typeof p === "object");
  }
  return asList(top.cpu).filter((p) => p && typeof p === "object");
}

export function dominantProcess(metrics, focus) {
  const pool = selectProcessPool(metrics, focus);
  if (!pool || !pool.length) return null;
  if (focus === "gpu") {
    const withCompute = pool.filter((p) => procGpu(p) != null);
    if (!withCompute.length) return null;
    const top = [...withCompute].sort((a, b) => (procGpu(b) || 0) - (procGpu(a) || 0))[0];
    return {
      name: procName(top),
      pid: top.pid,
      cpu: procCpu(top),
      memory: procMem(top),
      gpu: procGpu(top),
      io: procIo(top),
      load: procGpu(top) || 0,
    };
  }
  const key = (proc) => {
    if (focus === "ram") return procMem(proc) || 0;
    if (focus === "disk" || focus === "network") return procIo(proc) || 0;
    return procCpu(proc) || 0;
  };
  const top = [...pool].sort((a, b) => key(b) - key(a))[0];
  return {
    name: procName(top),
    pid: top.pid,
    cpu: procCpu(top),
    memory: procMem(top),
    gpu: procGpu(top),
    io: procIo(top),
    load: key(top),
  };
}

function processStressScore(dom, focus) {
  if (!dom) return null;
  const cpuS = bandScore(dom.cpu, CPU_WARN, CPU_CRIT);
  const memS = bandScore(dom.memory, RAM_WARN, RAM_CRIT);
  const gpuS = bandScore(dom.gpu, GPU_WARN, GPU_CRIT);
  if (focus === "ram") return memS ?? cpuS;
  if (focus === "gpu") return gpuS ?? cpuS;
  if (focus === "disk" || focus === "network") {
    const scores = [cpuS, memS].filter((s) => s != null);
    if (scores.length) return Math.max(...scores);
    return (dom.io || 0) > 0 ? 70 : null;
  }
  const scores = [cpuS, memS].filter((s) => s != null);
  return scores.length ? Math.max(...scores) : null;
}

export function pearson(xs, ys) {
  const n = xs.length;
  if (n < MIN_CORR_SAMPLES || n !== ys.length) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let numSum = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i += 1) {
    numSum += (xs[i] - mx) * (ys[i] - my);
    dx += (xs[i] - mx) ** 2;
    dy += (ys[i] - my) ** 2;
  }
  if (dx <= 0 || dy <= 0) return null;
  return Math.round((numSum / Math.sqrt(dx * dy)) * 1000) / 1000;
}

export function correlationStrength(value) {
  if (value == null) return null;
  const mag = Math.abs(value);
  if (mag < CORR_WEAK) return "weak";
  if (mag <= CORR_STRONG) return "moderate";
  return "strong";
}

function seriesFromHistory(samples, focus) {
  const sysVals = [];
  const procVals = [];
  for (const sample of samples || []) {
    const payload = parseSamplePayload(sample);
    const metrics = payload.cpu || payload.top_processes ? payload : sample;
    let sysV;
    if (focus === "ram") sysV = num(metrics?.memory?.usage_percent) ?? num(sample.memory_usage_percent);
    else if (focus === "gpu") {
      sysV = num(primaryGpu(metrics).gpu_utilization_percent) ?? num(sample.gpu_utilization_percent);
    } else if (focus === "disk") sysV = maxDiskBusy(metrics) ?? num(sample.io_busy_percent);
    else if (focus === "network") sysV = maxNicUtil(metrics) ?? num(sample.nic_utilization_percent);
    else sysV = num(metrics?.cpu?.usage_percent) ?? num(sample.cpu_usage_percent);
    const src = metrics?.top_processes ? metrics : payload;
    const dom = dominantProcess(src, focus);
    let procV;
    if (focus === "ram") procV = dom?.memory;
    else if (focus === "gpu") procV = dom?.gpu;
    else if (focus === "disk" || focus === "network") procV = dom?.io;
    else procV = dom?.cpu;
    if (sysV == null || procV == null) continue;
    sysVals.push(sysV);
    procVals.push(procV);
  }
  return { system: sysVals, process: procVals };
}

function processLeads(sysVals, procVals) {
  if (sysVals.length < MIN_CORR_SAMPLES) return false;
  const mid = Math.floor(sysVals.length / 2);
  const procFirst = procVals[mid] - procVals[0];
  const sysSecond = sysVals[sysVals.length - 1] - sysVals[mid];
  return procFirst > 0 && sysSecond > 0 && procFirst >= sysVals[0] * 0.05;
}

function significantProcess(dom, processScore, contribution) {
  if (!dom) return false;
  if (contribution != null && contribution >= CONTRIBUTION_MEANINGFUL) return true;
  if (processScore != null && processScore >= PROCESS_SEVERITY_SIGNIFICANT) return true;
  if ((dom.load || 0) >= PROCESS_SIGNIFICANT_LOAD) return true;
  return false;
}

export function classifyStressSource({
  infraScore,
  processScore,
  contribution,
  correlation,
  processTelemetryPresent,
  dominant,
  stressed,
  sampleCount,
  pressureHigh,
}) {
  // Do not compare processScore vs infraScore — they are independent severities.
  if (!processTelemetryPresent) return "INSUFFICIENT_EVIDENCE";
  if (infraScore == null && processScore == null) return "INSUFFICIENT_EVIDENCE";

  const hasDom = dominant != null;
  const contribOk = contribution != null && contribution >= CONTRIBUTION_MEANINGFUL;
  const contribStrong = contribution != null && contribution >= CONTRIBUTION_STRONG;
  const procSevOk =
    (processScore != null && processScore >= PROCESS_SEVERITY_SIGNIFICANT) ||
    (hasDom && (dominant.load || 0) >= PROCESS_SIGNIFICANT_LOAD);
  const corrModerateOrBetter = correlation != null && Math.abs(correlation) >= CORR_WEAK;
  const corrWeak = correlation != null && Math.abs(correlation) < CORR_WEAK;
  const multiInfra = (stressed || []).length >= 2;
  const temporalSupport =
    correlation == null || corrModerateOrBetter || contribStrong;
  const processCase = hasDom && contribOk && procSevOk && temporalSupport;

  if (processCase && multiInfra && pressureHigh) return "MIXED";
  if (processCase) return "PROCESS_ORIGINATED";
  if (pressureHigh && !contribOk) return "INFRASTRUCTURE_ORIGINATED";
  if (pressureHigh && contribOk && multiInfra) return "MIXED";
  if (pressureHigh && contribOk && corrWeak && !contribStrong) return "MIXED";
  if (pressureHigh) return "INFRASTRUCTURE_ORIGINATED";
  if (sampleCount < MIN_CORR_SAMPLES && !processCase) return "INSUFFICIENT_EVIDENCE";
  return "INSUFFICIENT_EVIDENCE";
}

function explanation(kind, dom, correlation, { sysFocus, procFocus, focus, contributionPct } = {}) {
  const name = dom?.name;
  const strength = correlationStrength(correlation);
  let focusLabel = focus === "cpu" ? "CPU" : String(focus || "CPU").toUpperCase();
  if (focus === "gpu") focusLabel = "GPU";
  const sysTxt = sysFocus != null ? `${sysFocus}%` : "unknown";
  const procTxt =
    focus === "gpu" && procFocus != null
      ? `${procFocus}% compute`
      : procFocus != null
        ? `${procFocus}%`
        : "unknown";

  if (kind === "PROCESS_ORIGINATED") {
    const who = name || "The dominant process";
    let line = `${who} is the dominant ${focusLabel} consumer at ${procTxt}. System ${focusLabel} utilization is ${sysTxt}.`;
    if (contributionPct != null) {
      line += ` Process contribution is approximately ${contributionPct}% of observed ${focusLabel} utilization.`;
    }
    if (correlation != null && strength) {
      line += ` Process/system ${focusLabel} correlation is ${strength} (${correlation}). The evidence indicates significant process-level contribution to the observed ${focusLabel} stress. Correlation alone does not establish causation.`;
    } else {
      line +=
        " Historical correlation is unavailable; the live snapshot indicates significant process-level contribution, not proven causation.";
    }
    return line;
  }
  if (kind === "INFRASTRUCTURE_ORIGINATED") {
    return "No individual process sufficiently explains the observed infrastructure load; evidence indicates infrastructure-level stress. Correlation indicates co-movement, not causation.";
  }
  if (kind === "MIXED") {
    const extra =
      correlation != null && strength ? ` Process/system correlation is ${strength} (${correlation}).` : "";
    return `Both infrastructure-level resource pressure and process-level consumption are present. The evidence indicates mixed stress.${extra} Correlation indicates co-movement, not causation.`;
  }
  return "Insufficient evidence to classify infrastructure vs process stress.";
}

export function analyzeStressSource({ metrics = {}, samples = [], fault = null } = {}) {
  const focus = focusFromFault(fault);
  const infra = infrastructureComponents(metrics);
  const pool = selectProcessPool(metrics, focus);
  const processTelemetryPresent = Boolean(metrics?.top_processes) && typeof metrics.top_processes === "object";
  const dom = pool && pool.length ? dominantProcess(metrics, focus) : null;
  const pScore = processStressScore(dom, focus);
  const sysFocus = {
    cpu: infra.parts.cpu.value,
    ram: infra.parts.ram.value,
    gpu: infra.parts.gpu.value,
    disk: infra.parts.disk.value,
    network: infra.parts.network.value,
  }[focus];
  let procFocus = null;
  if (dom) {
    procFocus = { cpu: dom.cpu, ram: dom.memory, gpu: dom.gpu, disk: dom.io, network: dom.io }[focus];
  }
  let share = null;
  let contributionPct = null;
  if (sysFocus && sysFocus > 0 && procFocus != null) {
    share = Math.round(Math.min(procFocus / sysFocus, 1) * 1000) / 1000;
    contributionPct = Math.round(share * 1000) / 10;
  }
  const series = seriesFromHistory(samples, focus);
  const corr = pearson(series.system, series.process);
  const strength = correlationStrength(corr);
  const leads = corr != null ? processLeads(series.system, series.process) : false;
  const kind = classifyStressSource({
    infraScore: infra.infrastructure_score,
    processScore: pScore,
    contribution: share,
    correlation: corr,
    processTelemetryPresent,
    dominant: dom,
    stressed: infra.stressed,
    sampleCount: series.system.length,
    pressureHigh: Boolean(infra.pressure_high),
  });

  const evidence = [];
  if (infra.infrastructure_score != null) {
    evidence.push(
      `Infrastructure Stress ${infra.infrastructure_score}/100 (independent severity of resource pressure; not a share of Process Stress).`
    );
  }
  if (pScore != null) {
    evidence.push(
      `Process Stress ${Math.round(pScore * 10) / 10}/100 (independent severity of process consumption; scores need not sum to 100).`
    );
  }
  if (dom) {
    const bits = [];
    if (focus === "gpu" && dom.gpu != null) bits.push(`${dom.gpu}% compute`);
    else {
      if (dom.cpu != null) bits.push(`CPU ${dom.cpu}%`);
      if (dom.memory != null) bits.push(`memory ${dom.memory}%`);
    }
    evidence.push(
      focus === "gpu" && dom.gpu != null
        ? `${dom.name} is the dominant GPU consumer at ${dom.gpu}% compute.`
        : `${dom.name} is the dominant ${focus} consumer (${bits.join(", ") || "top ranked"}).`
    );
    if (contributionPct != null && sysFocus != null) {
      evidence.push(
        `Process Contribution ≈ ${contributionPct}% of observed ${focus} utilization (process ${procFocus} / system ${sysFocus}%).`
      );
    }
  } else if (processTelemetryPresent) {
    if (focus === "gpu") {
      evidence.push("Per-process GPU attribution is insufficient to identify a dominant process.");
    } else {
      evidence.push("Process list is present but no individual process dominates the load.");
    }
  } else {
    evidence.push("Process telemetry is missing.");
  }
  if (corr != null && strength) {
    evidence.push(
      `Process/system ${focus} correlation is ${strength} (${corr}). Correlation indicates co-movement, not causation.`
    );
  } else if (samples.length) {
    evidence.push("Historical samples were too few or incomplete to compute correlation.");
  }
  if (leads) {
    evidence.push("Process activity increased before system stress in this window (timing clue only).");
  }
  if (infra.stressed.length >= 2) {
    evidence.push(`Multiple infrastructure resources independently elevated: ${infra.stressed.join(", ")}.`);
  }

  const significant = significantProcess(dom, pScore, share);
  const out = {
    stress_source: kind,
    infrastructure_score: infra.infrastructure_score,
    process_score: pScore == null ? null : Math.round(pScore * 10) / 10,
    evidence,
    explanation: explanation(kind, dom, corr, {
      sysFocus,
      procFocus,
      focus,
      contributionPct,
    }),
    focus,
    disclaimer:
      "Infrastructure Stress and Process Stress are independent severity scores (/100); they are not complementary percentages and need not sum to 100. Process Contribution is the share of the affected resource attributable to the dominant process. Correlation indicates co-movement, not causation.",
  };
  if (significant && dom) {
    out.dominant_process = dom.name;
    if (dom.pid != null) out.dominant_pid = dom.pid;
  }
  if (sysFocus != null) {
    if (focus === "cpu") out.system_cpu = sysFocus;
    else out[`system_${focus}`] = sysFocus;
  }
  if (procFocus != null) {
    if (focus === "cpu") out.process_cpu = procFocus;
    else if (focus === "ram") out.process_memory = procFocus;
    else if (focus === "gpu") {
      out.process_gpu = procFocus;
      out.process_metric = procFocus;
    } else out.process_metric = procFocus;
  }
  if (corr != null) {
    out.correlation = corr;
    out.correlation_strength = strength;
  }
  if (infra.parts.ram.value != null) out.system_ram = infra.parts.ram.value;
  if (share != null) {
    out.process_share = share;
    out.process_contribution = contributionPct;
  }
  return out;
}

export function stressSourceLabel(kind) {
  if (kind === "PROCESS_ORIGINATED") return "Process";
  if (kind === "INFRASTRUCTURE_ORIGINATED") return "Infrastructure";
  if (kind === "MIXED") return "Mixed";
  return "Insufficient Evidence";
}

export function formatCorrelation(value, strength) {
  if (value == null) return "Insufficient data";
  const label = strength || correlationStrength(value);
  const pretty = label ? label.charAt(0).toUpperCase() + label.slice(1) : "";
  return pretty ? `${value} (${pretty})` : String(value);
}
