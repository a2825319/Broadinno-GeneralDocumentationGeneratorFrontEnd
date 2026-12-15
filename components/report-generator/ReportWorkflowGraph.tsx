"use client";

import { useMemo } from "react";
import {
  Background, BaseEdge, Controls, Handle, MarkerType, Position, ReactFlow,
  type Edge, type EdgeProps, type Node, type NodeProps,
} from "@xyflow/react";

export type ReportWorkflowKind = "outline" | "docx";

type WorkflowNodeData = {
  label: string;
  nodeId: string;
  kind: "step" | "decision";
  usesLlm: boolean;
  visited: boolean;
  failed: boolean;
  last: boolean;
  visitCount: number;
  sourcePorts: WorkflowPort[];
  targetPorts: WorkflowPort[];
};
type WorkflowFlowNode = Node<WorkflowNodeData, "workflow">;
type NodeDefinition = { id: string; label: string; x: number; y: number; usesLlm?: boolean };
type DecisionDefinition = NodeDefinition & { source: string; targets: string[] };
const PORTS = {
  top: { position: Position.Top },
  "top-left": { position: Position.Top, style: { left: "25%" } },
  "top-right": { position: Position.Top, style: { left: "75%" } },
  bottom: { position: Position.Bottom },
  "bottom-left": { position: Position.Bottom, style: { left: "25%" } },
  "bottom-right": { position: Position.Bottom, style: { left: "75%" } },
  "left-upper": { position: Position.Left, style: { top: "25%" } },
  "left-middle": { position: Position.Left, style: { top: "50%" } },
  "left-lower": { position: Position.Left, style: { top: "75%" } },
  "right-upper": { position: Position.Right, style: { top: "25%" } },
  "right-middle": { position: Position.Right, style: { top: "50%" } },
  "right-lower": { position: Position.Right, style: { top: "75%" } },
} as const;
type WorkflowPort = keyof typeof PORTS;
type EdgeDefinition = {
  source: string;
  target: string;
  label?: string;
  sourcePort?: WorkflowPort;
  targetPort?: WorkflowPort;
  laneX?: number;
};
type RoutedWorkflowEdge = Edge<{ laneX: number; label?: string }, "routed">;

const OUTLINE_NODES: NodeDefinition[] = [
  { id: "load_context", label: "載入對話與範本", x: 600, y: 0 },
  { id: "classify_question", label: "理解需求、意圖與資料來源", x: 600, y: 120, usesLlm: true },
  { id: "answer_question", label: "回答使用者問題", x: 0, y: 400, usesLlm: true },
  { id: "assess_readiness", label: "判斷大綱資訊是否足夠", x: 600, y: 400, usesLlm: true },
  { id: "resolve_source_mode", label: "套用來源分類結果；keep 沿用原設定", x: 600, y: 660 },
  { id: "route_open_sample", label: "選案與必要來源檢查", x: 600, y: 790, usesLlm: true },
  { id: "clarify", label: "追問缺少的決策或資料", x: 1100, y: 1040 },
  { id: "classified", label: "規劃用途並產生統一大綱", x: 600, y: 1040, usesLlm: true },
];

const OUTLINE_DECISIONS: DecisionDefinition[] = [
  { id: "intent_decision", label: "需求意圖？", x: 620, y: 240, source: "classify_question", targets: ["answer_question", "assess_readiness"] },
  { id: "readiness_decision", label: "資訊足夠？", x: 620, y: 510, source: "assess_readiness", targets: ["clarify", "resolve_source_mode"] },
  { id: "source_decision", label: "必要來源足夠？", x: 620, y: 900, source: "route_open_sample", targets: ["clarify", "classified"] },
];

