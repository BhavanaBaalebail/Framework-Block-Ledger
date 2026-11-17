/**
 * Lightweight Node check: GPU RCA must pick highest gpu_compute_percent.
 * Run: node tests/check_gpu_top_process.mjs
 */

function mapProcessRow(p) {
  if (!p || typeof p !== "object") return null;
  return {
    pid: p.pid ?? p.PID ?? null,
    name: p.process ?? p.name ?? p.command ?? null,
    cpu: p.cpu_percent ?? p["CPU%"] ?? p.cpu ?? null,
    memory: p.memory_percent ?? p["MEM%"] ?? p.memory ?? null,
    gpuCompute: p.gpu_compute_percent ?? p["GPU%"] ?? null,
    gpuMemory: p.gpu_memory_percent ?? null,
  };
}

function selectTopGpuComputeProcess(list) {
  if (!Array.isArray(list) || list.length === 0) return null;
  const ranked = list
    .map((p) => mapProcessRow(p))
    .filter((p) => p && p.gpuCompute != null && Number.isFinite(Number(p.gpuCompute)));
  if (!ranked.length) return null;
  ranked.sort((a, b) => Number(b.gpuCompute) - Number(a.gpuCompute));
  return ranked[0];
}

const list = [
  { pid: 2338, process: "Xorg", gpu_compute_percent: 28, cpu_percent: 49 },
  { pid: 9001, process: "glmark2", gpu_compute_percent: 68, cpu_percent: 8 },
];

const wrong = mapProcessRow(list[0]);
const right = selectTopGpuComputeProcess(list);

if (wrong.name !== "Xorg") throw new Error("fixture order broken");
if (!right || right.name !== "glmark2" || Number(right.gpuCompute) !== 68) {
  throw new Error(`expected glmark2@68, got ${JSON.stringify(right)}`);
}
if (selectTopGpuComputeProcess([{ pid: 1, process: "Xorg", gpu_memory_mb: 200 }]) !== null) {
  throw new Error("expected null when compute % missing");
}
console.log("ok: selectTopGpuComputeProcess prefers glmark2 over Xorg");
