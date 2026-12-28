import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowRightLeft,
  Banknote,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  User,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button, Card, SkeletonBlock } from "./ui";
import {
  formatAmount,
  formatDateShort,
  formatPercent,
} from "../lib/data";
import { formatDurationLocalized, localizeReasonText, localizeStepCaption, riskLabel, t } from "../lib/i18n";

const RISK_BADGE_STYLES = {
  low: "text-emerald-700 dark:text-[#30A46C] bg-emerald-500/10 ring-emerald-500/30",
  medium: "text-amber-700 dark:text-[#F5A623] bg-amber-500/10 ring-amber-500/30",
  high: "text-[#E5484D] bg-[#E5484D]/10 ring-[#E5484D]/30",
};

const TRANSPOSED_MOBILE_LAYOUTS = new Set([
  "chain",
  "diamond",
  "collector",
  "fanout",
  "night_burst",
]);

const CIRCLED_STEPS = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨", "⑩"];

const DEFAULT_ZOOM = { scale: 1, tx: 0, ty: 0 };
const MIN_ZOOM = 0.6;
const MAX_ZOOM = 3;

const RISK_STROKE_COLORS = {
  high: "#E5484D",
  medium: "#F5A623",
  low: "#A8A29E",
};

const ACTIVE_STEP_COLOR = "#E5484D";

function cx(...parts) {
  return parts.filter(Boolean).join(" ");
}

function formatStepGlyph(step) {
  const n = Number(step);
  if (!Number.isInteger(n) || n < 1) return "";
  if (n <= CIRCLED_STEPS.length) return CIRCLED_STEPS[n - 1];
  return `(${n})`;
}

function extractTimeHHMM(ts) {
  if (!ts) return "";
  const date = ts instanceof Date ? ts : new Date(ts);
  if (!Number.isNaN(date.getTime())) {
    const hh = String(date.getHours()).padStart(2, "0");
    const mi = String(date.getMinutes()).padStart(2, "0");
    return `${hh}:${mi}`;
  }
  const match = String(ts).match(/\b(\d{2}:\d{2})\b/);
  return match ? match[1] : "";
}

function resolveRiskLevel(score, level) {
  if (level === "high" || level === "medium" || level === "low") return level;
  const n = Number(score);
  if (Number.isFinite(n)) {
    if (n >= 70) return "high";
    if (n >= 40) return "medium";
  }
  return "low";
}

function getEgoRadius(riskScore) {
  const score = Math.min(100, Math.max(0, Number(riskScore) || 0));
  return Math.round(16 + (score / 100) * 6);
}

function getRoleStyle(role) {
  switch (role) {
    case "victim":
      return {
        shapeClass:
          "fill-white dark:fill-[#131316] stroke-[#A8A29E] dark:stroke-[#3A3A44]",
        dashArray: "4 3",
        strokeWidth: 1.5,
        iconClass: "text-[#57534E] dark:text-[#8E8E93]",
        Icon: User,
      };
    case "transit":
      return {
        shapeClass:
          "fill-[#FFFBEB] dark:fill-[#221B10] stroke-[#F5A623]",
        dashArray: undefined,
        strokeWidth: 1.5,
        iconClass: "text-amber-700 dark:text-[#F5A623]",
        Icon: ArrowRightLeft,
      };
    case "sink":
      return {
        shapeClass:
          "fill-[#FEF2F2] dark:fill-[#261417] stroke-[#E5484D]",
        dashArray: undefined,
        strokeWidth: 2,
        iconClass: "text-[#E5484D]",
        Icon: Banknote,
      };
    case "neutral":
    default:
      return {
        shapeClass:
          "fill-white dark:fill-[#131316] stroke-[#E7E5E4] dark:stroke-[#232329]",
        dashArray: undefined,
        strokeWidth: 1.5,
        iconClass: "text-[#57534E] dark:text-[#8E8E93]",
        Icon: null,
      };
  }
}

function getRiskTextClass(level) {
  if (level === "high") return "fill-[#E5484D]";
  if (level === "medium") return "fill-amber-700 dark:fill-[#F5A623]";
  return "fill-[#57534E] dark:fill-[#8E8E93]";
}

function formatPoints(points) {
  const num = Number(points);
  if (!Number.isFinite(num)) return "0";
  const rounded = Math.round(num);
  if (rounded > 0) return `+${rounded}`;
  return String(rounded);
}

function intersectNodeBorder(nodePos, dirX, dirY, isAccount, nodeW, nodeH, pad) {
  const len = Math.hypot(dirX, dirY);
  if (len < 1e-6) return { x: nodePos.x, y: nodePos.y };
  const ux = dirX / len;
  const uy = dirY / len;

  if (isAccount) {
    const dist = nodePos.r + pad;
    return {
      x: nodePos.x + ux * dist,
      y: nodePos.y + uy * dist,
    };
  }

  const hw = nodeW / 2 + pad;
  const hh = nodeH / 2 + pad;
  const tx = Math.abs(ux) > 1e-6 ? hw / Math.abs(ux) : Infinity;
  const ty = Math.abs(uy) > 1e-6 ? hh / Math.abs(uy) : Infinity;
  const dist = Math.min(tx, ty);
  return {
    x: nodePos.x + ux * dist,
    y: nodePos.y + uy * dist,
  };
}

function buildEdgeLabel(edge, lang = "ru") {
  const hasStep = edge.step !== null && edge.step !== undefined;
  let line1 = formatAmount(edge.amount);
  if (hasStep) {
    line1 = `${formatStepGlyph(edge.step)} ${formatAmount(edge.amount)}`;
  } else if (Number(edge.count) > 1) {
    line1 = `×${edge.count} · ${formatAmount(edge.amount)}`;
  }

  let line2;
  if (hasStep && Number(edge.step) === 1) {
    line2 = extractTimeHHMM(edge.ts);
  } else {
    const parts = [];
    if (edge.delta_min !== null && edge.delta_min !== undefined) {
      parts.push(formatDurationLocalized(edge.delta_min, lang));
    }
    if (edge.pass_pct !== null && edge.pass_pct !== undefined) {
      parts.push(formatPercent(edge.pass_pct));
    }
    line2 = parts.join(" · ");
  }

  return { line1, line2 };
}

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(max-width: 639px)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const mq = window.matchMedia("(max-width: 639px)");
    const handleChange = (e) => setIsMobile(e.matches);
    if (mq.addEventListener) {
      mq.addEventListener("change", handleChange);
      return () => mq.removeEventListener("change", handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, []);

  return isMobile;
}

