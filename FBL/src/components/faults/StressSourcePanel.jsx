/**
 * Compact Stress Source evidence for existing RCA / Incident Analysis.
 * Infrastructure Stress and Process Stress are independent /100 severity scores.
 * Process Contribution is a separate share (%) of the affected resource.
 */

import { StatusBadge } from "../ui/HardwareModule";
import { stressSourceLabel, formatCorrelation } from "../../recovery/stressSourceAnalysis";

const SURFACE = {
  border: "rgba(34, 211, 238, 0.14)",
  inner: "rgba(8, 12, 18, 0.85)",
};

function tone(kind) {
  if (kind === "PROCESS_ORIGINATED") return "warning";
  if (kind === "INFRASTRUCTURE_ORIGINATED") return "critical";
  if (kind === "MIXED") return "warning";
  return "info";
}

function scoreText(value) {
  return value == null ? "Insufficient data" : `${value}/100`;
}

function contributionText(stress) {
  if (stress.process_contribution != null) return `${stress.process_contribution}%`;
  if (stress.process_share != null) return `${Math.round(stress.process_share * 1000) / 10}%`;
  return null;
}

export function StressSourcePanel({ stress, compact = false }) {
  if (!stress) return null;
  const kind = stress.stress_source || "INSUFFICIENT_EVIDENCE";
  const contribution = contributionText(stress);

  return (
    <div
      className="rounded-md border px-3 py-2"
      style={{ borderColor: SURFACE.border, background: SURFACE.inner }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#38bdf8]">
          Stress Source
        </div>
        <StatusBadge status={tone(kind)} label={stressSourceLabel(kind)} showDot={false} />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <div>
          <div className="text-[10px] uppercase tracking-wide text-[#64748b]">Infrastructure Stress</div>
          <div className="mt-0.5 text-xs text-[#e2e8f0]">{scoreText(stress.infrastructure_score)}</div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wide text-[#64748b]">Process Stress</div>
          <div className="mt-0.5 text-xs text-[#e2e8f0]">{scoreText(stress.process_score)}</div>
        </div>
        {contribution != null ? (
          <div>
            <div className="text-[10px] uppercase tracking-wide text-[#64748b]">Process Contribution</div>
            <div className="mt-0.5 text-xs text-[#e2e8f0]">{contribution}</div>
          </div>
        ) : null}
        {stress.dominant_process ? (
          <div>
            <div className="text-[10px] uppercase tracking-wide text-[#64748b]">Dominant Process</div>
            <div className="mt-0.5 truncate text-xs text-[#e2e8f0]">{stress.dominant_process}</div>
          </div>
        ) : null}
        {stress.correlation != null ? (
          <div>
            <div className="text-[10px] uppercase tracking-wide text-[#64748b]">Correlation</div>
            <div className="mt-0.5 text-xs text-[#e2e8f0]">
              {formatCorrelation(stress.correlation, stress.correlation_strength)}
            </div>
          </div>
        ) : null}
      </div>
      {!compact && stress.explanation ? (
        <p className="mt-2 text-xs leading-relaxed text-[#94a3b8]">{stress.explanation}</p>
      ) : null}
      {!compact && Array.isArray(stress.evidence) && stress.evidence.length > 0 ? (
        <ul className="mt-2 space-y-1 text-[11px] text-[#cbd5e1]">
          {stress.evidence.slice(0, 5).map((line) => (
            <li key={line}>• {line}</li>
          ))}
        </ul>
      ) : null}
      {stress.disclaimer ? (
        <p className="mt-1 text-[10px] text-[#64748b]">{stress.disclaimer}</p>
      ) : null}
    </div>
  );
}
