import { zones as zoneDefs } from "../zones";
import { gridSlots, rowSlots } from "./placementGenerator";
import type { Rect, WorkCellSpec, ZoneActivityConfig } from "./types";

function zoneBounds(zoneId: string): Rect {
  const z = zoneDefs.find((zd) => zd.id === zoneId)!;
  return {
    minX: z.x - z.width / 2,
    maxX: z.x + z.width / 2,
    minZ: z.z - z.depth / 2,
    maxZ: z.z + z.depth / 2,
  };
}

function sum(slotsArrays: { length: number }[][]): number {
  return slotsArrays.reduce((n, arr) => n + arr.reduce((m, a) => m + a.length, 0), 0);
}

// ---------------------------------------------------------------------
// Reserved space, per zone: existing choreography already owns these rows
// (dock line, interior hand-off point, conveyor lanes, forklift routes),
// so work cells below are deliberately placed in the *remaining* floor —
// mainly the back third of each zone (z 4.5..7.5) plus side columns —
// which is what keeps a clear central aisle rather than paving the whole
// floor. See WarehouseScene.tsx: DOCK_Z=13 (outside the zone, at the
// truck yard), INTERIOR_Z=-5 (hand-off), conveyor/shuttle rows at
// z ≈ -6..4.
// ---------------------------------------------------------------------

function acceptanceConfig(): ZoneActivityConfig {
  const zoneId = "acceptance";
  const b = zoneBounds(zoneId);

  const screeningA: WorkCellSpec = {
    id: "screening-k9",
    zoneId,
    type: "screening_line",
    anchor: [-30, 0, 5.5],
    rotationY: 0,
    footprint: [3, 3],
    staffSlots: rowSlots({ zoneId, workCellId: "screening-k9", role: "staff_station", assetKind: "staffStatic", start: [-30.6, 4.3], axis: "x", count: 2, spacing: 1.4, rotationY: Math.PI }),
    cargoSlots: gridSlots({ zoneId, workCellId: "screening-k9", role: "cargo_queue", assetKind: "box", center: [-30, 6.6], cols: 2, rows: 2, spacingX: 1.4, spacingZ: 1.3, rotationY: 0 }),
    equipmentSlots: [],
  };

  const screeningB: WorkCellSpec = {
    id: "screening-xray",
    zoneId,
    type: "screening_line",
    anchor: [-26, 0, 5.5],
    rotationY: 0,
    footprint: [3, 3],
    staffSlots: rowSlots({ zoneId, workCellId: "screening-xray", role: "staff_station", assetKind: "staffStatic", start: [-26.6, 4.3], axis: "x", count: 2, spacing: 1.4, rotationY: Math.PI }),
    cargoSlots: gridSlots({ zoneId, workCellId: "screening-xray", role: "cargo_queue", assetKind: "box", center: [-26, 6.6], cols: 2, rows: 2, spacingX: 1.4, spacingZ: 1.3, rotationY: 0 }),
    equipmentSlots: [],
  };

  const inboundStaging: WorkCellSpec = {
    id: "inbound-staging",
    zoneId,
    type: "cargo_staging",
    anchor: [-22, 0, 6.8],
    rotationY: Math.PI / 2,
    footprint: [6, 1.6],
    staffSlots: [{ id: "acceptance-inbound-staging-staff_station-0", zoneId, workCellId: "inbound-staging", role: "staff_station", position: [-19.6, 0, 7], rotationY: -Math.PI / 2, activationOrder: 0, assetKind: "staffStatic" }],
    cargoSlots: rowSlots({ zoneId, workCellId: "inbound-staging", role: "cargo_staging", assetKind: "pallet", start: [-24.5, 6.8], axis: "x", count: 6, spacing: 1.35, rotationY: Math.PI / 2 }),
    equipmentSlots: [],
  };

  const exceptionInspect: WorkCellSpec = {
    id: "exception-inspect",
    zoneId,
    type: "exception_area",
    anchor: [-30.5, 0, -6.8],
    rotationY: 0,
    footprint: [3, 1.6],
    staffSlots: [{ id: "acceptance-exception-inspect-staff_station-0", zoneId, workCellId: "exception-inspect", role: "staff_station", position: [-31.6, 0, -7.2], rotationY: Math.PI / 2, activationOrder: 0, assetKind: "staffStatic" }],
    cargoSlots: rowSlots({ zoneId, workCellId: "exception-inspect", role: "exception_area", assetKind: "box", start: [-30.5, -7.2], axis: "x", count: 3, spacing: 1.1, rotationY: 0 }),
    equipmentSlots: [],
  };

  const equipmentParking: WorkCellSpec = {
    id: "equipment-parking",
    zoneId,
    type: "equipment_stop",
    anchor: [-20, 0, -7],
    rotationY: Math.PI / 2,
    footprint: [3, 1.5],
    staffSlots: [],
    cargoSlots: [],
    equipmentSlots: rowSlots({ zoneId, workCellId: "equipment-parking", role: "equipment_stop", assetKind: "forkliftStatic", start: [-20.8, -7], axis: "x", count: 1, spacing: 1.6, rotationY: Math.PI / 2 }),
  };

  const workCells = [screeningA, screeningB, inboundStaging, exceptionInspect, equipmentParking];
  return {
    zoneId,
    localBounds: b,
    aisleAreas: [{ minX: b.minX, maxX: b.maxX, minZ: -3.5, maxZ: 3.5 }],
    labelClearanceAreas: [{ minX: b.minX, maxX: b.maxX, minZ: b.maxZ - 1.2, maxZ: b.maxZ }],
    workCells,
    visualProxyCounts: { staff: [7, 9], cargo: [18, 24], equipment: [2, 3] },
  };
}

