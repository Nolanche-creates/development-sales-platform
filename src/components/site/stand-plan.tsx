"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { copy } from "@/copy/en";
import type { StandStatus } from "@/lib/domain";
import { formatArea, formatRand } from "@/lib/format";
import type { PlanShape, PublicStand } from "@/lib/site/data";
import { useEnquiry } from "./enquiry-context";

const STATUS_STYLE: Record<StandStatus, { fill: string; text: string; tile: string }> = {
  available: { fill: "#ffffff", text: "#000000", tile: "bg-white text-black border-black" },
  reserved: { fill: "#fff3a3", text: "#000000", tile: "bg-[#fff3a3] text-black border-black/40" },
  under_offer: { fill: "#d4d4d4", text: "#000000", tile: "bg-neutral-300 text-black border-neutral-400" },
  sold: { fill: "#000000", text: "#ffffff", tile: "bg-black text-white border-black" },
  withdrawn: { fill: "#f5f5f5", text: "#9a9a9a", tile: "bg-neutral-100 text-neutral-400 border-neutral-200" },
};

/** Phase "1D (1A)" belongs to phase 1; "2B" to phase 2. Used to group stands. */
function phaseGroup(phase: string | null): string {
  const match = phase?.match(/^\s*(\d+)/);
  return match ? `${copy.site.phase} ${match[1]}` : (phase ?? "");
}

function shapeBounds(shapes: PlanShape[]) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const shape of shapes) {
    if (shape.type === "rect") {
      xs.push(shape.x, shape.x + shape.width);
      ys.push(shape.y, shape.y + shape.height);
    } else {
      for (const [x, y] of shape.points) {
        xs.push(x);
        ys.push(y);
      }
    }
  }
  const pad = 12;
  return { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + pad * 2, h: Math.max(...ys) - Math.min(...ys) + pad * 2 };
}

function centre(shape: PlanShape): [number, number] {
  if (shape.type === "rect") return [shape.x + shape.width / 2, shape.y + shape.height / 2];
  const n = shape.points.length;
  return [shape.points.reduce((a, [x]) => a + x, 0) / n, shape.points.reduce((a, [, y]) => a + y, 0) / n];
}

type ShapedStand = PublicStand & { plan_shape: PlanShape };
type Box = { x: number; y: number; w: number; h: number };

