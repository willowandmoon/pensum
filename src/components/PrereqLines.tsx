"use client";

import { useEffect, useState, RefObject, MutableRefObject } from "react";
import { Course, Status } from "@/lib/types";

interface Edge {
  id: string;
  from: string;
  to: string;
  kind: "prereq" | "coreq";
}

interface LinePath {
  id: string;
  d: string;
  kind: "prereq" | "coreq";
  color: string;
  start: [number, number];
  end: [number, number];
  endAngle: number;
}

/**
 * Convierte una polilínea ortogonal en un path SVG con esquinas redondeadas
 * limpias (arcos cuadráticos Q), sin deformar ni cruzar tarjetas.
 */
function buildRoundedPath(points: [number, number][], maxRadius = 14): string {
  if (points.length < 2) return "";
  if (points.length === 2) {
    return `M ${points[0][0]} ${points[0][1]} L ${points[1][0]} ${points[1][1]}`;
  }

  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1];

    const dx1 = x1 - x0;
    const dy1 = y1 - y0;
    const len1 = Math.hypot(dx1, dy1);

    const dx2 = x2 - x1;
    const dy2 = y2 - y1;
    const len2 = Math.hypot(dx2, dy2);

    if (len1 < 0.5 || len2 < 0.5) {
      d += ` L ${x1} ${y1}`;
      continue;
    }

    const r = Math.min(maxRadius, len1 / 2, len2 / 2);
    const sx = x1 - (dx1 / len1) * r;
    const sy = y1 - (dy1 / len1) * r;
    const ex = x1 + (dx2 / len2) * r;
    const ey = y1 + (dy2 / len2) * r;

    d += ` L ${sx} ${sy} Q ${x1} ${y1} ${ex} ${ey}`;
  }

  const last = points[points.length - 1];
  d += ` L ${last[0]} ${last[1]}`;
  return d;
}

function getLineColor(
  edge: Edge,
  hoveredCode: string,
  satisfied: boolean,
  isFolia: boolean
): string {
  if (edge.kind === "coreq") {
    return isFolia ? "#7c4f6b" : "var(--color-bubblegum)";
  }
  const isIncoming = edge.to === hoveredCode;
  if (isIncoming) {
    if (satisfied) return isFolia ? "#2f7d4b" : "var(--color-grass)";
    return isFolia ? "#c4771f" : "var(--color-tangerine)";
  }
  return isFolia ? "#235b73" : "var(--color-cobalt)";
}