function buildUpConfig(): ZoneActivityConfig {
  const zoneId = "buildup";
  const b = zoneBounds(zoneId);
  const destCenters: [number, number][] = [[-17, 6], [-14, 6], [-10.5, 6], [-7, 6]];
  const destCells: WorkCellSpec[] = destCenters.map(([x, z], i) => ({
    id: `dest-${i}`,
    zoneId,
    type: "uld_build",
    anchor: [x, 0, z],
    rotationY: 0,
    footprint: [2.6, 3],
    staffSlots: gridSlots({ zoneId, workCellId: `dest-${i}`, role: "staff_station", assetKind: "staffStatic", center: [x, z - 1.6], cols: i < 2 ? 2 : 1, rows: 1, spacingX: 1.2, spacingZ: 1, rotationY: 0 }),
    cargoSlots: gridSlots({ zoneId, workCellId: `dest-${i}`, role: "uld_build", assetKind: "pallet", center: [x, z], cols: 2, rows: 2, spacingX: 1.2, spacingZ: 1.2, rotationY: 0 }),
    equipmentSlots: [],
  }));

  const uldScale: WorkCellSpec = {
    id: "uld-scale",
    zoneId,
    type: "uld_build",
    anchor: [-12, 0, 1.5],
    rotationY: Math.PI / 2,
    footprint: [5, 1.6],
    staffSlots: [{ id: "buildup-uld-scale-staff_station-0", zoneId, workCellId: "uld-scale", role: "staff_station", position: [-9.4, 0, 1.5], rotationY: -Math.PI / 2, activationOrder: 0, assetKind: "staffStatic" }],
    cargoSlots: rowSlots({ zoneId, workCellId: "uld-scale", role: "cargo_queue", assetKind: "pallet", start: [-14.5, 1.5], axis: "x", count: 3, spacing: 1.3, rotationY: Math.PI / 2 }),
    equipmentSlots: [],
  };

  const emptyUldStaging: WorkCellSpec = {
    id: "empty-uld-staging",
    zoneId,
    type: "cargo_staging",
    anchor: [-12, 0, -7],
    rotationY: Math.PI / 2,
    footprint: [7, 1.4],
    staffSlots: [],
    cargoSlots: rowSlots({ zoneId, workCellId: "empty-uld-staging", role: "cargo_staging", assetKind: "pallet", start: [-16.5, -7], axis: "x", count: 6, spacing: 1.35, rotationY: Math.PI / 2 }),
    equipmentSlots: [],
  };

  const equipmentParking: WorkCellSpec = {
    id: "equipment-parking",
    zoneId,
    type: "equipment_stop",
    anchor: [-6, 0, -7],
    rotationY: Math.PI / 2,
    footprint: [3, 1.5],
    staffSlots: [],
    cargoSlots: [],
    equipmentSlots: rowSlots({ zoneId, workCellId: "equipment-parking", role: "equipment_stop", assetKind: "forkliftStatic", start: [-6, -7], axis: "x", count: 2, spacing: 1.8, rotationY: Math.PI / 2 }),
  };

  const workCells = [...destCells, uldScale, emptyUldStaging, equipmentParking];
  return {
    zoneId,
    localBounds: b,
    aisleAreas: [{ minX: b.minX, maxX: b.maxX, minZ: -3.5, maxZ: 3.5 }],
    labelClearanceAreas: [{ minX: b.minX, maxX: b.maxX, minZ: b.maxZ - 1.2, maxZ: b.maxZ }],
    workCells,
    visualProxyCounts: { staff: [10, 12], cargo: [28, 36], equipment: [3, 4] },
  };
}

