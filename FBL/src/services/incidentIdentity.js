/**
 * Occurrence-scoped incident identity.
 *
 * Fault detector IDs (e.g. threshold-cpu-usage) are stable per metric, so a
 * later GPU fault must not share analysis history with a recovered CPU fault.
 * While a given fault.id remains in the live Active Fault Log it keeps the
 * same incidentId; when it leaves, the next appearance mints a new one.
 */

const liveIncidentByFaultId = new Map();

export function attachIncidentIdentity(faults = []) {
  const present = new Set();
  const out = (faults || []).map((fault) => {
    if (!fault?.id) return fault;
    present.add(fault.id);
    if (!liveIncidentByFaultId.has(fault.id)) {
      const stamp = Date.now().toString(36);
      liveIncidentByFaultId.set(fault.id, `${fault.id}::${stamp}`);
    }
    return { ...fault, incidentId: liveIncidentByFaultId.get(fault.id) };
  });
  for (const id of [...liveIncidentByFaultId.keys()]) {
    if (!present.has(id)) liveIncidentByFaultId.delete(id);
  }
  return out;
}

export function getIncidentId(fault) {
  if (!fault) return null;
  return fault.incidentId || fault.id || fault.faultId || null;
}
