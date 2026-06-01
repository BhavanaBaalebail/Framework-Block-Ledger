/**
 * Fault Modal Component
 * Displays detailed fault information and recovery action plans
 */

import { faultActionPlans, resolvedLogEntries } from "../../data/faultData";

export function FaultModal({ fault, onClose }) {
  if (!fault) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      style={{ backdropFilter: "blur(4px)" }}
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-[900px] overflow-y-auto rounded-2xl border p-6"
        style={{
          backgroundColor: "#0a0f2e",
          border: "1px solid #1a3a7a",
          animation: "modalFadeIn 220ms ease-out",
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-white">
              Fault Detail Console
            </h2>
            <p className="mt-1 text-sm text-[#95a7c7]">
              {fault.component} fault entry opened from Active Fault Log
            </p>
          </div>
          <button
            type="button"
            className="text-3xl leading-none text-white transition-opacity hover:opacity-80"
            onClick={onClose}
            aria-label="Close fault details modal"
          >
            ×
          </button>
        </div>

        {faultActionPlans[fault.component] ? (
          <div className="space-y-6">
            <RecoveryActionPlans fault={fault} />
            <SelfHealingPipeline fault={fault} />
          </div>
        ) : (
          <ResolvedFaultEntry fault={fault} />
        )}

        <style>{`
          @keyframes modalFadeIn {
            from {
              opacity: 0;
              transform: translateY(8px) scale(0.985);
            }
            to {
              opacity: 1;
              transform: translateY(0) scale(1);
            }
          }
        `}</style>
      </div>
    </div>
  );
}

function RecoveryActionPlans({ fault }) {
  const plan = faultActionPlans[fault.component];

  return (
    <section>
      <h3 className="text-3xl font-bold text-white">Recovery Action Plans</h3>
      <p className="mt-1 text-sm text-[#95a7c7]">
        Prioritized remediation steps for active and recent faults
      </p>

      <article
        className="mt-4 rounded-xl border p-4"
        style={{
          backgroundColor: "#0f1e45",
          borderColor: "#1a3a7a",
          borderLeft: `4px solid ${fault.componentDot}`,
        }}
      >
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: fault.componentDot }}
              />
              <span className="text-lg font-bold text-white">
                {fault.component}
              </span>
              <span className="text-xs text-[#95a7c7]">
                {plan.interfaceSubtitle}
              </span>
            </div>
            <h4 className="mt-2 text-base font-bold text-white">
              {plan.title}
            </h4>
          </div>
          <span
            className="rounded-full px-3 py-1 text-xs font-bold text-white"
            style={{ backgroundColor: plan.priorityColor }}
          >
            {plan.priority}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
          <div className="md:col-span-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#95a7c7]">
              Recovery Steps
            </div>
            <ol className="mt-2 list-decimal space-y-1 pl-4 text-sm text-white">
              {plan.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <div className="mt-3 text-xs italic text-[#95a7c7]">
              Est. Resolution: {plan.estResolution}
            </div>
          </div>
          <div className="md:col-span-2">
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#95a7c7]">
              Affected Connectivity
            </div>
            <p className="mt-2 text-sm text-[#4d9fff]">{plan.connectivity}</p>
            <div className="mt-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#95a7c7]">
              Impact Scope
            </div>
            <p
              className="mt-2 text-sm italic"
              style={{ color: plan.impactTone }}
            >
              {plan.impact}
            </p>
          </div>
        </div>
      </article>
    </section>
  );
}

function SelfHealingPipeline({ fault }) {
  const plan = faultActionPlans[fault.component];

  return (
    <section>
      <h3 className="text-3xl font-bold text-white">
        Self-Healing Action Pipeline
      </h3>
      <p className="mt-1 text-sm text-[#95a7c7]">
        Automated remediation steps triggered when {fault.component} ↔️ CPU
        connectivity fault is detected
      </p>

      <div className="mt-4 space-y-3">
        {plan.selfHealingPhases.map((phase) => (
          <article
            key={`${phase.component}-${phase.interfaceLabel}`}
            className="rounded-xl border p-4"
            style={{
              backgroundColor: "#0f1e45",
              borderColor: "#1a3a7a",
              borderLeft: `3px solid ${phase.borderColor}`,
            }}
          >
            <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: phase.borderColor }}
                  />
                  <span className="text-sm font-bold text-white">
                    {phase.component}
                  </span>
                  <span className="text-xs text-[#95a7c7]">
                    {phase.interfaceLabel}
                  </span>
                </div>
                <h4 className="mt-2 text-base italic font-bold text-white">
                  {phase.title}
                </h4>
              </div>
              <span
                className="rounded-full px-3 py-1 text-xs font-bold text-white"
                style={{ backgroundColor: phase.statusBg }}
              >
                {phase.status}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
              <div className="md:col-span-3">
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#95a7c7]">
                  Self-Healing Steps
                </div>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-sm text-white">
                  {phase.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <div className="mt-3 text-xs italic text-[#95a7c7]">
                  Auto-Resolution: {phase.autoResolution}
                </div>
              </div>
              <div className="md:col-span-2">
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#95a7c7]">
                  Affected Connectivity
                </div>
                <p className="mt-2 text-sm text-[#4d9fff]">
                  {phase.connectivity}
                </p>
                <div className="mt-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#95a7c7]">
                  Impact Scope
                </div>
                <p className="mt-2 text-sm italic text-[#ff8c00]">
                  {phase.impact}
                </p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function ResolvedFaultEntry({ fault }) {
  const entry = resolvedLogEntries[fault.component];

  return (
    <section>
      <h3 className="text-3xl font-bold text-white">Resolved Fault Log Entry</h3>
      <p className="mt-1 text-sm text-[#95a7c7]">
        Read-only status record; no remediation action required.
      </p>
      <article
        className="mt-4 rounded-xl border p-4"
        style={{ backgroundColor: "#0f1e45", borderColor: "#1a3a7a" }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h4 className="text-lg font-bold text-white">
              {entry?.title || "Resolved Entry"}
            </h4>
            <p className="mt-1 text-sm text-[#d8e6ff]">
              {entry?.summary || fault.faultDescription}
            </p>
          </div>
          <span className="rounded-full bg-[#00c853] px-3 py-1 text-xs font-bold text-white">
            {entry?.status || "RESOLVED"}
          </span>
        </div>
        <p className="mt-3 text-sm text-[#95a7c7]">
          Detected: {entry?.detected || fault.detected}
        </p>
        <p className="mt-2 text-sm italic text-[#95a7c7]">
          {entry?.details ||
            "Telemetry confirms system recovered and remains stable."}
        </p>
      </article>
    </section>
  );
}