const OUTLINE_EDGES: EdgeDefinition[] = [
  { source: "load_context", target: "classify_question" },
  { source: "classify_question", target: "intent_decision" },
  { source: "intent_decision", target: "answer_question", label: "詢問／非文件", sourcePort: "left-middle", targetPort: "right-middle", laneX: 350 },
  { source: "intent_decision", target: "assess_readiness", label: "建立／修改" },
  { source: "assess_readiness", target: "readiness_decision" },
  { source: "readiness_decision", target: "clarify", label: "FALSE", sourcePort: "right-middle", targetPort: "left-upper", laneX: 1000 },
  { source: "readiness_decision", target: "resolve_source_mode", label: "TRUE" },
  { source: "resolve_source_mode", target: "route_open_sample" },
  { source: "route_open_sample", target: "source_decision" },
  { source: "source_decision", target: "clarify", label: "FALSE", sourcePort: "right-middle", targetPort: "left-lower", laneX: 1040 },
  { source: "source_decision", target: "classified", label: "TRUE" },
];

const DOCX_NODES: NodeDefinition[] = [
  { id: "load_thread", label: "讀取對話與大綱", x: 780, y: 0 },
  { id: "validate_sources", label: "檢查必要資料", x: 780, y: 120 },
  { id: "prepare_docx", label: "準備 DOCX 內容", x: 780, y: 240 },
  { id: "list_document_samples", label: "查詢候選案例 metadata", x: 0, y: 470 },
  { id: "decide_sample_lookup", label: "比對候選案例與大綱", x: 0, y: 720, usesLlm: true },
  { id: "read_document_sample", label: "讀取完整案例 JSON", x: 370, y: 970 },
  { id: "export_plan", label: "匯出目前規劃進度", x: 1600, y: 470 },
  { id: "draft_from_json", label: "依案例 JSON 逐章撰寫", x: 370, y: 1230, usesLlm: true },
  { id: "draft_from_outline", label: "依大綱與需求撰寫", x: 780, y: 1230, usesLlm: true },
  { id: "draft_from_user_data", label: "聊天資料優先，JSON 補充撰寫", x: 1190, y: 1230, usesLlm: true },
  { id: "render_docx", label: "編排 Word 文件", x: 780, y: 1490 },
  { id: "save_docx", label: "完成 DOCX", x: 780, y: 1600 },
];

const DOCX_DECISIONS: DecisionDefinition[] = [
  { id: "content_source_decision", label: "依大綱與來源設定分流？", x: 800, y: 350, source: "prepare_docx", targets: ["list_document_samples", "read_document_sample", "draft_from_outline", "export_plan"] },
  { id: "metadata_decision", label: "有候選案例？", x: 20, y: 580, source: "list_document_samples", targets: ["decide_sample_lookup", "draft_from_outline", "draft_from_user_data"] },
  { id: "lookup_decision", label: "選中可用案例？", x: 20, y: 830, source: "decide_sample_lookup", targets: ["read_document_sample", "draft_from_outline", "draft_from_user_data"] },
  { id: "sample_decision", label: "案例資料與來源模式？", x: 390, y: 1080, source: "read_document_sample", targets: ["draft_from_json", "draft_from_outline", "draft_from_user_data"] },
];

