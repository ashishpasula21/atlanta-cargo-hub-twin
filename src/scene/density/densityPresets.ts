export const DENSITY_PRESETS = {
  normal: { activeCells: 0.65, staff: 0.65, cargo: 0.6, equipment: 0.55 },
  busyDemo: { activeCells: 1, staff: 1, cargo: 1, equipment: 0.85 },
  surge: { activeCells: 1, staff: 1.1, cargo: 1.15, equipment: 1 },
} as const;

export type DensityPresetName = keyof typeof DENSITY_PRESETS;

/** busyDemo is the default while this is a customer-facing demo build. */
export const DEFAULT_DENSITY_PRESET: DensityPresetName = "busyDemo";