export function GraphCanvas({
  graph,
  loading = false,
  title,
  depth = 1,
  onDepthChange,
  onNodeClick,
  onEdgeClick,
  selectedNodeId = null,
  txById = null,
  lang = "ru",
  className = "",
  compact = false,
}) {
  const markerPrefix = useId().replace(/:/g, "");
  const isMobile = useIsMobile();
  const svgRef = useRef(null);
  const dragRef = useRef(null);

  const graphKey = graph
    ? `${graph.kind || ""}:${graph.case_id || ""}:${graph.focus || ""}:${graph.depth || ""}:${graph.nodes?.length || 0}`
    : "";

  const [viewState, setViewState] = useState(() => ({
    graphKey,
    mode: "schema",
    currentStep: 1,
    zoom: DEFAULT_ZOOM,
  }));

  const isSameGraph = viewState.graphKey === graphKey;
  const graphSteps = graph?.steps;
  const graphNodes = graph?.nodes;
  const [activeLink, setActiveLink] = useState(null);
  const steps = useMemo(
    () => (Array.isArray(graphSteps) ? graphSteps : []),
    [graphSteps]
  );
  const hasSteps = steps.length > 0;
  const mode = isSameGraph && hasSteps ? viewState.mode : "schema";
  const isStepMode = mode === "steps" && hasSteps;
  const currentStep = isSameGraph
    ? Math.min(Math.max(1, viewState.currentStep), Math.max(1, steps.length))
    : 1;
  const graphEdges = isStepMode && graph?.step_edges ? graph.step_edges : graph?.edges;
  const compactLabels = graph?.kind === "account" && graphEdges?.length > 12;
  const zoom = isSameGraph ? viewState.zoom : DEFAULT_ZOOM;

  const updateViewState = useCallback(
    (updater) => {
      setViewState((prev) => {
        const base =
          prev.graphKey === graphKey
            ? prev
            : {
                graphKey,
                mode: "schema",
                currentStep: 1,
                zoom: DEFAULT_ZOOM,
              };
        return { ...base, ...updater(base), graphKey };
      });
    },
    [graphKey]
  );

  const setMode = useCallback(
    (nextMode) => {
      updateViewState((base) => ({
        mode: nextMode,
        currentStep:
          nextMode === "steps" ? Math.min(Math.max(1, base.currentStep), Math.max(1, steps.length)) : 1,
      }));
    },
    [steps.length, updateViewState]
  );

  const goToStep = useCallback(
    (nextStep) => {
      const clamped = Math.min(Math.max(1, nextStep), Math.max(1, steps.length));
      updateViewState(() => ({ mode: "steps", currentStep: clamped }));
    },
    [steps.length, updateViewState]
  );

  const handleZoomIn = useCallback(() => {
    updateViewState((base) => ({
      zoom: {
        ...base.zoom,
        scale: Math.min(MAX_ZOOM, Number((base.zoom.scale * 1.25).toFixed(3))),
      },
    }));
  }, [updateViewState]);

  const handleZoomOut = useCallback(() => {
    updateViewState((base) => ({
      zoom: {
        ...base.zoom,
        scale: Math.max(MIN_ZOOM, Number((base.zoom.scale / 1.25).toFixed(3))),
      },
    }));
  }, [updateViewState]);

  const handleZoomReset = useCallback(() => {
    updateViewState(() => ({ zoom: DEFAULT_ZOOM }));
  }, [updateViewState]);

  // Клавиши ArrowLeft / ArrowRight в режиме «По шагам»
  useEffect(() => {
    if (!isStepMode) return undefined;

    const handleKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable) {
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goToStep(currentStep - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goToStep(currentStep + 1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isStepMode, currentStep, goToStep]);

  // Зум колесом мыши по SVG-полотну
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return undefined;

    const handleWheel = (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      updateViewState((base) => ({
        zoom: {
          ...base.zoom,
          scale: Math.min(
            MAX_ZOOM,
            Math.max(MIN_ZOOM, Number((base.zoom.scale * factor).toFixed(3)))
          ),
        },
      }));
    };

    svgEl.addEventListener("wheel", handleWheel, { passive: false });
    return () => svgEl.removeEventListener("wheel", handleWheel);
  }, [updateViewState, loading, graph]);

  const isAccountGraph = graph?.kind === "account";
  const vbW = isMobile ? (graph?.layout === "diamond" ? 500 : 620) : 1180;
  const isSeries = graph?.layout === "structuring";
  const isLinear = isSeries || (graph?.layout === "chain" && !isMobile);
  const vbH = isLinear ? 200 : isMobile ? (graph?.layout === "diamond" ? 760 : 960) : compactLabels ? 760 : 560;
  const nodeW = isMobile ? 112 : 124;
  const nodeH = isMobile ? 46 : 50;
  const shouldTranspose =
    isMobile && TRANSPOSED_MOBILE_LAYOUTS.has(graph?.layout || "");

  const viewBoxW = vbW / zoom.scale;
  const viewBoxH = vbH / zoom.scale;
  const viewBoxX = (vbW - viewBoxW) / 2 + zoom.tx;
  const viewBoxY = (vbH - viewBoxH) / 2 + zoom.ty;

  // Координаты узлов в системе viewBox
  const { positionedNodes, nodePosMap } = useMemo(() => {
    const rawNodes = Array.isArray(graphNodes) ? graphNodes : [];
    const padX = isAccountGraph ? 32 : isMobile ? 30 : 16;
    const padY = isAccountGraph ? 36 : 24;
    const usableW = Math.max(100, vbW - padX * 2);
    const usableH = Math.max(100, vbH - padY * 2);

    const map = new Map();
    const list = rawNodes.map((node) => {
      const rawX = Number.isFinite(Number(node.x)) ? Number(node.x) : 0.5;
      const rawY = Number.isFinite(Number(node.y)) ? Number(node.y) : 0.5;
      const nx = shouldTranspose ? rawY : rawX;
      const ny = shouldTranspose ? rawX : rawY;
      const x = padX + Math.min(1, Math.max(0, nx)) * usableW;
      const y = padY + Math.min(1, Math.max(0, ny)) * usableH;
      const r = getEgoRadius(node.risk_score);
      const pos = { node, x, y, r };
      map.set(node.id, pos);
      return pos;
    });

    return { positionedNodes: list, nodePosMap: map };
  }, [graphNodes, isAccountGraph, isMobile, vbW, vbH, shouldTranspose]);

  // Активный шаг и достигнутые узлы в режиме «По шагам»
  const activeStepObj = useMemo(() => {
    if (!isStepMode) return null;
    return (
      steps.find((s) => Number(s.step) === currentStep) ||
      steps[currentStep - 1] ||
      null
    );
  }, [isStepMode, steps, currentStep]);

  const activeEdge = useMemo(() => {
    if (!isStepMode) return null;
    const rawEdges = Array.isArray(graphEdges) ? graphEdges : [];
    return (
      rawEdges.find(
        (edge) =>
          (activeStepObj?.edge_id && edge.id === activeStepObj.edge_id) ||
          (edge.step !== null &&
            edge.step !== undefined &&
            Number(edge.step) === currentStep)
      ) || null
    );
  }, [isStepMode, graphEdges, activeStepObj, currentStep]);

  const activeTxId = activeEdge?.tx_ids?.[0] ?? null;
  const activeTx = useMemo(() => {
    if (!activeTxId || !txById) return null;
    if (typeof txById.get === "function") {
      return txById.get(activeTxId) || null;
    }
    return txById[activeTxId] || null;
  }, [activeTxId, txById]);

  const reachedNodeIds = useMemo(() => {
    if (!isStepMode) return null;
    const reached = new Set();
    const rawEdges = Array.isArray(graphEdges) ? graphEdges : [];
    for (const edge of rawEdges) {
      const isCurrent =
        (activeStepObj?.edge_id && edge.id === activeStepObj.edge_id) ||
        (edge.step !== null && edge.step !== undefined && Number(edge.step) === currentStep);
      const isReachedStep =
        edge.step !== null && edge.step !== undefined && Number(edge.step) <= currentStep;
      if (isCurrent || isReachedStep) {
        reached.add(edge.source);
        reached.add(edge.target);
      }
    }
    return reached;
  }, [isStepMode, graphEdges, activeStepObj, currentStep]);

  // Подготовка геометрии рёбер
  const renderedEdges = useMemo(() => {
    const rawEdges = Array.isArray(graphEdges) ? graphEdges : [];
    const directedPairs = new Set();
    for (const edge of rawEdges) {
      directedPairs.add(`${edge.source}→${edge.target}`);
    }

    const items = [];
    for (const edge of rawEdges) {
      const src = nodePosMap.get(edge.source);
      const dst = nodePosMap.get(edge.target);
      if (!src || !dst) continue;

      const isSelfLoop = edge.source === edge.target;
      const hasReverse =
        !isSelfLoop && directedPairs.has(`${edge.target}→${edge.source}`);

      let pathD;
      let labelX;
      let labelY;

      if (isSelfLoop) {
        const offsetY = isAccountGraph ? src.r + 4 : nodeH / 2 + 4;
        const x1 = src.x - 14;
        const y1 = src.y - offsetY;
        const x2 = src.x + 14;
        const y2 = src.y - offsetY;
        pathD = `M ${x1} ${y1} C ${src.x - 36} ${y1 - 44}, ${src.x + 36} ${y2 - 44}, ${x2} ${y2}`;
        labelX = src.x;
        labelY = y1 - 38;
      } else if (hasReverse) {
        const dx = dst.x - src.x;
        const dy = dst.y - src.y;
        const dist = Math.hypot(dx, dy) || 1;
        // Нормаль вправо от направления source -> target, чтобы A->B и B->A расходились
        const nx = -dy / dist;
        const ny = dx / dist;
        const curveOffset = Math.min(44, Math.max(24, dist * 0.16));
        const ctrlX = (src.x + dst.x) / 2 + nx * curveOffset;
        const ctrlY = (src.y + dst.y) / 2 + ny * curveOffset;

        const startPt = intersectNodeBorder(
          src,
          ctrlX - src.x,
          ctrlY - src.y,
          isAccountGraph,
          nodeW,
          nodeH,
          4
        );
        const endPt = intersectNodeBorder(
          dst,
          ctrlX - dst.x,
          ctrlY - dst.y,
          isAccountGraph,
          nodeW,
          nodeH,
          7
        );

        pathD = `M ${startPt.x} ${startPt.y} Q ${ctrlX} ${ctrlY} ${endPt.x} ${endPt.y}`;
        labelX = 0.25 * startPt.x + 0.5 * ctrlX + 0.25 * endPt.x;
        labelY = 0.25 * startPt.y + 0.5 * ctrlY + 0.25 * endPt.y;
      } else {
        const dx = dst.x - src.x;
        const dy = dst.y - src.y;
        const startPt = intersectNodeBorder(
          src,
          dx,
          dy,
          isAccountGraph,
          nodeW,
          nodeH,
          4
        );
        const endPt = intersectNodeBorder(
          dst,
          -dx,
          -dy,
          isAccountGraph,
          nodeW,
          nodeH,
          7
        );
        pathD = `M ${startPt.x} ${startPt.y} L ${endPt.x} ${endPt.y}`;
        labelX = (startPt.x + endPt.x) / 2;
        labelY = (startPt.y + endPt.y) / 2;
      }

      const riskLevel = resolveRiskLevel(edge.risk_score, edge.risk_level);
      const isCurrentStep =
        isStepMode &&
        ((activeStepObj?.edge_id && edge.id === activeStepObj.edge_id) ||
          (edge.step !== null && edge.step !== undefined && Number(edge.step) === currentStep));
      const isFutureStep =
        isStepMode &&
        !isCurrentStep &&
        (edge.step === null || edge.step === undefined || Number(edge.step) > currentStep);

      if (graph?.step_edges && isStepMode && !isCurrentStep) continue;
      if (graph?.layout === "collector" && edge.delta_min == null) {
        // Keep labels near the payers instead of stacking them at the hub.
        labelX = src.x * .68 + dst.x * .32;
        labelY = src.y * .68 + dst.y * .32;
      }
      const connector = graph?.layout === "chain"
        ? { x: labelX, y: labelY }
        : null;
      if (connector) {
        if (shouldTranspose) labelX += edge.step % 2 ? -100 : 100;
        else labelY += edge.step % 2 ? -52 : 52;
      }
      const { line1, line2 } = buildEdgeLabel(edge, lang);
      const pillW = Math.max(
        54,
        Math.ceil(Math.max(line1.length * 6.7, line2.length * 5.9) + 12)
      );
      const pillH = line2 ? 32 : 20;

      items.push({
        edge,
        pathD,
        connector,
        labelX,
        labelY,
        line1,
        line2,
        pillW,
        pillH,
        riskLevel,
        isCurrentStep,
        isFutureStep,
      });
    }

    // Порядок отрисовки: сначала приглушённые, затем обычные, поверх — текущий шаг
    items.sort((a, b) => {
      const rank = (item) => (item.isCurrentStep ? 2 : item.isFutureStep ? 0 : 1);
      return rank(a) - rank(b);
    });

    return items;
  }, [
    graphEdges,
    graph?.layout,
    shouldTranspose,
    graph?.step_edges,
    lang,
    nodePosMap,
    isAccountGraph,
    nodeW,
    nodeH,
    isStepMode,
    activeStepObj,
    currentStep,
  ]);

  // Перетаскивание полотна (pan)
  const handlePointerDown = (e) => {
    if (e.button !== 0 || (e.pointerType === "touch" && zoom.scale <= 1)) return;
    if (e.target.closest("[data-graph-interactive='true']")) return;
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originTx: zoom.tx,
      originTy: zoom.ty,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dx = ((e.clientX - drag.startX) * viewBoxW) / rect.width;
    const dy = ((e.clientY - drag.startY) * viewBoxH) / rect.height;
    updateViewState((base) => ({
      zoom: {
        ...base.zoom,
        tx: drag.originTx - dx,
        ty: drag.originTy - dy,
      },
    }));
  };

  const handlePointerUp = (e) => {
    if (dragRef.current) {
      e.currentTarget.releasePointerCapture?.(dragRef.current.pointerId);
      dragRef.current = null;
    }
  };

  const resolvedTitle = title || t(lang, "graph.defaultTitle");
  const activeDepth = depth === 2 ? 2 : 1;
  const hiddenNodes = Number(graph?.hidden_nodes) || 0;
  const isEmpty = !loading && (!graph || !Array.isArray(graph.nodes) || graph.nodes.length === 0);

  const stepCardData = useMemo(() => {
    if (!isStepMode || (!activeTx && !activeEdge)) return null;
    const txId = activeTx?.id || activeTxId || activeEdge?.id || "—";
    const ts = activeTx?.ts ?? activeEdge?.ts ?? null;
    const sender = activeTx?.sender ?? activeEdge?.source ?? null;
    const receiver = activeTx?.receiver ?? activeEdge?.target ?? null;
    const amount = activeTx?.amount ?? activeEdge?.amount ?? 0;
    const channel = activeTx?.channel ?? activeEdge?.channel ?? null;
    const city = activeTx?.city ?? activeEdge?.city ?? null;
    const riskScore = activeTx?.risk_score ?? activeEdge?.risk_score ?? null;
    const riskLevel = resolveRiskLevel(
      riskScore,
      activeTx?.risk_level ?? activeEdge?.risk_level
    );
    const reasons = Array.isArray(activeTx?.reasons) ? activeTx.reasons : [];
    return {
      txId,
      ts,
      sender,
      receiver,
      amount,
      channel,
      city,
      riskScore,
      riskLevel,
      reasons,
    };
  }, [isStepMode, activeTx, activeTxId, activeEdge]);

  const handleAccountLinkClick = (accountId) => {
    if (!accountId || !onNodeClick) return;
    const matchedNode = nodePosMap.get(accountId)?.node || { id: accountId };
    onNodeClick(matchedNode);
  };

  return (
    <Card className={cx("overflow-hidden flex flex-col", className)}>
      {/* Тулбар */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#E7E5E4] dark:border-[#232329] bg-white dark:bg-[#131316]">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="font-editorial text-sm sm:text-base font-semibold text-[#111113] dark:text-[#F5F5F7] truncate">
            {resolvedTitle}
          </h3>
          {hiddenNodes > 0 && (
            <span className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium tabular-nums whitespace-nowrap bg-[#F5F4F0] text-[#57534E] ring-1 ring-inset ring-[#E7E5E4] dark:bg-[#1A1A1F] dark:text-[#8E8E93] dark:ring-[#232329]">
              {t(lang, "graph.hidden", { count: hiddenNodes })}
            </span>
          )}
        </div>

        {!compact && (<div className="flex flex-wrap items-center gap-2">
          {/* Переключатель «Схема | По шагам» */}
          {hasSteps && (
            <div
              role="group"
              aria-label={t(lang, "graph.modeAria")}
              className="inline-flex items-center p-0.5 rounded-lg bg-[#F5F4F0] dark:bg-[#131316] border border-[#E7E5E4] dark:border-[#232329]"
            >
              <button
                type="button"
                onClick={() => setMode("schema")}
                aria-pressed={!isStepMode}
                className={cx(
                  "min-h-[34px] sm:min-h-[28px] px-2.5 rounded-md text-xs font-medium transition-all duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap",
                  !isStepMode
                    ? "bg-[#1A1918] text-white dark:bg-[#27272A] dark:border dark:border-[#52525B] dark:text-[#F5F5F7]"
                    : "border border-transparent text-[#635F59] hover:text-[#1A1918] dark:text-[#8E8E93] dark:hover:text-[#E4E4E7]"
                )}
              >
                {t(lang, "graph.modeSchema")}
              </button>
              <button
                type="button"
                onClick={() => setMode("steps")}
                aria-pressed={isStepMode}
                className={cx(
                  "min-h-[34px] sm:min-h-[28px] px-2.5 rounded-md text-xs font-medium transition-all duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap",
                  isStepMode
                    ? "bg-[#1A1918] text-white dark:bg-[#27272A] dark:border dark:border-[#52525B] dark:text-[#F5F5F7]"
                    : "border border-transparent text-[#635F59] hover:text-[#1A1918] dark:text-[#8E8E93] dark:hover:text-[#E4E4E7]"
                )}
              >
                {t(lang, "graph.modeSteps")}
              </button>
            </div>
          )}

          {/* Переключатель «1 шаг | 2 шага» для ego-графа счёта */}
          {isAccountGraph && (
            <div
              role="group"
              aria-label={t(lang, "graph.depthAria")}
              className="inline-flex items-center p-0.5 rounded-lg bg-[#F5F4F0] dark:bg-[#131316] border border-[#E7E5E4] dark:border-[#232329]"
            >
              {[1, 2].map((d) => {
                const active = activeDepth === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onDepthChange?.(d)}
                    aria-pressed={active}
                    className={cx(
                      "min-h-[34px] sm:min-h-[28px] px-2.5 rounded-md text-xs font-medium transition-all duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap",
                      active
                        ? "bg-[#1A1918] text-white dark:bg-[#27272A] dark:border dark:border-[#52525B] dark:text-[#F5F5F7]"
                        : "border border-transparent text-[#635F59] hover:text-[#1A1918] dark:text-[#8E8E93] dark:hover:text-[#E4E4E7]"
                    )}
                  >
                    {d === 1 ? t(lang, "graph.depth1") : t(lang, "graph.depth2")}
                  </button>
                );
              })}
            </div>
          )}

          {/* Кнопки зума */}
          <div className="inline-flex items-center rounded-lg border border-[#E7E5E4] dark:border-[#232329] overflow-hidden">
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoom.scale >= MAX_ZOOM}
              title={t(lang, "graph.zoomIn")}
              aria-label={t(lang, "graph.zoomIn")}
              className="min-h-[36px] min-w-[36px] sm:min-h-[30px] sm:min-w-[30px] inline-flex items-center justify-center bg-white text-[#57534E] hover:bg-[#F5F4F0] hover:text-[#111113] disabled:opacity-40 dark:bg-[#131316] dark:text-[#8E8E93] dark:hover:bg-[#1A1A1F] dark:hover:text-[#F5F5F7] transition-all duration-150 active:scale-[0.96] cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoom.scale <= MIN_ZOOM}
              title={t(lang, "graph.zoomOut")}
              aria-label={t(lang, "graph.zoomOut")}
              className="min-h-[36px] min-w-[36px] sm:min-h-[30px] sm:min-w-[30px] inline-flex items-center justify-center border-l border-[#E7E5E4] dark:border-[#232329] bg-white text-[#57534E] hover:bg-[#F5F4F0] hover:text-[#111113] disabled:opacity-40 dark:bg-[#131316] dark:text-[#8E8E93] dark:hover:bg-[#1A1A1F] dark:hover:text-[#F5F5F7] transition-all duration-150 active:scale-[0.96] cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleZoomReset}
              title={t(lang, "graph.zoomReset")}
              aria-label={t(lang, "graph.zoomReset")}
              className="min-h-[36px] min-w-[36px] sm:min-h-[30px] sm:min-w-[30px] inline-flex items-center justify-center border-l border-[#E7E5E4] dark:border-[#232329] bg-white text-[#57534E] hover:bg-[#F5F4F0] hover:text-[#111113] dark:bg-[#131316] dark:text-[#8E8E93] dark:hover:bg-[#1A1A1F] dark:hover:text-[#F5F5F7] transition-all duration-150 active:scale-[0.96] cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>)}
      </div>

      {/* Полотно графа */}
      <div
        className={cx(
          "relative w-full flex-1 flex flex-col bg-white dark:bg-[#131316]",
          "bg-[radial-gradient(#E7E5E4_1px,transparent_1px)] dark:bg-[radial-gradient(#232329_1px,transparent_1px)] [background-size:16px_16px]"
        )}
      >
        {loading ? (
          <div className="p-4">
            <SkeletonBlock className="w-full h-[420px] sm:h-[460px]" />
          </div>
        ) : isEmpty ? (
          <div className="flex items-center justify-center h-[320px] sm:h-[420px] px-4 text-sm text-[#57534E] dark:text-[#8E8E93]">
            {t(lang, "graph.empty")}
          </div>
        ) : (
          <svg
            ref={svgRef}
            viewBox={`${viewBoxX} ${viewBoxY} ${viewBoxW} ${viewBoxH}`}
            preserveAspectRatio="xMidYMid meet"
            role="group"
            aria-label={resolvedTitle}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={cx("block w-full select-none cursor-grab active:cursor-grabbing",
              zoom.scale > 1 ? "touch-none" : "touch-pan-y",
              compact ? "h-[160px] sm:h-[180px]" : isLinear ? "h-[150px] sm:h-[190px]" : compactLabels ? "h-[560px]" : "h-[480px] sm:h-[460px] flex-1")}
          >
            <defs>
              {Object.entries(RISK_STROKE_COLORS).map(([lvl, color]) => (
                <marker
                  key={lvl}
                  id={`${markerPrefix}-arrow-${lvl}`}
                  viewBox="0 0 8 8"
                  refX="7"
                  refY="4"
                  markerWidth="8"
                  markerHeight="8"
                  markerUnits="userSpaceOnUse"
                  orient="auto"
                >
                  <path d="M 0 0.5 L 7.5 4 L 0 7.5 z" fill={color} />
                </marker>
              ))}
              <marker
                id={`${markerPrefix}-arrow-active`}
                viewBox="0 0 9 9"
                refX="8"
                refY="4.5"
                markerWidth="9"
                markerHeight="9"
                markerUnits="userSpaceOnUse"
                orient="auto"
              >
                <path d="M 0 0.5 L 8.5 4.5 L 0 8.5 z" fill={ACTIVE_STEP_COLOR} />
              </marker>
            </defs>

            {/* Рёбра и стрелки */}
            <g key={`edges-${graphKey}`}>
              {renderedEdges.map((item, edgeIdx) => {
                const {
                  edge,
                  pathD,
                  labelX,
                  labelY,
                  line1,
                  line2,
                  pillW,
                  pillH,
                  riskLevel,
                  isCurrentStep,
                  isFutureStep,
                } = item;

                const strokeColor = isCurrentStep
                  ? ACTIVE_STEP_COLOR
                  : RISK_STROKE_COLORS[riskLevel] || RISK_STROKE_COLORS.low;
                const strokeWidth = isCurrentStep ? 3 : 1.5;
                const markerId = isCurrentStep
                  ? `${markerPrefix}-arrow-active`
                  : `${markerPrefix}-arrow-${riskLevel}`;
                const highlighted = activeLink === edge.id;
                const opacity = isFutureStep ? 0.15 : compactLabels && activeLink && !highlighted ? 0.18 : 1;
                const open = () => {
                  if (graph?.step_edges && !isStepMode) setMode("steps");
                  else onEdgeClick?.(edge);
                };

                return (
                  <g
                    key={edge.id}
                    data-graph-interactive="true"
                    opacity={opacity}
                    role="button"
                    aria-label={`${edge.source} → ${edge.target} · ${line1}`}
                    tabIndex={0}
                    onFocus={() => setActiveLink(edge.id)}
                    onBlur={() => setActiveLink(null)}
                    onMouseEnter={() => setActiveLink(edge.id)}
                    onMouseLeave={() => setActiveLink(null)}
                    onKeyDown={(event) => {
                      if (["Enter", " "].includes(event.key)) {
                        event.preventDefault();
                        open();
                      }
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      open();
                    }}
                    className={onEdgeClick ? "cursor-pointer" : undefined}
                  >
                    {/* Невидимая широкая зона клика */}
                    <path
                      d={pathD}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={14}
                    />
                    <path
                      d={pathD}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={strokeWidth}
                      strokeLinecap="round"
                      markerEnd={`url(#${markerId})`}
                      className={!isStepMode ? "animate-graph-edge" : undefined}
                      style={!isStepMode ? { animationDelay: `${Math.min(edgeIdx, 8) * 55 + 80}ms` } : undefined}
                    />

                    {item.connector && (
                      <line x1={item.connector.x} y1={item.connector.y} x2={labelX} y2={labelY}
                        stroke={strokeColor} strokeWidth={1.2} strokeDasharray="3 3" />
                    )}
                    <g visibility={compactLabels && !highlighted ? "hidden" : "visible"} transform={`translate(${labelX}, ${labelY})`}>
                      <rect
                        x={-pillW / 2}
                        y={-pillH / 2}
                        width={pillW}
                        height={pillH}
                        rx={4}
                        strokeWidth={isCurrentStep ? 1.5 : 1}
                        className={cx(
                          "fill-white dark:fill-[#18181B]",
                          isCurrentStep
                            ? "stroke-[#E5484D]"
                            : "stroke-[#D6D3D1] dark:stroke-[#3F3F46]"
                        )}
                      />
                      <text
                        x={0}
                        y={line2 ? -3 : 4}
                        textAnchor="middle"
                        fontSize={11.5}
                        fontWeight={600}
                        className={cx(
                          "tabular-nums",
                          isCurrentStep
                            ? "fill-[#E5484D]"
                            : "fill-[#1A1918] dark:fill-[#E4E4E7]"
                        )}
                      >
                        {line1}
                      </text>
                      {line2 && (
                        <text
                          x={0}
                          y={9}
                          textAnchor="middle"
                          fontSize={10}
                          className="tabular-nums fill-[#57534E] dark:fill-[#D4D4D8]"
                        >
                          {line2}
                        </text>
                      )}
                    </g>
                  </g>
                );
              })}
            </g>

            {/* Узлы */}
            <g key={`nodes-${graphKey}`}>
              {positionedNodes.map(({ node, x, y, r }, nodeIdx) => {
                const roleStyle = getRoleStyle(node.role);
                const riskLevel = resolveRiskLevel(node.risk_score, node.risk_level);
                const isFocused =
                  node.id === selectedNodeId ||
                  (graph?.focus && node.id === graph.focus);
                const isDimmed =
                  isStepMode && reachedNodeIds && !reachedNodeIds.has(node.id);
                const scoreInt = Math.round(Number(node.risk_score) || 0);
                const scoreLine = `${scoreInt} · ${riskLabel(lang, riskLevel)}`;
                const RoleIcon = roleStyle.Icon;

                const handleNodeSelect = (e) => {
                  e.stopPropagation();
                  onNodeClick?.(node);
                };

                const handleNodeKeyDown = (e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onNodeClick?.(node);
                  }
                };

                if (isAccountGraph) {
                  return (
                    <g
                      key={node.id}
                      transform={`translate(${x}, ${y})`}
                      opacity={isDimmed ? 0.3 : 1}
                      data-graph-interactive="true"
                      role="button"
                      tabIndex={0}
                      aria-label={`Счёт ${node.id}, риск ${scoreLine}`}
                      onClick={handleNodeSelect}
                      onKeyDown={handleNodeKeyDown}
                      className="cursor-pointer focus:outline-none"
                    >
                      {isFocused && (
                        <circle
                          cx={0}
                          cy={0}
                          r={r + 5}
                          strokeWidth={2.5}
                          className="fill-none stroke-[#E5484D]"
                        />
                      )}

                      <circle
                        cx={0}
                        cy={0}
                        r={r}
                        strokeWidth={roleStyle.strokeWidth}
                        strokeDasharray={roleStyle.dashArray}
                        className={roleStyle.shapeClass}
                      />

                      <text
                        x={0}
                        y={4}
                        textAnchor="middle"
                        fontSize={11}
                        fontWeight={600}
                        className={cx("tabular-nums", getRiskTextClass(riskLevel))}
                      >
                        {scoreInt}
                      </text>

                      {/* ID под кругом */}
                      <text
                        x={0}
                        y={r + 15}
                        textAnchor="middle"
                        fontSize={11}
                        fontWeight={600}
                        className="font-mono fill-[#111113] dark:fill-[#F5F5F7]"
                      >
                        {node.id}
                      </text>

                      {/* Мини-бейдж n<3 */}
                      {node.short_history && (
                        <g transform={`translate(${r - 2}, ${-r - 4})`}>
                          <rect
                            x={-13}
                            y={-7}
                            width={26}
                            height={14}
                            rx={4}
                            strokeWidth={1}
                            className="fill-[#FFFBEB] dark:fill-[#221B10] stroke-[#F5A623]/60"
                          />
                          <text
                            x={0}
                            y={3}
                            textAnchor="middle"
                            fontSize={8.5}
                            fontWeight={600}
                            className="tabular-nums fill-amber-700 dark:fill-[#F5A623]"
                          >
                            n&lt;3
                          </text>
                        </g>
                      )}
                    </g>
                  );
                }

                // Узел дела: прямоугольник 132×52 (mobile 116×46), rx=8
                const halfW = nodeW / 2;
                const halfH = nodeH / 2;

                return (
                  <g
                    key={node.id}
                    transform={`translate(${x}, ${y})`}
                    opacity={isDimmed ? 0.3 : 1}
                    data-graph-interactive="true"
                    role="button"
                    tabIndex={0}
                    aria-label={`Счёт ${node.id}, риск ${scoreLine}`}
                    onClick={handleNodeSelect}
                    onKeyDown={handleNodeKeyDown}
                    className={cx("cursor-pointer focus:outline-none", !isStepMode && "animate-graph-node")}
                    style={!isStepMode ? { animationDelay: `${Math.min(nodeIdx, 10) * 40}ms` } : undefined}
                  >
                    {isFocused && (
                      <rect
                        x={-halfW - 4}
                        y={-halfH - 4}
                        width={nodeW + 8}
                        height={nodeH + 8}
                        rx={11}
                        strokeWidth={2.5}
                        className="fill-none stroke-[#E5484D]"
                      />
                    )}

                    <rect
                      x={-halfW}
                      y={-halfH}
                      width={nodeW}
                      height={nodeH}
                      rx={8}
                      strokeWidth={roleStyle.strokeWidth}
                      strokeDasharray={roleStyle.dashArray}
                      className={roleStyle.shapeClass}
                    />

                    {/* Строка 1: ID моно */}
                    <text
                      x={0}
                      y={-4}
                      textAnchor="middle"
                      fontSize={isMobile ? 11 : 12}
                      fontWeight={600}
                      className="font-mono fill-[#111113] dark:fill-[#F5F5F7]"
                    >
                      {node.id}
                    </text>

                    {/* Строка 2: иконка роли + «96 · Высокий» */}
                    <g transform="translate(0, 12)">
                      {RoleIcon && (
                        <RoleIcon
                          x={isMobile ? -47 : -52}
                          y={-9.5}
                          width={11}
                          height={11}
                          className={roleStyle.iconClass}
                          aria-hidden="true"
                        />
                      )}
                      <text
                        x={RoleIcon ? 5 : 0}
                        y={0}
                        textAnchor="middle"
                        fontSize={isMobile ? 10 : 11}
                        fontWeight={500}
                        className={cx("tabular-nums", getRiskTextClass(riskLevel))}
                      >
                        {scoreLine}
                      </text>
                    </g>

                    {/* Мини-бейдж n<3 в правом верхнем углу */}
                    {node.short_history && (
                      <g transform={`translate(${halfW - 10}, ${-halfH})`}>
                        <rect
                          x={-14}
                          y={-7}
                          width={28}
                          height={14}
                          rx={4}
                          strokeWidth={1}
                          className="fill-[#FFFBEB] dark:fill-[#221B10] stroke-[#F5A623]/60"
                        />
                        <text
                          x={0}
                          y={3}
                          textAnchor="middle"
                          fontSize={8.5}
                          fontWeight={600}
                          className="tabular-nums fill-amber-700 dark:fill-[#F5A623]"
                        >
                          n&lt;3
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>
        )}
      </div>

      {isSeries && !isStepMode && (
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2 px-4 pb-4">
          {graph.step_edges?.map(edge => (
            <button key={edge.id} type="button" onClick={() => goToStep(edge.step)}
              className="rounded-lg border border-[var(--border-subtle)] px-2 py-3 hover:border-[#E5484D] focus-visible:outline-[#E5484D] cursor-pointer tabular-nums">
              <span className="block text-xs text-[var(--text-muted)]">{formatStepGlyph(edge.step)} · {extractTimeHHMM(edge.ts)}</span>
              <strong className="mt-1 block text-sm">{formatAmount(edge.amount)}</strong>
            </button>
          ))}
        </div>
      )}

      {/* Панель пошагового воспроизведения */}
      {isStepMode && (
        <div className="px-4 py-3.5 border-t border-[#E7E5E4] dark:border-[#232329] bg-[#FAF9F6] dark:bg-[#0B0B0D]/60 space-y-3">
          {/* Управление шагами */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => goToStep(currentStep - 1)}
                disabled={currentStep <= 1}
                className="min-h-[34px] sm:min-h-[30px] px-2.5 inline-flex items-center gap-1 rounded-lg border border-[#E7E5E4] dark:border-[#232329] bg-white dark:bg-[#131316] text-xs font-medium text-[#111113] dark:text-[#F5F5F7] hover:bg-[#F5F4F0] dark:hover:bg-[#1A1A1F] disabled:opacity-40 transition-all duration-150 active:scale-[0.98] cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t(lang, "graph.back")}</span>
              </button>

              <span className="px-2 text-xs font-semibold tabular-nums text-[#111113] dark:text-[#F5F5F7]">
                {t(lang, "graph.stepOf", { current: currentStep, total: steps.length })}
              </span>

              <button
                type="button"
                onClick={() => goToStep(currentStep + 1)}
                disabled={currentStep >= steps.length}
                className="min-h-[34px] sm:min-h-[30px] px-2.5 inline-flex items-center gap-1 rounded-lg border border-[#E7E5E4] dark:border-[#232329] bg-white dark:bg-[#131316] text-xs font-medium text-[#111113] dark:text-[#F5F5F7] hover:bg-[#F5F4F0] dark:hover:bg-[#1A1A1F] disabled:opacity-40 transition-all duration-150 active:scale-[0.98] cursor-pointer"
              >
                <span>{t(lang, "graph.next")}</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMode("schema")}
              className="min-h-[34px] sm:min-h-[30px] px-2.5 inline-flex items-center rounded-lg text-xs font-medium text-[#E5484D] hover:bg-[#E5484D]/10 transition-all duration-150 active:scale-[0.98] cursor-pointer"
            >
              {t(lang, "graph.showAll")}
            </button>
          </div>

          {/* Интерактивный таймлайн из пронумерованных точек-шагов */}
          <div
            role="navigation"
            aria-label="Шаги цепочки"
            className="overflow-x-auto py-1.5 -mx-1 px-1"
          >
            <div className="flex items-center min-w-max">
              {steps.map((stepItem, idx) => {
                const stepNum = Number(stepItem?.step) || idx + 1;
                const isCurrent = stepNum === currentStep;
                const isPassed = stepNum < currentStep;

                return (
                  <div
                    key={stepItem?.edge_id || stepNum}
                    className={cx(
                      "flex items-center",
                      idx < steps.length - 1 && "flex-1"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => goToStep(stepNum)}
                      aria-label={`Перейти к шагу ${stepNum}`}
                      aria-current={isCurrent ? "step" : undefined}
                      title={localizeStepCaption(stepItem?.caption, lang) || `${stepNum}`}
                      className={cx(
                        "relative inline-flex items-center justify-center rounded-full font-semibold tabular-nums transition-all duration-150 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5484D]",
                        isCurrent
                          ? "w-8 h-8 text-xs bg-[#E5484D] text-white ring-4 ring-[#E5484D]/25"
                          : isPassed
                            ? "w-6 h-6 text-[11px] bg-[#E5484D] text-white hover:bg-[#D13B40]"
                            : "w-6 h-6 text-[11px] bg-[#F5F4F0] dark:bg-[#1A1A1F] text-[#57534E] dark:text-[#8E8E93] border border-[#E7E5E4] dark:border-[#232329] hover:border-[#A8A29E] dark:hover:border-[#3A3A44]"
                      )}
                    >
                      {stepNum}
                    </button>

                    {idx < steps.length - 1 && (
                      <span
                        aria-hidden="true"
                        className={cx(
                          "h-[2px] flex-1 min-w-[20px] sm:min-w-[28px] transition-colors duration-150",
                          stepNum < currentStep
                            ? "bg-[#E5484D]"
                            : "bg-[#E7E5E4] dark:bg-[#232329]"
                        )}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Компактная карточка текущей транзакции */}
          {stepCardData ? (
            <div
              key={`${activeStepObj?.edge_id || currentStep}`}
              className="animate-fade-up rounded-xl border border-[#E7E5E4] dark:border-[#232329] bg-white dark:bg-[#131316] p-3.5 space-y-2.5"
            >
              {/* Верхняя строка: ID, время, риск, сумма */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="font-mono text-xs font-semibold text-[#111113] dark:text-[#F5F5F7]">
                    {stepCardData.txId}
                  </span>
                  {stepCardData.ts && (
                    <span className="text-xs text-[#57534E] dark:text-[#8E8E93] tabular-nums">
                      {formatDateShort(stepCardData.ts)}
                    </span>
                  )}
                  <span
                    className={cx(
                      "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset tabular-nums whitespace-nowrap",
                      RISK_BADGE_STYLES[stepCardData.riskLevel] || RISK_BADGE_STYLES.low
                    )}
                  >
                    {stepCardData.riskScore !== null &&
                    stepCardData.riskScore !== undefined &&
                    Number.isFinite(Number(stepCardData.riskScore))
                      ? `${Math.round(Number(stepCardData.riskScore))} · ${riskLabel(lang, stepCardData.riskLevel)}`
                      : riskLabel(lang, stepCardData.riskLevel)}
                  </span>
                </div>

                <span className="text-sm font-semibold tabular-nums text-[#111113] dark:text-[#F5F5F7]">
                  {formatAmount(stepCardData.amount)}
                </span>
              </div>

              {/* Отправитель -> Получатель + канал и город */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  {stepCardData.sender && (
                    <button
                      type="button"
                      onClick={() => handleAccountLinkClick(stepCardData.sender)}
                      className="font-mono font-medium text-[#111113] dark:text-[#F5F5F7] hover:text-[#E5484D] dark:hover:text-[#E5484D] underline decoration-[#E7E5E4] dark:decoration-[#232329] hover:decoration-[#E5484D] underline-offset-2 transition-colors cursor-pointer"
                    >
                      {stepCardData.sender}
                    </button>
                  )}
                  {stepCardData.sender && stepCardData.receiver && (
                    <ArrowRight
                      className="w-3.5 h-3.5 text-[#57534E] dark:text-[#8E8E93] shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  {stepCardData.receiver && (
                    <button
                      type="button"
                      onClick={() => handleAccountLinkClick(stepCardData.receiver)}
                      className="font-mono font-medium text-[#111113] dark:text-[#F5F5F7] hover:text-[#E5484D] dark:hover:text-[#E5484D] underline decoration-[#E7E5E4] dark:decoration-[#232329] hover:decoration-[#E5484D] underline-offset-2 transition-colors cursor-pointer"
                    >
                      {stepCardData.receiver}
                    </button>
                  )}
                </div>

                {(stepCardData.channel || stepCardData.city) && (
                  <div className="flex items-center gap-1.5 text-[#57534E] dark:text-[#8E8E93]">
                    {stepCardData.channel && (
                      <span className="inline-flex items-center rounded px-1.5 py-0.5 bg-[#F5F4F0] dark:bg-[#1A1A1F] text-[#111113] dark:text-[#F5F5F7] font-mono text-[11px]">
                        {stepCardData.channel}
                      </span>
                    )}
                    {stepCardData.city && <span>{stepCardData.city}</span>}
                  </div>
                )}
              </div>

              {/* Причины риска с баллами */}
              {stepCardData.reasons.length > 0 && (
                <ul className="pt-2 border-t border-[#E7E5E4] dark:border-[#232329] space-y-1">
                  {stepCardData.reasons.map((reason, idx) => {
                    const pts = Number(reason?.points) || 0;
                    const ptsClass =
                      pts > 0
                        ? "text-[#E5484D]"
                        : pts < 0
                          ? "text-emerald-700 dark:text-[#30A46C]"
                          : "text-[#57534E] dark:text-[#8E8E93]";
                    return (
                      <li
                        key={`${reason?.code}-${idx}`}
                        className="flex items-start justify-between gap-2 text-xs"
                      >
                        <span className="text-[#57534E] dark:text-[#D1D1D6] leading-snug">
                          {localizeReasonText(reason, lang) || reason?.code || "—"}
                        </span>
                        <span className={cx("font-semibold tabular-nums shrink-0", ptsClass)}>
                          {formatPoints(pts)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Кнопка «Детали операции» */}
              {activeEdge && onEdgeClick && (
                <div className="pt-1 flex justify-end">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onEdgeClick(activeEdge)}
                  >
                    {t(lang, "graph.txDetails")}
                  </Button>
                </div>
              )}
            </div>
          ) : (
            activeStepObj?.caption && (
              <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#8E8E93] tabular-nums">
                {localizeStepCaption(activeStepObj.caption, lang)}
              </p>
            )
          )}
        </div>
      )}

      {/* Легенда */}
      {!compact && (<div className="px-4 py-3 border-t border-[#E7E5E4] dark:border-[#232329] bg-white dark:bg-[#131316]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#57534E] dark:text-[#8E8E93]">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block w-3.5 h-3.5 rounded-[3px] border border-dashed border-[#A8A29E] dark:border-[#3A3A44] bg-white dark:bg-[#131316] shrink-0"
            />
            <span>{t(lang, "graph.legendVictim")}</span>
          </span>

          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block w-3.5 h-3.5 rounded-[3px] border border-[#F5A623] bg-amber-500/10 shrink-0"
            />
            <span>{t(lang, "graph.legendTransit")}</span>
          </span>

          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block w-3.5 h-3.5 rounded-[3px] border-2 border-[#E5484D] bg-[#E5484D]/10 shrink-0"
            />
            <span>{t(lang, "graph.legendSink")}</span>
          </span>

          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block w-3.5 h-3.5 rounded-[3px] border border-[#E7E5E4] dark:border-[#232329] bg-white dark:bg-[#131316] shrink-0"
            />
            <span>{t(lang, "graph.legendOther")}</span>
          </span>

          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1" aria-hidden="true">
              <span className="inline-block w-3 h-0.5 bg-[#E5484D] rounded-full" />
              <span className="inline-block w-3 h-0.5 bg-[#F5A623] rounded-full" />
              <span className="inline-block w-3 h-0.5 bg-[#A8A29E] rounded-full" />
            </span>
            <span>{t(lang, "graph.legendRisk")}</span>
          </span>

          <span className="inline-flex items-center gap-1 text-[#57534E] dark:text-[#8E8E93]">
            <span>{t(lang, "graph.legendDir")}</span>
          </span>
        </div>
      </div>)}
    </Card>
  );
}

export default GraphCanvas;