const DOCX_EDGES: EdgeDefinition[] = [
  { source: "load_thread", target: "validate_sources" },
  { source: "validate_sources", target: "prepare_docx" },
  { source: "prepare_docx", target: "content_source_decision" },
  { source: "content_source_decision", target: "list_document_samples", label: "查詢可用案例", sourcePort: "left-upper", targetPort: "right-middle", laneX: 270 },
  { source: "content_source_decision", target: "read_document_sample", label: "沿用已選案例", sourcePort: "left-lower", targetPort: "right-upper", laneX: 625 },
  { source: "content_source_decision", target: "draft_from_outline", label: "依大綱" },
  { source: "content_source_decision", target: "export_plan", label: "尚無大綱", sourcePort: "right-lower", targetPort: "left-middle", laneX: 1450 },
  { source: "list_document_samples", target: "metadata_decision" },
  { source: "metadata_decision", target: "decide_sample_lookup", label: "TRUE" },
  { source: "metadata_decision", target: "draft_from_outline", label: "無案例：依大綱", sourcePort: "right-middle", targetPort: "left-upper", laneX: 665 },
  { source: "metadata_decision", target: "draft_from_user_data", label: "無案例：聊天優先", sourcePort: "right-lower", targetPort: "left-upper", laneX: 1390 },
  { source: "decide_sample_lookup", target: "lookup_decision" },
  { source: "lookup_decision", target: "read_document_sample", label: "TRUE", sourcePort: "right-middle", targetPort: "left-middle", laneX: 300 },
  { source: "lookup_decision", target: "draft_from_outline", label: "未選中：依大綱", sourcePort: "right-lower", targetPort: "left-middle", laneX: 705 },
  { source: "lookup_decision", target: "draft_from_user_data", label: "未選中：聊天優先", sourcePort: "right-middle", targetPort: "left-middle", laneX: 1430 },
  { source: "read_document_sample", target: "sample_decision" },
  { source: "sample_decision", target: "draft_from_json", label: "JSON 撰寫" },
  { source: "sample_decision", target: "draft_from_outline", label: "案例不可用", sourcePort: "right-middle", targetPort: "left-lower", laneX: 745 },
  { source: "sample_decision", target: "draft_from_user_data", label: "聊天優先，JSON 可補充", sourcePort: "right-lower", targetPort: "left-lower", laneX: 1510 },
  { source: "draft_from_json", target: "render_docx", targetPort: "top-left" },
  { source: "draft_from_outline", target: "render_docx" },
  { source: "draft_from_user_data", target: "render_docx", targetPort: "top-right" },
  { source: "export_plan", target: "render_docx", sourcePort: "right-middle", targetPort: "right-lower", laneX: 1870 },
  { source: "render_docx", target: "save_docx" },
];

function WorkflowHandles({ data }: { data: WorkflowNodeData }) {
  return <>
    {data.targetPorts.map((port) => {
      const config = PORTS[port];
      return <Handle
        key={`${port}-in`}
        id={`${port}-in`}
        type="target"
        position={config.position}
        style={"style" in config ? config.style : undefined}
        isConnectable={false}
        className="!invisible"
      />;
    })}
    {data.sourcePorts.map((port) => {
      const config = PORTS[port];
      return <Handle
        key={`${port}-out`}
        id={`${port}-out`}
        type="source"
        position={config.position}
        style={"style" in config ? config.style : undefined}
        isConnectable={false}
        className="!invisible"
      />;
    })}
  </>;
}

function RoutedEdge({ sourceX, sourceY, targetX, targetY, data, markerEnd, style, labelStyle, labelBgStyle }: EdgeProps<RoutedWorkflowEdge>) {
  const laneX = data?.laneX ?? (sourceX + targetX) / 2;
  const horizontalDirection = Math.sign(laneX - sourceX) || 1;
  const targetDirection = Math.sign(targetX - laneX) || 1;
  const verticalDirection = Math.sign(targetY - sourceY) || 1;
  const corner = Math.min(10, Math.abs(laneX - sourceX) / 2, Math.abs(targetX - laneX) / 2, Math.abs(targetY - sourceY) / 2);
  const path = [
    `M ${sourceX} ${sourceY}`,
    `L ${laneX - horizontalDirection * corner} ${sourceY}`,
    `Q ${laneX} ${sourceY} ${laneX} ${sourceY + verticalDirection * corner}`,
    `L ${laneX} ${targetY - verticalDirection * corner}`,
    `Q ${laneX} ${targetY} ${laneX + targetDirection * corner} ${targetY}`,
    `L ${targetX} ${targetY}`,
  ].join(" ");
  const shortExit = Math.abs(laneX - sourceX) < 110;
  const labelX = shortExit ? laneX + horizontalDirection * 55 : (sourceX + laneX) / 2;
  const labelY = shortExit ? (sourceY + targetY) / 2 : sourceY - 16;
  return <BaseEdge
    path={path}
    markerEnd={markerEnd}
    style={style}
    label={data?.label}
    labelX={labelX}
    labelY={labelY}
    labelStyle={labelStyle}
    labelBgStyle={labelBgStyle}
    labelBgPadding={[5, 3]}
  />;
}

