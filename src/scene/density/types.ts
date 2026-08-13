export type SlotRole =
  | "staff_station"
  | "staff_walking"
  | "cargo_queue"
  | "cargo_staging"
  | "uld_build"
  | "sort_lane"
  | "equipment_stop"
  | "equipment_route"
  | "rack"
  | "exception_area"
  | "safety_clearance";

export type Vec3 = [number, number, number];
export type AssetKind = "pallet" | "box" | "staffStatic" | "forkliftStatic" | "rack";

export interface PlacementSlot {
  id: string;
  zoneId: string;
  workCellId: string;
  role: SlotRole;
  position: Vec3;
  rotationY: number;
  activationOrder: number;
  taskTarget?: Vec3;
  assetKind: AssetKind;
}

export interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WorkCellSpec {
  id: string;
  zoneId: string;
  type: string;
  anchor: Vec3;
  rotationY: number;
  footprint: [number, number];
  staffSlots: PlacementSlot[];
  cargoSlots: PlacementSlot[];
  equipmentSlots: PlacementSlot[];
}

export interface ZoneActivityConfig {
  zoneId: string;
  localBounds: Rect;
  aisleAreas: Rect[];
  labelClearanceAreas: Rect[];
  workCells: WorkCellSpec[];
  visualProxyCounts: {
    staff: [number, number];
    cargo: [number, number];
    equipment: [number, number];
  };
}
