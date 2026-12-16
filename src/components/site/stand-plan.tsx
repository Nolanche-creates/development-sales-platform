"use client";

import { useMemo, useState } from "react";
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
  const pad = 8;
  return { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + pad * 2, h: Math.max(...ys) - Math.min(...ys) + pad * 2 };
}

function centre(shape: PlanShape): [number, number] {
  if (shape.type === "rect") return [shape.x + shape.width / 2, shape.y + shape.height / 2];
  const n = shape.points.length;
  return [shape.points.reduce((a, [x]) => a + x, 0) / n, shape.points.reduce((a, [, y]) => a + y, 0) / n];
}

export function StandPlan({ stands, statuses }: { stands: PublicStand[]; statuses: StandStatus[] }) {
  const { standIds, toggleStand } = useEnquiry();
  const groups = useMemo(() => [...new Set(stands.map((s) => phaseGroup(s.phase)))].sort(), [stands]);
  const [group, setGroup] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  if (stands.length === 0) return <p className="mt-6 text-lg">{copy.site.standsNone}</p>;

  const shown = stands.filter((s) => !group || phaseGroup(s.phase) === group);
  const open = stands.find((s) => s.id === openId) ?? null;
  const withShapes = shown.filter((s): s is PublicStand & { plan_shape: PlanShape } => s.plan_shape !== null);
  const useDrawing = withShapes.length === shown.length && shown.length > 0;

  return (
    <div className="mt-6">
      {groups.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-2" role="group" aria-label={copy.site.phase}>
          {[null, ...groups].map((g) => (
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

      {useDrawing ? (
        <PlanDrawing stands={withShapes} selected={standIds} onOpen={setOpenId} />
      ) : (
        <div className="mt-4 flex flex-col gap-6">
          {groups
            .filter((g) => !group || g === group)
            .map((g) => (
              <section key={g}>
                {groups.length > 1 && <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide">{g}</h3>}
                <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6">
                  {shown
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

function PlanDrawing({
  stands,
  selected,
  onOpen,
}: {
  stands: (PublicStand & { plan_shape: PlanShape })[];
  selected: string[];
  onOpen: (id: string) => void;
}) {
  const box = shapeBounds(stands.map((s) => s.plan_shape));
  return (
    <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} className="mt-4 h-auto w-full touch-manipulation" role="img" aria-label={copy.site.standsTitle}>
      {stands.map((s) => {
        const style = STATUS_STYLE[s.status];
        const isSelected = selected.includes(s.id);
        const [cx, cy] = centre(s.plan_shape);
        const common = {
          fill: isSelected ? "var(--site-accent)" : style.fill,
          stroke: "#000",
          strokeWidth: isSelected ? 3 : 1,
          className: "cursor-pointer",
          onClick: () => onOpen(s.id),
        };
        return (
          <g key={s.id} role="button" tabIndex={0} aria-label={`${copy.site.erf} ${s.erf_number}`} onKeyDown={(e) => e.key === "Enter" && onOpen(s.id)}>
            {s.plan_shape.type === "rect" ? (
              <rect x={s.plan_shape.x} y={s.plan_shape.y} width={s.plan_shape.width} height={s.plan_shape.height} rx={3} {...common} />
            ) : (
              <polygon points={s.plan_shape.points.map((p) => p.join(",")).join(" ")} {...common} />
            )}
            <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle" fontSize={12} fontWeight={700} fill={isSelected ? "#000" : style.text} pointerEvents="none">
              {s.erf_number}
            </text>
          </g>
        );
      })}
    </svg>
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