function breakDownConfig(): ZoneActivityConfig {
  const zoneId = "breakdown";
  const b = zoneBounds(zoneId);
  const laneCenters: [number, number][] = [[-3, 6.2], [0, 6.2], [3.5, 6.2], [7, 6.2]];
  const sortLanes: WorkCellSpec[] = laneCenters.map(([x, z], i) => ({
    id: `sort-lane-${i}`,
    zoneId,
    type: "sort_lane",
    anchor: [x, 0, z],
    rotationY: Math.PI / 2,
    footprint: [1.6, 3],
    staffSlots: [{ id: `breakdown-sort-lane-${i}-staff_station-0`, zoneId, workCellId: `sort-lane-${i}`, role: "staff_station", position: [x, 0, z - 1.9], rotationY: 0, activationOrder: 0, assetKind: "staffStatic" }],
    cargoSlots: rowSlots({ zoneId, workCellId: `sort-lane-${i}`, role: "sort_lane", assetKind: "box", start: [x, 5.3], axis: "z", count: 4, spacing: 0.85, rotationY: Math.PI / 2 }),
    equipmentSlots: [],
  }));

  const breakdownStations: WorkCellSpec[] = [
    { x: -1, z: -6.5 },
    { x: 5, z: -6.5 },
  ].map(({ x, z }, i) => ({
    id: `breakdown-station-${i}`,
    zoneId,
    type: "sort_lane",
    anchor: [x, 0, z],
    rotationY: 0,
    footprint: [3, 2.6],
    staffSlots: gridSlots({ zoneId, workCellId: `breakdown-station-${i}`, role: "staff_station", assetKind: "staffStatic", center: [x, z - 1.5], cols: 2, rows: 1, spacingX: 1.3, spacingZ: 1, rotationY: 0 }),
    cargoSlots: gridSlots({ zoneId, workCellId: `breakdown-station-${i}`, role: "cargo_queue", assetKind: "box", center: [x, z], cols: 3, rows: 2, spacingX: 1, spacingZ: 1, rotationY: 0 }),
    equipmentSlots: [],
  }));

  const exceptionLane: WorkCellSpec = {
    id: "exception-recheck",
    zoneId,
    type: "exception_area",
    anchor: [1, 0, -1],
    rotationY: 0,
    footprint: [3, 1.4],
    staffSlots: [{ id: "breakdown-exception-recheck-staff_station-0", zoneId, workCellId: "exception-recheck", role: "staff_station", position: [1, 0, -1.9], rotationY: Math.PI, activationOrder: 0, assetKind: "staffStatic" }],
    cargoSlots: rowSlots({ zoneId, workCellId: "exception-recheck", role: "exception_area", assetKind: "box", start: [-0.5, -0.6], axis: "x", count: 4, spacing: 1, rotationY: 0 }),
    equipmentSlots: [],
  };

  const equipmentParking: WorkCellSpec = {
    id: "equipment-parking",
    zoneId,
    type: "equipment_stop",
    anchor: [7, 0, -1],
    rotationY: Math.PI / 2,
    footprint: [2, 1.5],
    staffSlots: [],
    cargoSlots: [],
    equipmentSlots: rowSlots({ zoneId, workCellId: "equipment-parking", role: "equipment_stop", assetKind: "forkliftStatic", start: [7, -1], axis: "x", count: 2, spacing: 1.8, rotationY: -Math.PI / 2 }),
  };

  const workCells = [...sortLanes, ...breakdownStations, exceptionLane, equipmentParking];
  return {
    zoneId,
    localBounds: b,
    aisleAreas: [{ minX: b.minX, maxX: b.maxX, minZ: -3.5, maxZ: 3.5 }],
    labelClearanceAreas: [{ minX: b.minX, maxX: b.maxX, minZ: b.maxZ - 1.2, maxZ: b.maxZ }],
    workCells,
    visualProxyCounts: { staff: [10, 12], cargo: [30, 40], equipment: [3, 4] },
  };
}

