/**
 * Enterprise Hardware Monitoring Theme
 * Dark graphite / silicon palette with cyan trace accents
 */

export const theme = {
  /* Core surfaces */
  void: "#071426",
  graphite: "#0a1b31",
  graphiteMid: "#0d223d",
  graphiteLight: "#102944",
  panel: "rgba(16, 41, 68, 0.82)",
  panelSolid: "#102944",
  glass: "rgba(13, 34, 61, 0.72)",
  glassBorder: "rgba(29, 66, 96, 0.78)",
  glassHighlight: "rgba(255, 255, 255, 0.04)",

  /* Accents */
  cyan: "#00d9ff",
  cyanDim: "#0891b2",
  cyanGlow: "rgba(34, 211, 238, 0.35)",
  blue: "#22e3ff",
  blueDeep: "#0891b2",
  electricBlue: "#22e3ff",
  icyBlue: "#7dd3fc",
  trace: "rgba(34, 211, 238, 0.12)",

  /* Legacy aliases (used by services/charts) */
  snow: "#e2e8f0",
  navy: "#0c121c",
  shellNavy: "#0a1b31",
  shellMid: "#0a1b31",
  shellDeep: "#0d223d",
  shellSlate: "#102944",
  shellBorder: "rgba(29, 66, 96, 0.78)",
  cyanGlowLegacy: "#00d9ff",

  /* Status */
  healthy: "#10b981",
  healthyGlow: "rgba(16, 185, 129, 0.45)",
  warning: "#f59e0b",
  warningGlow: "rgba(245, 158, 11, 0.45)",
  critical: "#ef4444",
  criticalGlow: "rgba(239, 68, 68, 0.45)",
  unknown: "#64748b",

  /* Text */
  textPrimary: "#eaf6ff",
  textSecondary: "#9bb3c7",
  textMuted: "#64748b",
  textAccent: "#22e3ff",

  /* Gradients */
  headerGradient:
    "linear-gradient(180deg, rgba(7,20,38,0.98) 0%, rgba(16,41,68,0.95) 100%)",
  sidebarGradient:
    "linear-gradient(195deg, rgba(10,27,49,0.96) 0%, rgba(13,34,61,0.94) 100%)",
  mainGradient: "transparent",
  metallicBorder:
    "linear-gradient(135deg, rgba(34,211,238,0.35) 0%, rgba(100,116,139,0.15) 40%, rgba(34,211,238,0.25) 100%)",
  chipShine:
    "linear-gradient(145deg, rgba(255,255,255,0.06) 0%, transparent 45%, rgba(34,211,238,0.04) 100%)",

  /* Interactive */
  rowHover: "rgba(34, 211, 238, 0.06)",
  rowActiveBg: "rgba(34, 211, 238, 0.1)",
  rowActiveBorder: "#22d3ee",

  fonts: {
    sans: "'IBM Plex Sans', 'Inter', system-ui, sans-serif",
    display: "'Inter', 'IBM Plex Sans', system-ui, sans-serif",
    mono: "'JetBrains Mono', 'Fira Code', monospace",
  },
};

export const fonts = theme.fonts;

export const viz = {
  lineMajor: "#22d3ee",
  lineSecondary: "#38bdf8",
  grid: "rgba(34, 211, 238, 0.08)",
  tooltipBg: "rgba(10, 14, 20, 0.95)",
};

export const statusColors = {
  active: theme.critical,
  warning: theme.warning,
  resolved: theme.healthy,
  info: theme.cyan,
};
