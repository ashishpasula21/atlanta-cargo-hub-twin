import type { AssetKind, PlacementSlot, SlotRole, Vec3 } from "./types";

/**
 * Deterministic placement only. Nothing here calls Math.random() — every
 * position is a pure function of zoneId/workCellId/role/index, hashed into
 * a stable pseudo-random offset. Same inputs always produce the same
 * layout, so slots never jump or reshuffle on re-render, and the "jitter"
 * is bounded (never more than ~10% of slot spacing) so it reads as
 * "hand-placed with slight imperfection," not scattered.
 */
function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seededUnit(seed: string): number {
  return (hashStr(seed) % 10000) / 10000; // deterministic 0..1
}

export function seededJitter(seed: string, magnitude: number): number {
  return (seededUnit(seed) - 0.5) * 2 * magnitude;
}

interface RowOpts {
  zoneId: string;
  workCellId: string;
  role: SlotRole;
  assetKind: AssetKind;
  start: [number, number];
  axis: "x" | "z";
  count: number;
  spacing: number;
  rotationY: number;
  jitterFrac?: number;
  taskTarget?: Vec3;
}

/** A single row/queue of slots along one axis — used for queues, staging
 * rows, sort lanes, and dock-aligned rows. */
export function rowSlots(opts: RowOpts): PlacementSlot[] {
  const { zoneId, workCellId, role, assetKind, start, axis, count, spacing, rotationY, jitterFrac = 0.08, taskTarget } = opts;
  const slots: PlacementSlot[] = [];
  for (let i = 0; i < count; i++) {
    const jitter = seededJitter(`${zoneId}:${workCellId}:${role}:${i}`, spacing * jitterFrac);
    const along = i * spacing + jitter;
    const pos: Vec3 = axis === "x" ? [start[0] + along, 0, start[1]] : [start[0], 0, start[1] + along];
    slots.push({
      id: `${zoneId}-${workCellId}-${role}-${i}`,
      zoneId,
      workCellId,
      role,
      position: pos,
      rotationY,
      activationOrder: i,
      assetKind,
      taskTarget,
    });
  }
  return slots;
}

interface GridOpts {
  zoneId: string;
  workCellId: string;
  role: SlotRole;
  assetKind: AssetKind;
  center: [number, number];
  cols: number;
  rows: number;
  spacingX: number;
  spacingZ: number;
  rotationY: number;
  jitterFrac?: number;
}

/** A small grid cluster around a work-cell anchor — used for build
 * positions, sort stations, and destination cells. */
export function gridSlots(opts: GridOpts): PlacementSlot[] {
  const { zoneId, workCellId, role, assetKind, center, cols, rows, spacingX, spacingZ, rotationY, jitterFrac = 0.08 } = opts;
  const slots: PlacementSlot[] = [];
  let i = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const jx = seededJitter(`${zoneId}:${workCellId}:${role}:${i}:x`, spacingX * jitterFrac);
      const jz = seededJitter(`${zoneId}:${workCellId}:${role}:${i}:z`, spacingZ * jitterFrac);
      const x = center[0] + (c - (cols - 1) / 2) * spacingX + jx;
      const z = center[1] + (r - (rows - 1) / 2) * spacingZ + jz;
      slots.push({
        id: `${zoneId}-${workCellId}-${role}-${i}`,
        zoneId,
        workCellId,
        role,
        position: [x, 0, z],
        rotationY,
        activationOrder: i,
        assetKind,
      });
      i++;
    }
  }
  return slots;
}
