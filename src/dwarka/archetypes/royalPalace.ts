import { createPalaceMaterials, type PalacePBRMaterials } from '../../palace/materials';
import { buildRoyalPalaceWithLOD } from '../../palace/lod';
import type { DwarkaBuildingSpec } from '../types';
import type { ArchetypeBuildResult, DwarkaMaterials, TrackFn } from './shared';

/**
 * Bridges Dwarka plan building spec + shared materials to the 3-LOD Royal Palace (Rajaprasada)
 * centerpiece compound builder.
 */
export function buildRoyalPalace(
  bldg: DwarkaBuildingSpec,
  baseMats: DwarkaMaterials,
  track: TrackFn,
  palaceMatsInput?: PalacePBRMaterials | null
): ArchetypeBuildResult {
  const palaceMats =
    palaceMatsInput ??
    track(
      createPalaceMaterials(null, false, bldg.accent ? [bldg.accent] : ['#e3a21a'])
    );

  const lod = buildRoyalPalaceWithLOD(bldg, palaceMats, track);

  const hoverMaterials = [
    { mat: baseMats.gold, kind: 'trim' as const },
    { mat: palaceMats.sandstone, kind: 'wall' as const },
    { mat: palaceMats.ivoryMarble, kind: 'wall' as const },
    { mat: palaceMats.deepMaroon, kind: 'roof' as const },
  ];

  const anchorY = Math.max(bldg.height, 14.5) + 0.6;
  return {
    group: lod.root,
    anchorY,
    flags: [],
    spireTipLocalY: anchorY - 0.5,
    hoverMaterials,
    palaceLOD: lod,
  };
}