function WorkflowNode({ data }: NodeProps<WorkflowFlowNode>) {
  if (data.kind === "decision") {
    const color = data.failed ? "#dc2626" : data.visited ? "#16a34a" : "#94a3b8";
    return <div className="relative flex h-[90px] w-[180px] items-center justify-center text-center">
      <WorkflowHandles data={data} />
      <svg aria-hidden="true" viewBox="0 0 180 90" className={`absolute inset-0 h-full w-full ${data.failed ? "report-workflow-diamond--failed" : data.visited ? "report-workflow-diamond--visited" : ""}`}>
        <polygon points="90,2 178,45 90,88 2,45" fill={data.failed ? "#fef2f2" : data.visited ? "#ecfdf5" : "#f8fafc"} stroke={color} strokeWidth={data.visited || data.failed ? 3 : 2} />
      </svg>
      <span className={`relative z-10 max-w-[115px] text-xs font-bold leading-tight ${data.failed ? "text-red-900" : data.visited ? "text-emerald-900" : "text-slate-600"}`}>{data.label}</span>
      {data.visitCount > 1 ? <span className="absolute -right-2 -top-2 z-20 rounded-full bg-emerald-700 px-1.5 py-0.5 text-[10px] font-bold text-white">×{data.visitCount}</span> : null}
    </div>;
  }
  return <div className={`report-workflow-node relative w-[220px] rounded-xl border-2 px-3 py-2 text-center shadow-sm ${data.failed ? "report-workflow-node--failed border-red-600 bg-red-50 text-red-950 dark:border-red-400 dark:bg-red-950 dark:text-red-50" : data.visited ? "report-workflow-node--visited border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950 dark:text-emerald-50" : "border-slate-300 bg-slate-50 text-slate-600 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300"} ${data.last ? "report-workflow-node--last" : ""}`}>
    <WorkflowHandles data={data} />
    {data.failed ? <span className="absolute -left-2 -top-2 rounded-full bg-red-700 px-1.5 py-0.5 text-[10px] font-bold text-white">停止</span> : null}
    {data.visitCount > 1 ? <span className={`absolute -right-2 -top-2 rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white ${data.failed ? "bg-red-700" : "bg-emerald-700"}`}>×{data.visitCount}</span> : null}
    {data.usesLlm ? <div className="mb-1"><span className="rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-bold text-violet-800 dark:bg-violet-900 dark:text-violet-100">LLM</span></div> : null}
    <div className="text-sm font-semibold">{data.label}</div>
    <div className="mt-0.5 break-all font-mono text-[10px] opacity-70">{data.nodeId}</div>
  </div>;
}

const nodeTypes = { workflow: WorkflowNode };
const edgeTypes = { routed: RoutedEdge };

