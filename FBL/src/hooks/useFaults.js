/**
 * useFaults Hook
 * Manages fault detection data and filtering logic
 */

import { useState } from "react";
import { faultLogRows } from "../data/faultData";

export function useFaults() {
  const [activeFaultFilter, setActiveFaultFilter] = useState("All");
  const [faults, setFaults] = useState(faultLogRows);

  const filteredFaultRows =
    activeFaultFilter === "All"
      ? faults
      : faults.filter((row) => row.severity.toLowerCase() === activeFaultFilter.toLowerCase());

  return {
    faults,
    setFaults,
    activeFaultFilter,
    setActiveFaultFilter,
    filteredFaultRows,
  };
}