function shipmentConfig(): ZoneActivityConfig {
  const zoneId = "shipment";
  const b = zoneBounds(zoneId);
  const flightRows: [number, number][] = [[11.5, 6.5], [14, 6.5], [16.5, 6.5], [19, 6.5]];
  const stagingRows: WorkCellSpec[] = flightRows.map(([x, z], i) => ({
    id: `flight-row-${i}`,
    zoneId,
    type: "cargo_staging",
    anchor: [x, 0, z],
    rotationY: Math.PI / 2,
    footprint: [1.4, 2.6],
    staffSlots: i % 2 === 0 ? [{ id: `shipment-flight-row-${i}-staff_station-0`, zoneId, workCellId: `flight-row-${i}`, role: "staff_station", position: [x, 0, z + 1.7], rotationY: Math.PI, activationOrder: 0, assetKind: "staffStatic" }] : [],
    cargoSlots: rowSlots({ zoneId, workCellId: `flight-row-${i}`, role: "cargo_staging", assetKind: "pallet", start: [x, 5.6], axis: "z", count: 4, spacing: 0.75, rotationY: Math.PI / 2 }),
    equipmentSlots: [],
  }));

  const priorityLane: WorkCellSpec = {
    id: "priority-lane",
    zoneId,
    type: "cargo_staging",
    anchor: [15, 0, -6.8],
    rotationY: Math.PI / 2,
    footprint: [6, 1.4],
    staffSlots: [{ id: "shipment-priority-lane-staff_station-0", zoneId, workCellId: "priority-lane", role: "staff_station", position: [18.4, 0, -6.8], rotationY: -Math.PI / 2, activationOrder: 0, assetKind: "staffStatic" }],
    cargoSlots: rowSlots({ zoneId, workCellId: "priority-lane", role: "cargo_staging", assetKind: "pallet", start: [12.5, -6.8], axis: "x", count: 4, spacing: 1.5, rotationY: Math.PI / 2 }),
    equipmentSlots: [],
  };

  const dollyTrain: WorkCellSpec = {
    id: "dolly-train",
    zoneId,
    type: "cargo_staging",
    anchor: [15, 0, -3],
    rotationY: Math.PI / 2,
    footprint: [8, 1],
    staffSlots: [],
    cargoSlots: rowSlots({ zoneId, workCellId: "dolly-train", role: "cargo_staging", assetKind: "box", start: [11.5, -3], axis: "x", count: 6, spacing: 1.4, rotationY: Math.PI / 2 }),
    equipmentSlots: [],
  };

  const dispatchPositions: WorkCellSpec = {
    id: "dispatch",
    zoneId,
    type: "equipment_stop",
    anchor: [15, 0, 0],
    rotationY: 0,
    footprint: [6, 1],
    staffSlots: rowSlots({ zoneId, workCellId: "dispatch", role: "staff_station", assetKind: "staffStatic", start: [12.5, 0.4], axis: "x", count: 2, spacing: 5, rotationY: 0 }),
    cargoSlots: [],
    equipmentSlots: [{ id: "shipment-dispatch-equipment_stop-0", zoneId, workCellId: "dispatch", role: "equipment_stop", position: [19.2, 0, -1.5], rotationY: -Math.PI / 2, activationOrder: 0, assetKind: "forkliftStatic" }],
  };

  const workCells = [...stagingRows, priorityLane, dollyTrain, dispatchPositions];
  return {
    zoneId,
    localBounds: b,
    aisleAreas: [{ minX: b.minX, maxX: b.maxX, minZ: -2, maxZ: 4 }],
    labelClearanceAreas: [{ minX: b.minX, maxX: b.maxX, minZ: b.maxZ - 1.2, maxZ: b.maxZ }],
    workCells,
    visualProxyCounts: { staff: [7, 9], cargo: [22, 30], equipment: [2, 3] },
  };
}

