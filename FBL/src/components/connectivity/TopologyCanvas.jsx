/**
 * TopologyCanvas Component
 * Renders the SVG-based topology/connectivity map visualization
 */

import {
  resolveLinkStrokeColor,
  getNodeStrokeColor,
  getNodeFill,
} from "../../utils/helpers";

export function TopologyCanvas({
  mapName,
  mapSubtitle,
  centerNode,
  links,
  showingCPU,
  showingRAM,
  componentHealth,
}) {
  const center = { x: 600, y: 360 };

  const strokeForLink = (linkId) =>
    resolveLinkStrokeColor(centerNode.label, linkId, componentHealth);

  const strokeForNode = (componentId) =>
    getNodeStrokeColor(componentId, componentHealth);

  const fillForNode = (componentId, variant = "peripheral") =>
    getNodeFill(componentId, componentHealth, variant);

  return (
    <section
      className="relative overflow-hidden rounded-xl border bg-white/95 p-6 shadow-lg backdrop-blur-sm"
      style={{
        borderColor: "rgba(11, 31, 94, 0.12)",
        boxShadow:
          "0 8px 32px rgba(0, 0, 128, 0.1), 0 2px 8px rgba(77, 159, 255, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
      }}
    >
      <div
        className="absolute left-0 right-0 top-0 h-1 rounded-t-xl"
        style={{
          background:
            "linear-gradient(90deg, #000080 0%, #4d9fff 50%, #000080 100%)",
          boxShadow: "0 0 12px rgba(77, 159, 255, 0.35)",
        }}
      />
      <div
        className="pointer-events-none absolute left-6 right-6 top-1 h-px opacity-70"
        style={{
          background:
            "linear-gradient(90deg, transparent, #7fb8ff, transparent)",
        }}
      />
      <div className="mx-auto max-w-[1200px] pt-1">
        <svg
          viewBox="0 0 1200 700"
          className="h-auto w-full"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <linearGradient
              id="peripheralCardGrad"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
              gradientUnits="objectBoundingBox"
            >
              <stop offset="0%" stopColor="#f8fbfd" />
              <stop offset="100%" stopColor="#dceeff" />
            </linearGradient>
            <linearGradient
              id="ifaceCardGrad"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
              gradientUnits="objectBoundingBox"
            >
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#eff6ff" />
            </linearGradient>
            <linearGradient
              id="centerNavyGrad"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
              gradientUnits="objectBoundingBox"
            >
              <stop offset="0%" stopColor="#000080" />
              <stop offset="100%" stopColor="#0b1f5e" />
            </linearGradient>
            <filter
              id="unifiedNodeShadow"
              x="-18%"
              y="-18%"
              width="136%"
              height="136%"
            >
              <feDropShadow
                dx="0"
                dy="2"
                stdDeviation="4"
                floodColor="#4d9fff"
                floodOpacity="0.18"
                result="glowDrop"
              />
              <feDropShadow
                in="SourceGraphic"
                dx="0"
                dy="5"
                stdDeviation="8"
                floodColor="#000080"
                floodOpacity="0.1"
                result="depthDrop"
              />
              <feMerge>
                <feMergeNode in="glowDrop" />
                <feMergeNode in="depthDrop" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter
              id="centerNodeStandard"
              x="-35%"
              y="-35%"
              width="170%"
              height="170%"
            >
              <feGaussianBlur in="SourceAlpha" stdDeviation="4" result="blur" />
              <feFlood floodColor="#4d9fff" floodOpacity="0.2" result="flood" />
              <feComposite
                in="flood"
                in2="blur"
                operator="in"
                result="glow"
              />
              <feMerge>
                <feMergeNode in="glow" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter
              id="centerNodeCpuHero"
              x="-55%"
              y="-55%"
              width="210%"
              height="210%"
            >
              <feGaussianBlur in="SourceAlpha" stdDeviation="7" result="blur" />
              <feFlood floodColor="#4d9fff" floodOpacity="0.45" result="flood" />
              <feComposite
                in="flood"
                in2="blur"
                operator="in"
                result="glow"
              />
              <feGaussianBlur in="glow" stdDeviation="10" result="glowSoft" />
              <feMerge>
                <feMergeNode in="glowSoft" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <text
            x="600"
            y="50"
            fill="#000080"
            fontSize="30"
            fontWeight="800"
            letterSpacing="2.2"
            textAnchor="middle"
          >
            {mapName} — CONNECTIVITY MAP
          </text>
          <text
            x="600"
            y="80"
            fill="#6d8196"
            fontSize="13"
            textAnchor="middle"
          >
            {mapSubtitle}
          </text>

          {links.map((node) => (
            <g key={`${node.id}-line`}>
              <line
                className="dash-flow"
                x1={node.nodeX}
                y1={node.nodeY}
                x2={node.ifaceX}
                y2={node.ifaceY}
                stroke={strokeForLink(node.id)}
                strokeWidth="2"
                strokeDasharray="8 6"
                strokeLinecap="round"
              />
              <line
                className="dash-flow"
                x1={node.ifaceX}
                y1={node.ifaceY}
                x2={center.x}
                y2={center.y}
                stroke={strokeForLink(node.id)}
                strokeWidth="2"
                strokeDasharray="8 6"
                strokeLinecap="round"
              />
            </g>
          ))}

          <rect
            x={center.x - 120}
            y={center.y - 55}
            width="240"
            height="110"
            rx="18"
            fill={fillForNode(centerNode.label, "center")}
            stroke={strokeForNode(centerNode.label)}
            strokeWidth={showingCPU ? 3 : 2.5}
            filter={
              showingCPU ? "url(#centerNodeCpuHero)" : "url(#centerNodeStandard)"
            }
          />
          <text
            x={center.x}
            y={center.y - 8}
            fill="#ffffff"
            fontSize="34"
            fontWeight="800"
            textAnchor="middle"
          >
            {centerNode.label}
          </text>
          <text
            x={center.x}
            y={center.y + 20}
            fill="#add8e6"
            fontSize="12"
            textAnchor="middle"
          >
            {centerNode.subtitle}
          </text>

          {links.map((node) => (
            <g key={`${node.id}-peripheral`}>
              <rect
                x={node.nodeX - 95}
                y={node.nodeY - 42}
                width="190"
                height="84"
                rx="12"
                fill={fillForNode(node.id)}
                stroke={strokeForNode(node.id)}
                strokeWidth="2"
                filter="url(#unifiedNodeShadow)"
              />
              <text
                x={node.nodeX}
                y={node.nodeY - 8}
                fill="#000080"
                fontSize="24"
                fontWeight="800"
                textAnchor="middle"
              >
                {node.title}
              </text>
              <text
                x={node.nodeX}
                y={node.nodeY + 16}
                fill="#6d8196"
                fontSize="12"
                textAnchor="middle"
              >
                {node.subtitle}
              </text>
            </g>
          ))}

          {links.map((node) => (
            <g key={`${node.id}-iface`}>
              <rect
                x={node.ifaceX - 105}
                y={node.ifaceY - 30}
                width="210"
                height="60"
                rx="10"
                fill="url(#ifaceCardGrad)"
                stroke={strokeForLink(node.id)}
                strokeWidth="2"
                filter="url(#unifiedNodeShadow)"
              />
              <text
                x={node.ifaceX}
                y={node.ifaceY - 9}
                fill="#000080"
                fontSize="13"
                fontWeight="800"
                textAnchor="middle"
              >
                {node.ifaceLabel}
              </text>
              <text
                x={node.ifaceX}
                y={node.ifaceY + 5}
                fill="#6d8196"
                fontSize="10"
                textAnchor="middle"
              >
                {node.ifaceSubtitle1 || node.ifaceSubtitle}
              </text>
              <text
                x={node.ifaceX}
                y={node.ifaceY + 18}
                fill="#2563eb"
                fontSize="10"
                fontWeight="800"
                textAnchor="middle"
              >
                {node.ifaceSubtitle2 || ""}
              </text>
            </g>
          ))}

          <text
            x="600"
            y="690"
            fill="#6d8196"
            fontSize="12"
            textAnchor="middle"
          >
            <tspan>
              - - - - Dotted Line = Physical Bus |{" "}
            </tspan>
            <tspan fill="#2563eb" fontWeight="700">
              Blue text
            </tspan>
            <tspan> = port / channel detail</tspan>
          </text>
        </svg>
      </div>

      <style>{`
        @keyframes dashFlow {
          to {
            stroke-dashoffset: -22;
          }
        }
        .dash-flow {
          animation: dashFlow 1.7s linear infinite;
        }
      `}</style>
    </section>
  );
}