export function StandPlan({ stands, statuses }: { stands: PublicStand[]; statuses: StandStatus[] }) {
  const { standIds, toggleStand } = useEnquiry();
  const groups = useMemo(() => [...new Set(stands.map((s) => phaseGroup(s.phase)))].sort(), [stands]);
  const shaped = useMemo(() => stands.filter((s): s is ShapedStand => s.plan_shape !== null), [stands]);
  // A real site plan covers a big estate, so start on one phase where plots are big enough to tap.
  const [group, setGroup] = useState<string | null>(() => (shaped.length > 0 && groups.length > 1 ? groups[0] : null));
  const [openId, setOpenId] = useState<string | null>(null);

  if (stands.length === 0) return <p className="mt-6 text-lg">{copy.site.standsNone}</p>;

  const inGroup = (s: PublicStand) => !group || phaseGroup(s.phase) === group;
  const open = stands.find((s) => s.id === openId) ?? null;
  const focus = shaped.filter(inGroup);
  const tiles = shaped.length > 0 ? stands.filter((s) => s.plan_shape === null && inGroup(s)) : stands.filter(inGroup);

  return (
    <div className="mt-6">
      {groups.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-2" role="group" aria-label={copy.site.phase}>
          {[...groups, null].map((g) => (
            <button
              key={g ?? "all"}
              type="button"
              onClick={() => setGroup(g)}
              aria-pressed={group === g}
              className={`shrink-0 rounded-full border-2 border-black px-4 py-2 text-sm font-semibold ${group === g ? "bg-black text-white" : "bg-white"}`}
            >
              {g ?? copy.site.allPhases}
            </button>
          ))}
        </div>
      )}

      {statuses.length > 1 && (
        <ul className="mt-3 flex flex-wrap gap-3 text-sm">
          {statuses.map((s) => (
            <li key={s} className="flex items-center gap-2">
              <span className={`inline-block h-4 w-4 rounded border ${STATUS_STYLE[s].tile}`} />
              {copy.standStatus[s]}
            </li>
          ))}
        </ul>
      )}

      {shaped.length > 0 && (
        <PlanDrawing
          key={group ?? "all"}
          stands={shaped}
          focus={focus.length > 0 ? focus : shaped}
          selected={standIds}
          openId={openId}
          onOpen={setOpenId}
        />
      )}

      {tiles.length > 0 && (
        <div className="mt-4 flex flex-col gap-6">
          {shaped.length > 0 && <h3 className="text-sm font-semibold uppercase tracking-wide">{copy.site.notOnPlan}</h3>}
          {groups
            .filter((g) => tiles.some((s) => phaseGroup(s.phase) === g))
            .map((g) => (
              <section key={g}>
                {groups.length > 1 && <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide">{g}</h3>}
                <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6">
                  {tiles
                    .filter((s) => phaseGroup(s.phase) === g)
                    .map((s) => {
                      const selected = standIds.includes(s.id);
                      return (
                        <li key={s.id}>
                          <button
                            type="button"
                            onClick={() => setOpenId(s.id)}
                            className={`flex w-full flex-col items-start rounded-lg border-2 px-2 py-2 text-left ${STATUS_STYLE[s.status].tile} ${selected ? "ring-4 ring-[var(--site-accent)]" : ""}`}
                            aria-label={`${copy.site.erf} ${s.erf_number}, ${copy.standStatus[s.status]}`}
                          >
                            <span className="text-sm font-bold">{s.erf_number}</span>
                            <span className="text-xs opacity-80">{formatArea(s.size_m2)}</span>
                          </button>
                        </li>
                      );
                    })}
                </ul>
              </section>
            ))}
        </div>
      )}

      {open && (
        <StandDetails
          stand={open}
          selected={standIds.includes(open.id)}
          onToggle={() => toggleStand(open.id)}
          onClose={() => setOpenId(null)}
        />
      )}
    </div>
  );
}

/** Fits a box into the drawing area's proportions (width / height), keeping its centre. */
function fitBox(box: Box, aspect: number): Box {
  const w = Math.max(box.w, box.h * aspect);
  const h = w / aspect;
  return { x: box.x + box.w / 2 - w / 2, y: box.y + box.h / 2 - h / 2, w, h };
}

/** Zooms the view around a point (in plan units). factor < 1 zooms in. */
function zoomBox(view: Box, factor: number, at: [number, number], limits: { min: number; max: number }): Box {
  const w = Math.min(limits.max, Math.max(limits.min, view.w * factor));
  const f = w / view.w;
  const h = view.h * f;
  return { x: at[0] - (at[0] - view.x) * f, y: at[1] - (at[1] - view.y) * f, w, h };
}