export function ReportWorkflowGraph({ kind, executedNodes, failedNode = null }: {
  kind: ReportWorkflowKind;
  executedNodes: string[];
  failedNode?: string | null;
}) {
  const { nodes, edges } = useMemo(() => {
    const definitions = kind === "outline" ? OUTLINE_NODES : DOCX_NODES;
    const decisions = kind === "outline" ? OUTLINE_DECISIONS : DOCX_DECISIONS;
    const connections = kind === "outline" ? OUTLINE_EDGES : DOCX_EDGES;
    const sourcePorts = new Map<string, Set<WorkflowPort>>();
    const targetPorts = new Map<string, Set<WorkflowPort>>();
    for (const edge of connections) {
      if (!sourcePorts.has(edge.source)) sourcePorts.set(edge.source, new Set());
      if (!targetPorts.has(edge.target)) targetPorts.set(edge.target, new Set());
      sourcePorts.get(edge.source)?.add(edge.sourcePort ?? "bottom");
      targetPorts.get(edge.target)?.add(edge.targetPort ?? "top");
    }
    const knownIds = new Set(definitions.map((node) => node.id));
    const topLevelPath = executedNodes.filter((path) => knownIds.has(path));
    const visitCounts = new Map<string, number>();
    for (const path of topLevelPath) visitCounts.set(path, (visitCounts.get(path) ?? 0) + 1);
    const visited = new Set(topLevelPath);
    const lastNode = topLevelPath.at(-1);
    const failedRootNode = failedNode?.split(" / ", 1)[0] ?? null;
    const visitedEdges = new Set<string>();
    const decisionVisitCounts = new Map<string, number>();
    for (let index = 1; index < topLevelPath.length; index += 1) {
      const source = topLevelPath[index - 1];
      const target = topLevelPath[index];
      const decision = decisions.find((item) => item.source === source && item.targets.includes(target));
      if (decision) {
        visitedEdges.add(`${source}->${decision.id}`);
        visitedEdges.add(`${decision.id}->${target}`);
        decisionVisitCounts.set(decision.id, (decisionVisitCounts.get(decision.id) ?? 0) + 1);
      } else {
        visitedEdges.add(`${source}->${target}`);
      }
    }
    const graphNodes: WorkflowFlowNode[] = [
      ...definitions.map((node) => ({
        id: node.id,
        type: "workflow" as const,
        position: { x: node.x, y: node.y },
        draggable: false,
        selectable: false,
        data: {
          label: node.label,
          nodeId: node.id,
          kind: "step" as const,
          usesLlm: node.usesLlm ?? false,
          visited: visited.has(node.id),
          failed: node.id === failedRootNode,
          last: node.id === lastNode && !failedNode,
          visitCount: visitCounts.get(node.id) ?? 0,
          sourcePorts: [...(sourcePorts.get(node.id) ?? [])],
          targetPorts: [...(targetPorts.get(node.id) ?? [])],
        },
      })),
      ...decisions.map((node) => ({
        id: node.id,
        type: "workflow" as const,
        position: { x: node.x, y: node.y },
        draggable: false,
        selectable: false,
        data: {
          label: node.label,
          nodeId: node.id,
          kind: "decision" as const,
          usesLlm: false,
          visited: decisionVisitCounts.has(node.id),
          failed: false,
          last: false,
          visitCount: decisionVisitCounts.get(node.id) ?? 0,
          sourcePorts: [...(sourcePorts.get(node.id) ?? [])],
          targetPorts: [...(targetPorts.get(node.id) ?? [])],
        },
      })),
    ];
    const graphEdges: Edge[] = connections.map((edge, index) => {
      const active = visitedEdges.has(`${edge.source}->${edge.target}`);
      return {
        id: `${edge.source}-${edge.target}-${index}`,
        source: edge.source,
        target: edge.target,
        sourceHandle: `${edge.sourcePort ?? "bottom"}-out`,
        targetHandle: `${edge.targetPort ?? "top"}-in`,
        type: edge.laneX === undefined ? "smoothstep" : "routed",
        label: edge.laneX === undefined ? edge.label : undefined,
        data: edge.laneX === undefined ? undefined : { laneX: edge.laneX, label: edge.label },
        animated: active,
        zIndex: active ? 2 : 1,
        style: { stroke: active ? "#16a34a" : "#94a3b8", strokeWidth: active ? 3 : 1.5 },
        labelStyle: { fill: active ? "#166534" : "#64748b", fontSize: 11, fontWeight: active ? 700 : 400 },
        labelBgStyle: { fill: "#ffffff", fillOpacity: 0.85 },
        markerEnd: { type: MarkerType.ArrowClosed, color: active ? "#16a34a" : "#94a3b8" },
      };
    });
    return { nodes: graphNodes, edges: graphEdges };
  }, [kind, executedNodes, failedNode]);

  return <div className="h-full w-full" role="group" aria-label={kind === "outline" ? "產大綱工作流程圖" : "下載 DOCX 工作流程圖"}>
    <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes} fitView fitViewOptions={{ padding: 0.15 }} minZoom={0.18} maxZoom={1.5} nodesDraggable={false} nodesConnectable={false} elementsSelectable={false} zoomOnDoubleClick={false}>
      <Background color="#cbd5e1" gap={20} size={1} />
      <Controls showInteractive={false} />
    </ReactFlow>
  </div>;
}
