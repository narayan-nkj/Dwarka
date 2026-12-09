import type { GitHubRepoRecord } from '../types/github';
import type { DwarkaArchetypeId } from './config';

export const COLOR_STORAGE_KEY = 'narayan-city-repo-colors-v3';

export const UNIQUE_REPO_PALETTE: string[] = [
  '#2563EB', // Electric Blue
  '#10B981', // Emerald
  '#8B5CF6', // Violet
  '#F43F5E', // Coral
  '#06B6D4', // Cyan
  '#F59E0B', // Amber
  '#EC4899', // Rose Magenta
  '#6366F1', // Indigo
  '#14B8A6', // Teal
  '#EAB308', // Pure Gold
  '#3B82F6', // Bright Cobalt
  '#22C55E', // Crisp Mint
  '#A855F7', // Amethyst
  '#FB7185', // Bright Coral
  '#0EA5E9', // Sky Cyan
  '#F97316', // Tangelo
  '#84CC16', // Lime
  '#D946EF', // Fuchsia
];

export interface LandmarkRoleDef {
  rank: number;
  archetype: DwarkaArchetypeId;
  roleTitle: string;
  zone: 1 | 2 | 3 | 4 | 5;
}

export const PRIMARY_LANDMARK_ROLES: readonly LandmarkRoleDef[] = [
  { rank: 1, archetype: 'royal-palace', roleTitle: 'Royal Palace', zone: 1 },
  { rank: 2, archetype: 'sudharma-sabha', roleTitle: 'Sudharma Sabha', zone: 2 },
  { rank: 3, archetype: 'palace-wing', roleTitle: 'Household Palace Wing', zone: 2 },
  { rank: 4, archetype: 'deepastambha', roleTitle: 'Harbour Beacon', zone: 4 },
  { rank: 5, archetype: 'dvara-gate', roleTitle: 'Main Sea Gate', zone: 4 },
  { rank: 6, archetype: 'kunda', roleTitle: 'Royal Pushkarini Tank', zone: 3 },
  { rank: 7, archetype: 'haat-market', roleTitle: 'Market Hall', zone: 4 },
  { rank: 8, archetype: 'gurukula', roleTitle: 'Gurukula', zone: 3 },
];

export const EXTRA_LANDMARK_ROLES: readonly Omit<LandmarkRoleDef, 'rank'>[] = [
  { archetype: 'hilltop-shrine', roleTitle: 'Garden Mandapa', zone: 3 },
  { archetype: 'watchtower-bastion', roleTitle: 'Watchtower Bastion', zone: 5 },
  { archetype: 'secondary-kunda', roleTitle: 'Stepped Garden Pool', zone: 3 },
  { archetype: 'rest-house', roleTitle: "Travellers' Rest House", zone: 3 },
  { archetype: 'palace-wing', roleTitle: 'Guest Courtyard Wing', zone: 2 },
];

export function getEffectiveCodebaseKb(repo: GitHubRepoRecord): number {
  const baseKb = Math.max(8, repo.repoSizeKb || 8);
  const srcKb = repo.sourceCodeBytes ? repo.sourceCodeBytes / 1024 : 0;
  const fileComplexityBonus = (repo.sourceFileCount ?? 0) * 6;
  const langDiversityBonus = Math.max(0, Object.keys(repo.languages || {}).length - 1) * 90;
  return Math.max(baseKb, srcKb) + fileComplexityBonus + langDiversityBonus;
}

export function sortReposByRank(repos: GitHubRepoRecord[]): GitHubRepoRecord[] {
  return [...repos].sort((a, b) => {
    const dk = getEffectiveCodebaseKb(b) - getEffectiveCodebaseKb(a);
    if (dk !== 0) return dk;
    return a.name.localeCompare(b.name);
  });
}

export function getLandmarkRoleForRank(rankZeroBased: number): LandmarkRoleDef {
  if (rankZeroBased < PRIMARY_LANDMARK_ROLES.length) {
    return PRIMARY_LANDMARK_ROLES[rankZeroBased];
  }
  const extraIdx = (rankZeroBased - PRIMARY_LANDMARK_ROLES.length) % EXTRA_LANDMARK_ROLES.length;
  const extra = EXTRA_LANDMARK_ROLES[extraIdx];
  return {
    rank: rankZeroBased + 1,
    archetype: extra.archetype,
    roleTitle: extra.roleTitle,
    zone: extra.zone,
  };
}

export function assignUniqueRepoColors(repos: GitHubRepoRecord[]): Map<number, string> {
  const stored: Record<string, string> = (() => {
    try {
      const raw = localStorage.getItem(COLOR_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Record<string, string>;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  })();

  const result = new Map<number, string>();
  const usedColors = new Set<string>();
  let dirty = false;

  const byId = [...repos].sort((a, b) => a.id - b.id);
  for (const repo of byId) {
    const existing = stored[String(repo.id)];
    if (existing && !usedColors.has(existing)) {
      usedColors.add(existing);
      result.set(repo.id, existing);
    }
  }

  for (const repo of byId) {
    if (result.has(repo.id)) continue;
    let chosen = UNIQUE_REPO_PALETTE.find((c) => !usedColors.has(c));
    if (!chosen) {
      const hue = Math.round((usedColors.size * 137.508) % 360);
      chosen = `hsl(${hue} 74% 48%)`;
    }
    usedColors.add(chosen);
    result.set(repo.id, chosen);
    stored[String(repo.id)] = chosen;
    dirty = true;
  }

  if (dirty) {
    try {
      localStorage.setItem(COLOR_STORAGE_KEY, JSON.stringify(stored));
    } catch {
      // Ignore storage errors
    }
  }

  return result;
}