function simpleZoneConfig(
  zoneId: string,
  workCells: WorkCellSpec[],
  visualProxyCounts: ZoneActivityConfig["visualProxyCounts"],
): ZoneActivityConfig {
  const b = zoneBounds(zoneId);
  return {
    zoneId,
    localBounds: b,
    aisleAreas: [],
    labelClearanceAreas: [{ minX: b.minX, maxX: b.maxX, minZ: b.maxZ - 1.2, maxZ: b.maxZ }],
    workCells,
    visualProxyCounts,
  };
}

function breezewayConfig(): ZoneActivityConfig {
  const zoneId = "breezeway";
  const holdingBays: WorkCellSpec = {
    id: "holding-bays",
    zoneId,
    type: "exception_area",
    anchor: [27.5, 0, -6],
    rotationY: Math.PI / 2,
    footprint: [6, 1.4],
    staffSlots: [{ id: "breezeway-holding-bays-staff_station-0", zoneId, workCellId: "holding-bays", role: "staff_station", position: [30.5, 0, -6], rotationY: -Math.PI / 2, activationOrder: 0, assetKind: "staffStatic" }],
    cargoSlots: rowSlots({ zoneId, workCellId: "holding-bays", role: "cargo_staging", assetKind: "box", start: [24.5, -6], axis: "x", count: 3, spacing: 1.6, rotationY: Math.PI / 2 }),
    equipmentSlots: [],
  };
  const receiving: WorkCellSpec = {
    id: "receiving",
    zoneId,
    type: "cargo_staging",
    anchor: [27.5, 0, -2],
    rotationY: 0,
    footprint: [4, 1.4],
    staffSlots: [{ id: "breezeway-receiving-staff_station-0", zoneId, workCellId: "receiving", role: "staff_station", position: [27.5, 0, -1.3], rotationY: Math.PI, activationOrder: 0, assetKind: "staffStatic" }],
    cargoSlots: rowSlots({ zoneId, workCellId: "receiving", role: "cargo_staging", assetKind: "box", start: [25.7, -2], axis: "x", count: 3, spacing: 1.5, rotationY: 0 }),
    equipmentSlots: rowSlots({ zoneId, workCellId: "receiving", role: "equipment_stop", assetKind: "forkliftStatic", start: [30.5, -1.5], axis: "x", count: 1, spacing: 1, rotationY: Math.PI }),
  };
  return simpleZoneConfig(zoneId, [holdingBays, receiving], { staff: [2, 3], cargo: [5, 8], equipment: [1, 1] });
}

function coolerConfig(): ZoneActivityConfig {
  const zoneId = "cooler";
  const storageRows: WorkCellSpec = {
    id: "cold-storage",
    zoneId,
    type: "rack",
    anchor: [27.5, 0, 5.5],
    rotationY: 0,
    footprint: [6, 3],
    staffSlots: [{ id: "cooler-cold-storage-staff_station-0", zoneId, workCellId: "cold-storage", role: "staff_station", position: [24.6, 0, 4], rotationY: Math.PI / 2, activationOrder: 0, assetKind: "staffStatic" }],
    cargoSlots: gridSlots({ zoneId, workCellId: "cold-storage", role: "rack", assetKind: "pallet", center: [28, 5.5], cols: 3, rows: 2, spacingX: 1.4, spacingZ: 1.3, rotationY: 0 }),
    equipmentSlots: [],
  };
  const tempCheck: WorkCellSpec = {
    id: "temp-check",
    zoneId,
    type: "staff_station",
    anchor: [30.5, 0, 3],
    rotationY: -Math.PI / 2,
    footprint: [2, 1],
    staffSlots: [{ id: "cooler-temp-check-staff_station-0", zoneId, workCellId: "temp-check", role: "staff_station", position: [30.5, 0, 3], rotationY: -Math.PI / 2, activationOrder: 0, assetKind: "staffStatic" }],
    cargoSlots: [],
    equipmentSlots: rowSlots({ zoneId, workCellId: "temp-check", role: "equipment_stop", assetKind: "forkliftStatic", start: [30.5, 7], axis: "x", count: 1, spacing: 1, rotationY: 0 }),
  };
  return simpleZoneConfig(zoneId, [storageRows, tempCheck], { staff: [2, 3], cargo: [8, 12], equipment: [1, 1] });
}

