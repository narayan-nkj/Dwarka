import type { DwarkaPlan, DwarkaZoneMarker } from './types';

export interface Plan2DLegendItem {
  zoneNumber: 1 | 2 | 3 | 4 | 5;
  label: string;
  description: string;
}

export const DWARKA_2D_LEGEND: readonly Plan2DLegendItem[] = [
  { zoneNumber: 1, label: 'Royal Palace', description: "Lord Krishna's central palace compound, gardens & forecourt" },
  { zoneNumber: 2, label: 'Assembly & Household', description: 'Sudharma Sabha council hall & household palace wing' },
  { zoneNumber: 3, label: 'Residential Quarters', description: 'Courtyard wards, wells, pushkarini tanks & gardens' },
  { zoneNumber: 4, label: 'Harbour', description: 'Sea gate, quay, breakwater, beacon, coves & boats' },
  { zoneNumber: 5, label: 'Fortified Walls', description: 'Rampart ring, bastions, dvara gates & sea ghats' },
] as const;

export function getPlan2DZoneMarkers(plan: DwarkaPlan): DwarkaZoneMarker[] {
  return plan.zoneMarkers;
}
