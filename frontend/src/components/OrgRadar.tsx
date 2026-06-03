"use client";

import { useEffect, useRef, useCallback } from "react";
import * as d3 from "d3";
import { useTheme } from "@/contexts/ThemeContext";
import type { OrgGraph, GraphNode, GraphEdge } from "@/lib/types";

const RISK_COLORS: Record<string, string> = {
  critical: "#ef4444",
  high:     "#f97316",
  medium:   "#eab308",
  low:      "#22c55e",
  none:     "#4f6ef7",
};

const NODE_RADIUS: Record<string, number> = {
  person:        10,
  codebase_area:  6,
  technology:     5,
  concept:        4,
};

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

interface Props {
  graph: OrgGraph;
  onNodeClick?: (node: GraphNode) => void;
}

export function OrgRadar({ graph, onNodeClick }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const simRef = useRef<d3.Simulation<GraphNode, GraphEdge> | null>(null);
  const { theme } = useTheme();

  const draw = useCallback(() => {
    if (!svgRef.current) return;
    const svg = d3.select<SVGSVGElement, unknown>(svgRef.current);

    const width  = svgRef.current.clientWidth  || 900;
    const height = svgRef.current.clientHeight || 600;

    svg.selectAll("*").remove();

    const nodeConcept  = cssVar("--node-concept");
    const edgeDefault  = cssVar("--edge-default");
    const textMuted    = theme === "dark" ? "#94a3b8" : "#64748b";
    const nodeBorder   = theme === "dark" ? "#2d3f58" : "#cbd5e1";

    const g = svg.append("g");

    svg.call(
      d3.zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.3, 3])
        .on("zoom", (e) => g.attr("transform", e.transform))
    );

    const nodes: GraphNode[] = graph.nodes.map((n) => ({ ...n }));
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));

    const links: GraphEdge[] = graph.edges
      .map((e) => ({
        ...e,
        source: nodeMap.get(typeof e.source === "string" ? e.source : (e.source as GraphNode).id) ?? e.source,
        target: nodeMap.get(typeof e.target === "string" ? e.target : (e.target as GraphNode).id) ?? e.target,
      }))
      .filter((e) => e.source && e.target);

    const sim = d3
      .forceSimulation<GraphNode>(nodes)
      .force("link",      d3.forceLink<GraphNode, GraphEdge>(links).id((d) => d.id).distance(80).strength(0.4))
      .force("charge",    d3.forceManyBody().strength(-200))
      .force("center",    d3.forceCenter(width / 2, height / 2))
      .force("collision", d3.forceCollide().radius((d) => NODE_RADIUS[(d as GraphNode).type] + 8));

    simRef.current = sim;

    const link = g
      .append("g")
      .selectAll<SVGLineElement, GraphEdge>("line")
      .data(links)
      .join("line")
      .attr("stroke",         (d) => (d.is_sole_owner ? "#ef4444" : edgeDefault))
      .attr("stroke-width",   (d) => (d.is_sole_owner ? 1.5 : 0.8))
      .attr("stroke-opacity", (d) => (d.is_sole_owner ? 0.8 : 0.5));

    const node = g
      .append("g")
      .selectAll<SVGGElement, GraphNode>("g")
      .data(nodes)
      .join("g")
      .attr("cursor", (d) => (d.type === "person" ? "pointer" : "default"))
      .call(
        d3.drag<SVGGElement, GraphNode>()
          .on("start", (event, d) => {
            if (!event.active) sim.alphaTarget(0.3).restart();
            d.fx = d.x; d.fy = d.y;
          })
          .on("drag",  (event, d) => { d.fx = event.x; d.fy = event.y; })
          .on("end",   (event, d) => {
            if (!event.active) sim.alphaTarget(0);
            d.fx = null; d.fy = null;
          })
      )
      .on("click", (_, d) => {
        if (d.type === "person" && onNodeClick) onNodeClick(d);
      });

    node
      .filter((d) => d.risk_level === "critical")
      .append("circle")
      .attr("r",            (d) => NODE_RADIUS[d.type] + 8)
      .attr("fill",         "none")
      .attr("stroke",       "#ef4444")
      .attr("stroke-width", 1)
      .attr("opacity",      0.4)
      .append("animate")
      .attr("attributeName", "r")
      .attr("values",        `${(d: GraphNode) => NODE_RADIUS[d.type] + 4};${(d: GraphNode) => NODE_RADIUS[d.type] + 14};${(d: GraphNode) => NODE_RADIUS[d.type] + 4}`)
      .attr("dur",           "2s")
      .attr("repeatCount",   "indefinite");

    node
      .append("circle")
      .attr("r",            (d) => NODE_RADIUS[d.type])
      .attr("fill", (d) => {
        if (d.type !== "person") return nodeConcept;
        return RISK_COLORS[d.risk_level ?? "none"];
      })
      .attr("stroke", (d) => {
        if (d.type !== "person") return nodeBorder;
        return RISK_COLORS[d.risk_level ?? "none"];
      })
      .attr("stroke-width",   1.5)
      .attr("fill-opacity",   (d) => (d.type === "person" ? 0.9 : 0.5));

    node
      .filter((d) => d.type === "person" && (d.sole_ownership_count ?? 0) > 0)
      .append("circle")
      .attr("r",            3)
      .attr("cx",           7)
      .attr("cy",           -7)
      .attr("fill",         "#ef4444")
      .attr("stroke",       cssVar("--bg"))
      .attr("stroke-width", 1.5);

    node
      .filter((d) => d.type === "person")
      .append("text")
      .attr("dy",              (d) => NODE_RADIUS[d.type] + 12)
      .attr("text-anchor",     "middle")
      .attr("font-size",       "10px")
      .attr("fill",            textMuted)
      .attr("pointer-events",  "none")
      .text((d) => d.label.split(" ")[0]);

    node.append("title").text((d) => {
      const parts = [d.label];
      if (d.team)                parts.push(`Team: ${d.team}`);
      if (d.risk_level)          parts.push(`Risk: ${d.risk_level.toUpperCase()}`);
      if (d.sole_ownership_count) parts.push(`Sole owner of ${d.sole_ownership_count} areas`);
      return parts.join("\n");
    });

    sim.on("tick", () => {
      link
        .attr("x1", (d) => (d.source as GraphNode).x ?? 0)
        .attr("y1", (d) => (d.source as GraphNode).y ?? 0)
        .attr("x2", (d) => (d.target as GraphNode).x ?? 0)
        .attr("y2", (d) => (d.target as GraphNode).y ?? 0);
      node.attr("transform", (d) => `translate(${d.x ?? 0},${d.y ?? 0})`);
    });
  }, [graph, onNodeClick, theme]);

  useEffect(() => {
    draw();
    return () => { simRef.current?.stop(); };
  }, [draw]);

  return (
    <div className="relative w-full h-full bg-[var(--bg)]">
      <svg ref={svgRef} className="w-full h-full" />

      <div className="absolute bottom-4 left-4 flex flex-col gap-1.5 bg-[var(--surface)]/90 backdrop-blur rounded-lg p-3 border border-[var(--border)]">
        <p className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-1">Risk level</p>
        {Object.entries(RISK_COLORS)
          .filter(([k]) => k !== "none")
          .map(([level, color]) => (
            <div key={level} className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
              <span className="text-[11px] text-[var(--text-muted)] capitalize">{level}</span>
            </div>
          ))}
        <hr className="border-[var(--border)] my-1" />
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
          <span className="text-[11px] text-[var(--text-muted)]">Sole owner</span>
        </div>
      </div>

      <div className="absolute top-4 left-4 bg-[var(--surface)]/90 backdrop-blur rounded-lg px-3 py-2 border border-[var(--border)]">
        <span className="text-xs text-[var(--text-muted)]">
          {graph.stats.total_people} people · {graph.stats.total_nodes} nodes · {graph.edges.length} connections
        </span>
      </div>
    </div>
  );
}