function PlanDrawing({
  stands,
  focus,
  selected,
  openId,
  onOpen,
}: {
  stands: ShapedStand[];
  focus: ShapedStand[];
  selected: string[];
  openId: string | null;
  onOpen: (id: string) => void;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const home = useMemo(() => shapeBounds(focus.map((s) => s.plan_shape)), [focus]);
  const world = useMemo(() => shapeBounds(stands.map((s) => s.plan_shape)), [stands]);
  // Erf numbers are sized to the typical stand, whatever units the plan uses.
  const labelSize = useMemo(() => {
    const sides = stands.map((s) => {
      const b = shapeBounds([s.plan_shape]);
      return Math.min(b.w, b.h) - 24;
    });
    sides.sort((a, b) => a - b);
    return Math.max(1, sides[Math.floor(sides.length / 2)] * 0.28);
  }, [stands]);
  const [view, setView] = useState<Box | null>(null);
  const pointers = useRef(new Map<number, [number, number]>());
  const gesture = useRef<{ moved: boolean; start: [number, number]; pinch?: number }>({ moved: false, start: [0, 0] });

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const aspect = size ? size.w / size.h : 4 / 3;
  const current = view ?? fitBox(home, aspect);
  const limits = { min: 40, max: Math.max(world.w, world.h * aspect) * 1.2 };
  const pxPerUnit = size ? size.w / current.w : 0;
  const showLabels = labelSize * pxPerUnit >= 9;

  const toPlan = (clientX: number, clientY: number): [number, number] => {
    const rect = svgRef.current!.getBoundingClientRect();
    return [current.x + ((clientX - rect.left) / rect.width) * current.w, current.y + ((clientY - rect.top) / rect.height) * current.h];
  };

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    // Wheel zoom needs a non-passive listener so the page doesn't scroll at the same time.
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      setView((v) => {
        const base = v ?? fitBox(home, rect.width / rect.height);
        const at: [number, number] = [base.x + ((e.clientX - rect.left) / rect.width) * base.w, base.y + ((e.clientY - rect.top) / rect.height) * base.h];
        return zoomBox(base, e.deltaY > 0 ? 1.2 : 1 / 1.2, at, limits);
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  const onPointerDown = (e: React.PointerEvent) => {
    pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.current.size === 1) gesture.current = { moved: false, start: [e.clientX, e.clientY] };
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current.pinch = Math.hypot(a[0] - b[0], a[1] - b[1]);
      gesture.current.moved = true;
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const last = pointers.current.get(e.pointerId);
    if (!last || !size) return;
    const next: [number, number] = [e.clientX, e.clientY];
    pointers.current.set(e.pointerId, next);
    if (Math.hypot(next[0] - gesture.current.start[0], next[1] - gesture.current.start[1]) > 6) gesture.current.moved = true;
    if (!gesture.current.moved) return;

    if (pointers.current.size >= 2 && gesture.current.pinch) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const mid = toPlan((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      setView(zoomBox(current, gesture.current.pinch / distance, mid, limits));
      gesture.current.pinch = distance;
    } else if (pointers.current.size === 1) {
      const scale = current.w / size.w;
      setView({ ...current, x: current.x - (next[0] - last[0]) * scale, y: current.y - (next[1] - last[1]) * scale });
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) gesture.current.pinch = undefined;
  };

  const zoomButton = (factor: number) => setView(zoomBox(current, factor, [current.x + current.w / 2, current.y + current.h / 2], limits));

  return (
    <div className="relative mt-4">
      <svg
        ref={svgRef}
        viewBox={`${current.x} ${current.y} ${current.w} ${current.h}`}
        className="block h-[62vh] max-h-[560px] min-h-[320px] w-full cursor-grab touch-none select-none rounded-2xl border-2 border-black bg-neutral-100"
        role="img"
        aria-label={copy.site.standsTitle}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={onPointerUp}
      >
        {stands.map((s) => {
          const style = STATUS_STYLE[s.status];
          const isSelected = selected.includes(s.id);
          const isOpen = s.id === openId;
          const [cx, cy] = centre(s.plan_shape);
          const common = {
            fill: isSelected ? "var(--site-accent)" : style.fill,
            stroke: "#000",
            strokeWidth: isOpen || isSelected ? 3 : 1.2,
            vectorEffect: "non-scaling-stroke" as const,
            className: "cursor-pointer",
            onClick: () => {
              if (gesture.current.moved) return;
              // Too small to tap with confidence: zoom in on it first.
              const b = shapeBounds([s.plan_shape]);
              const smallest = Math.min(b.w, b.h) - 24;
              if (size && smallest * pxPerUnit < 30) {
                // Zoom so the stand is about 70 pixels across, centred on it.
                const w = Math.max(limits.min, (smallest * size.w) / 70);
                const h = w / aspect;
                setView({ x: cx - w / 2, y: cy - h / 2, w, h });
              } else onOpen(s.id);
            },
          };
          return (
            <g key={s.id} role="button" tabIndex={0} className="outline-none" aria-label={`${copy.site.erf} ${s.erf_number}`} onKeyDown={(e) => e.key === "Enter" && onOpen(s.id)}>
              {s.plan_shape.type === "rect" ? (
                <rect x={s.plan_shape.x} y={s.plan_shape.y} width={s.plan_shape.width} height={s.plan_shape.height} rx={3} {...common} />
              ) : (
                <polygon points={s.plan_shape.points.map((p) => p.join(",")).join(" ")} {...common} />
              )}
              {showLabels && (
                <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle" fontSize={labelSize} fontWeight={700} fill={isSelected ? "#000" : style.text} pointerEvents="none">
                  {s.erf_number}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="absolute top-3 right-3 flex flex-col gap-2">
        <button type="button" onClick={() => zoomButton(1 / 1.6)} aria-label={copy.site.zoomIn} className="h-11 w-11 rounded-full border-2 border-black bg-white text-2xl font-bold leading-none shadow">
          +
        </button>
        <button type="button" onClick={() => zoomButton(1.6)} aria-label={copy.site.zoomOut} className="h-11 w-11 rounded-full border-2 border-black bg-white text-2xl font-bold leading-none shadow">
          −
        </button>
        <button type="button" onClick={() => setView(null)} aria-label={copy.site.resetView} title={copy.site.resetView} className="h-11 w-11 rounded-full border-2 border-black bg-white text-lg font-bold leading-none shadow">
          ⤢
        </button>
      </div>
      <p className="mt-2 text-sm text-neutral-600">{copy.site.planHint}</p>
    </div>
  );
}

function StandDetails({
  stand,
  selected,
  onToggle,
  onClose,
}: {
  stand: PublicStand;
  selected: boolean;
  onToggle: () => void;
  onClose: () => void;
}) {
  const canEnquire = stand.status === "available" || stand.status === "reserved";
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t-4 border-[var(--site-accent)] bg-white p-5 shadow-2xl sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-96 sm:rounded-2xl sm:border-4" role="dialog" aria-label={`${copy.site.erf} ${stand.erf_number}`}>
      <div className="flex items-start justify-between gap-4">
        <h3 className="text-2xl font-bold">
          {copy.site.erf} {stand.erf_number}
        </h3>
        <button type="button" onClick={onClose} className="text-sm underline underline-offset-4">
          {copy.site.close}
        </button>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-y-2 text-base">
        {stand.phase && (
          <>
            <dt className="text-neutral-500">{copy.site.phase}</dt>
            <dd>{stand.phase}</dd>
          </>
        )}
        <dt className="text-neutral-500">{copy.site.size}</dt>
        <dd>{formatArea(stand.size_m2) || copy.site.toBeConfirmed}</dd>
        <dt className="text-neutral-500">{copy.site.price}</dt>
        <dd className="font-semibold">{stand.price !== null ? formatRand(stand.price) : copy.site.priceOnRequest}</dd>
        <dt className="text-neutral-500">{copy.site.status}</dt>
        <dd>{copy.standStatus[stand.status]}</dd>
      </dl>
      {canEnquire && (
        <button
          type="button"
          onClick={() => {
            onToggle();
            onClose();
          }}
          className={`mt-5 w-full rounded-full px-6 py-3 font-semibold ${selected ? "border-2 border-black bg-white" : "bg-[var(--site-accent)] text-black"}`}
        >
          {selected ? copy.site.removeFromEnquiry : copy.site.addToEnquiry}
        </button>
      )}
    </div>
  );
}
