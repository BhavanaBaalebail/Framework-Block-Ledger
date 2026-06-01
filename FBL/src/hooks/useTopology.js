/**
 * useTopology Hook
 * Manages topology/connectivity data and component selection
 */

import { useState, useMemo } from "react";
import {
  cpuLinks,
  gpuLinks,
  ramLinks,
  diskLinks,
  psuLinks,
  nicLinks,
  ioCtrlLinks,
  ManagementLinks,
} from "../data/topologyData";

export function useTopology() {
  const [activeComponent, setActiveComponent] = useState("CPU");

  const showingManagement = activeComponent === "Management";
  const showingIOCTRL = activeComponent === "IO Controller";
  const showingNIC = activeComponent === "NIC";
  const showingPSU = activeComponent === "PSU";
  const showingDISK = activeComponent === "DISK";
  const showingRAM = activeComponent === "RAM";
  const showingGPU = activeComponent === "GPU";
  const showingCPU =
    !showingManagement &&
    !showingIOCTRL &&
    !showingNIC &&
    !showingPSU &&
    !showingDISK &&
    !showingRAM &&
    !showingGPU;

  const links = useMemo(() => {
    if (showingManagement) return ManagementLinks;
    if (showingIOCTRL) return ioCtrlLinks;
    if (showingNIC) return nicLinks;
    if (showingPSU) return psuLinks;
    if (showingDISK) return diskLinks;
    if (showingRAM) return ramLinks;
    if (showingGPU) return gpuLinks;
    return cpuLinks;
  }, [showingManagement, showingIOCTRL, showingNIC, showingPSU, showingDISK, showingRAM, showingGPU]);

  const centerNode = useMemo(() => {
    if (showingManagement) {
      return { label: "Management", subtitle: "BMC / iLO / iDRAC" };
    }
    if (showingIOCTRL) {
      return { label: "IO Controller", subtitle: "Platform Controller Hub" };
    }
    if (showingNIC) {
      return { label: "NIC", subtitle: "Network Interface Card" };
    }
    if (showingPSU) {
      return { label: "PSU", subtitle: "Power Supply Unit" };
    }
    if (showingDISK) {
      return { label: "DISK", subtitle: "Storage SSD / NVMe / HDD" };
    }
    if (showingRAM) {
      return { label: "RAM", subtitle: "DDR5 / DDR4 Memory" };
    }
    if (showingGPU) {
      return { label: "GPU", subtitle: "Graphics Processing Unit" };
    }
    return { label: "CPU", subtitle: "Central Processing Unit" };
  }, [
    showingDISK,
    showingGPU,
    showingIOCTRL,
    showingManagement,
    showingNIC,
    showingPSU,
    showingRAM,
  ]);

  return {
    activeComponent,
    setActiveComponent,
    showingManagement,
    showingIOCTRL,
    showingNIC,
    showingPSU,
    showingDISK,
    showingRAM,
    showingGPU,
    showingCPU,
    links,
    centerNode,
  };
}