export default function PrereqLines({
  courses,
  statuses,
  boardRef,
  cardRefs,
  hoveredCode,
  scale = 1,
  columnGap,
  rowGap,
  isFolia,
}: {
  courses: Course[];
  statuses: Record<string, Status>;
  boardRef: RefObject<HTMLDivElement | null>;
  cardRefs: MutableRefObject<Map<string, HTMLButtonElement>>;
  hoveredCode: string | null;
  scale?: number;
  columnGap: number;
  rowGap: number;
  isFolia: boolean;
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [pathsState, setPathsState] = useState<{ forCode: string | null; items: LinePath[] }>({
    forCode: null,
    items: [],
  });

  useEffect(() => {
    const board = boardRef.current;
    if (!board || !hoveredCode) return;

    const edges: Edge[] = [];
    for (const c of courses) {
      for (const p of c.prereqs) {
        if (p === hoveredCode || c.code === hoveredCode) {
          edges.push({ id: `${p}->${c.code}`, from: p, to: c.code, kind: "prereq" });
        }
      }
      for (const p of c.coreqs) {
        if (p === hoveredCode || c.code === hoveredCode) {
          edges.push({ id: `${p}~${c.code}`, from: p, to: c.code, kind: "coreq" });
        }
      }
    }

    function recompute() {
      const boardEl = boardRef.current;
      if (!boardEl || !hoveredCode) return;
      const boardRect = boardEl.getBoundingClientRect();
      setSize({ width: boardEl.scrollWidth, height: boardEl.scrollHeight });

      const next: LinePath[] = [];
      for (const edge of edges) {
        const fromEl = cardRefs.current.get(edge.from);
        const toEl = cardRefs.current.get(edge.to);
        if (!fromEl || !toEl) continue;

        const fr = fromEl.getBoundingClientRect();
        const tr = toEl.getBoundingClientRect();
        const s = scale || 1;
        const px = (v: number) => (v - boardRect.left) / s;
        const py = (v: number) => (v - boardRect.top) / s;

        const cardW = fr.width / s;
        const fromCx = px(fr.left + fr.width / 2);
        const toCx = px(tr.left + tr.width / 2);
        const sameColumn = Math.abs(fromCx - toCx) < cardW * 0.6;
        const yc1 = py(fr.top + fr.height / 2);
        const yc2 = py(tr.top + tr.height / 2);
        const sameRow = Math.abs(yc1 - yc2) < 2;

        const colPitch = cardW + columnGap;
        const colsBetween =
          colPitch > 0 ? Math.round(Math.abs(toCx - fromCx) / colPitch) - 1 : 0;
        const hasInterveningColumn = colsBetween > 0;

        const isPrereq = edge.kind === "prereq";
        const arrowPad = isPrereq ? 8 : 3;
        const startPad = 1;
        const cornerRadius = Math.min(14, Math.max(8, columnGap * 0.36));

        let d: string;
        let start: [number, number];
        let end: [number, number];
        let endAngle = 0;

        if (sameColumn) {
          const fromAbove = fr.top < tr.top;
          const dirY = fromAbove ? 1 : -1;
          const y1 = py(fromAbove ? fr.bottom : fr.top) + dirY * startPad;
          const y2 = py(fromAbove ? tr.top : tr.bottom) - dirY * arrowPad;
          start = [fromCx, y1];
          end = [fromCx, y2];
          endAngle = fromAbove ? 90 : -90;
          d = `M ${fromCx} ${y1} L ${fromCx} ${y2}`;
        } else if (!hasInterveningColumn && sameRow) {
          const fromLeft = fromCx < toCx;
          const dirX = fromLeft ? 1 : -1;
          const x1 = px(fromLeft ? fr.right : fr.left) + dirX * startPad;
          const x2 = px(fromLeft ? tr.left : tr.right) - dirX * arrowPad;
          start = [x1, yc1];
          end = [x2, yc2];
          endAngle = fromLeft ? 0 : 180;
          d = `M ${x1} ${yc1} L ${x2} ${yc2}`;
        } else if (!hasInterveningColumn) {
          // Columnas vecinas, distinta fila: codo ortogonal limpio centrado en el pasillo.
          const fromLeft = fromCx < toCx;
          const dirX = fromLeft ? 1 : -1;
          const rawX1 = px(fromLeft ? fr.right : fr.left);
          const rawX2 = px(fromLeft ? tr.left : tr.right);
          const x1 = rawX1 + dirX * startPad;
          const x2 = rawX2 - dirX * arrowPad;
          const midX = (rawX1 + rawX2) / 2;
          start = [x1, yc1];
          end = [x2, yc2];
          endAngle = fromLeft ? 0 : 180;
          d = buildRoundedPath(
            [
              [x1, yc1],
              [midX, yc1],
              [midX, yc2],
              [x2, yc2],
            ],
            cornerRadius
          );
        } else {
          // Columnas intermedias: viaja por los pasillos entre filas y columnas con esquinas suaves.
          const fromLeft = fromCx < toCx;
          const dirX = fromLeft ? 1 : -1;
          const rawX1 = px(fromLeft ? fr.right : fr.left);
          const rawX2 = px(fromLeft ? tr.left : tr.right);
          const x1 = rawX1 + dirX * startPad;
          const x2 = rawX2 - dirX * arrowPad;
          const exitX = rawX1 + dirX * (columnGap / 2);
          const entryX = rawX2 - dirX * (columnGap / 2);
          const goingDown = yc2 > yc1;
          const rowGapY = goingDown
            ? py(fr.bottom) + rowGap / 2
            : py(fr.top) - rowGap / 2;

          start = [x1, yc1];
          end = [x2, yc2];
          endAngle = fromLeft ? 0 : 180;
          d = buildRoundedPath(
            [
              [x1, yc1],
              [exitX, yc1],
              [exitX, rowGapY],
              [entryX, rowGapY],
              [entryX, yc2],
              [x2, yc2],
            ],
            Math.min(12, rowGap / 2 + 4, columnGap * 0.35)
          );
        }

        const satisfied = statuses[edge.from] === "completed";
        next.push({
          id: edge.id,
          d,
          kind: edge.kind,
          color: getLineColor(edge, hoveredCode, satisfied, isFolia),
          start,
          end,
          endAngle,
        });
      }
      setPathsState({ forCode: hoveredCode, items: next });
    }

    recompute();
    const raf = requestAnimationFrame(recompute);
    const ro = new ResizeObserver(recompute);
    ro.observe(board);
    window.addEventListener("resize", recompute);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", recompute);
    };
  }, [courses, statuses, hoveredCode, boardRef, cardRefs, scale, columnGap, rowGap, isFolia]);

  const activePaths =
    hoveredCode && pathsState.forCode === hoveredCode ? pathsState.items : [];
  if (activePaths.length === 0) return null;

  const haloColor = isFolia ? "#fcf7ef" : "var(--color-cream)";

  return (
    <svg
      key={hoveredCode}
      className="prereq-lines-fade pointer-events-none absolute left-0 top-0 z-[15]"
      width={size.width}
      height={size.height}
      style={{ overflow: "visible" }}
    >
      {activePaths.map((p) => {
        const isCoreq = p.kind === "coreq";
        const dash = isCoreq ? "9 8" : undefined;

        return (
          <g key={p.id}>
            {/* Resplandor suave del mismo color */}
            <path
              d={p.d}
              fill="none"
              stroke={p.color}
              strokeWidth={11}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity={0.14}
            />
            {/* Halo limpio para contraste */}
            <path
              d={p.d}
              fill="none"
              stroke={haloColor}
              strokeWidth={7.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity={0.92}
            />
            {/* Línea principal nítida */}
            <path
              d={p.d}
              fill="none"
              stroke={p.color}
              strokeWidth={4.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={dash}
            />
            {/* Nodo anillo de origen (estilo diagrama moderno) */}
            <circle
              cx={p.start[0]}
              cy={p.start[1]}
              r={5.5}
              fill={haloColor}
              stroke={p.color}
              strokeWidth={3.5}
            />
            {/* Destino: chevron abierto redondeado o anillo para correquisito */}
            {isCoreq ? (
              <circle
                cx={p.end[0]}
                cy={p.end[1]}
                r={5.5}
                fill={haloColor}
                stroke={p.color}
                strokeWidth={3.5}
              />
            ) : (
              <g transform={`translate(${p.end[0]} ${p.end[1]}) rotate(${p.endAngle})`}>
                <path
                  d="M -6 -7 L 3 0 L -6 7"
                  fill="none"
                  stroke={haloColor}
                  strokeWidth={7.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M -6 -7 L 3 0 L -6 7"
                  fill="none"
                  stroke={p.color}
                  strokeWidth={4.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