function dashConfig(): ZoneActivityConfig {
  const zoneId = "dash";
  const parcelSort: WorkCellSpec = {
    id: "parcel-sort",
    zoneId,
    type: "sort_lane",
    anchor: [37, 0, -3],
    rotationY: 0,
    footprint: [4, 4],
    staffSlots: gridSlots({ zoneId, workCellId: "parcel-sort", role: "staff_station", assetKind: "staffStatic", center: [37, -5], cols: 2, rows: 1, spacingX: 1.6, spacingZ: 1, rotationY: 0 }),
    cargoSlots: gridSlots({ zoneId, workCellId: "parcel-sort", role: "sort_lane", assetKind: "box", center: [37, -3], cols: 3, rows: 3, spacingX: 1, spacingZ: 0.9, rotationY: 0 }),
    equipmentSlots: [],
  };
  const shelving: WorkCellSpec = {
    id: "outbound-shelving",
    zoneId,
    type: "rack",
    anchor: [40, 0, -6],
    rotationY: Math.PI / 2,
    footprint: [4, 1.6],
    staffSlots: [{ id: "dash-outbound-shelving-staff_station-0", zoneId, workCellId: "outbound-shelving", role: "staff_station", position: [38, 0, -6.8], rotationY: Math.PI / 2, activationOrder: 0, assetKind: "staffStatic" }],
    cargoSlots: gridSlots({ zoneId, workCellId: "outbound-shelving", role: "rack", assetKind: "box", center: [40, -6], cols: 3, rows: 2, spacingX: 0.9, spacingZ: 0.8, rotationY: Math.PI / 2 }),
    equipmentSlots: rowSlots({ zoneId, workCellId: "outbound-shelving", role: "equipment_stop", assetKind: "forkliftStatic", start: [41.5, -1.5], axis: "x", count: 1, spacing: 1, rotationY: -Math.PI / 2 }),
  };
  return simpleZoneConfig(zoneId, [parcelSort, shelving], { staff: [3, 4], cargo: [15, 25], equipment: [1, 1] });
}

function storesConfig(): ZoneActivityConfig {
  const zoneId = "stores";
  const rackRuns: WorkCellSpec = {
    id: "rack-runs",
    zoneId,
    type: "rack",
    anchor: [38, 0, 5],
    rotationY: 0,
    footprint: [7, 5],
    staffSlots: [{ id: "stores-rack-runs-staff_station-0", zoneId, workCellId: "rack-runs", role: "staff_station", position: [34.8, 0, 3], rotationY: Math.PI / 2, activationOrder: 0, assetKind: "staffStatic" }],
    cargoSlots: gridSlots({ zoneId, workCellId: "rack-runs", role: "rack", assetKind: "box", center: [38.5, 5], cols: 4, rows: 3, spacingX: 0.85, spacingZ: 0.75, rotationY: 0 }),
    equipmentSlots: rowSlots({ zoneId, workCellId: "rack-runs", role: "equipment_stop", assetKind: "forkliftStatic", start: [34.8, 7], axis: "x", count: 1, spacing: 1, rotationY: -Math.PI / 2 }),
  };
  return simpleZoneConfig(zoneId, [rackRuns], { staff: [2, 3], cargo: [20, 30], equipment: [1, 1] });
}

let cache: Record<string, ZoneActivityConfig> | null = null;

/** Built once at module load — fully deterministic, so this never changes
 * across re-renders and never needs to be recomputed on a tick. */
export function getZoneActivityConfigs(): Record<string, ZoneActivityConfig> {
  if (cache) return cache;
  const configs = [
    acceptanceConfig(),
    buildUpConfig(),
    breakDownConfig(),
    shipmentConfig(),
    breezewayConfig(),
    coolerConfig(),
    dashConfig(),
    storesConfig(),
  ];
  cache = Object.fromEntries(configs.map((c) => [c.zoneId, c]));
  return cache;
}

export function zoneCellCargoTotal(cfg: ZoneActivityConfig): number {
  return sum(cfg.workCells.map((wc) => [wc.cargoSlots]));
}
