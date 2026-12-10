import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { buildCityModel } from '../data/cityModel';
import { DWARKA_CONFIG } from '../dwarka/config';
import { loaderProgress } from '../loader/progress';
import {
  readCachedGitHubData,
  setSessionToken,
  syncGitHubPortfolio,
} from '../services/github';
import type {
  CameraPreset,
  CityBuilding,
  CityDistrict,
  CityModel,
  GitHubProfile,
  GitHubRepoRecord,
  GitHubSyncState,
  IslandSizeCategory,
  ResolvedTheme,
  ViewMode,
} from '../types/github';

const STORAGE_KEY = 'kyh-color-scheme';
const SYNC_INTERVAL_MS = 5 * 60 * 1000;

export const SWATCH_COLORS = [
  '#ef4444',
  '#f97316',
  '#f59e0b',
  '#eab308',
  '#22c55e',
  '#14b8a6',
  '#0ea5e9',
  '#3b82f6',
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#64748b',
];

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface PortfolioState {
  viewMode: ViewMode;
  resolvedTheme: ResolvedTheme;
  profile: GitHubProfile;
  repos: GitHubRepoRecord[];
  cityModel: CityModel;
  syncState: GitHubSyncState;
  activeBuildingId: string | null;
  selectedBuildingId: string | null;
  selectedAnchor: ScreenPoint | null;
  districtFilter: CityDistrict | 'all';
  motionPaused: boolean;
  prefersReducedMotion: boolean;
  recenterNonce: number;
  cameraPreset: CameraPreset;
  presetNonce: number;
  zoomStepFactor: number;
  zoomStepNonce: number;
  directoryOpen: boolean;
  includeForks: boolean;
  webglUnavailable: boolean;
  lowPowerMode: boolean;
  discoveredIds: string[];
  statusAnnouncement: string;
}

interface PortfolioContextValue extends PortfolioState {
  setViewMode: (mode: ViewMode) => void;
  toggleTheme: () => void;
  setActiveBuildingId: (id: string | null, immediate?: boolean) => void;
  cancelHoverDismiss: () => void;
  scheduleHoverDismiss: () => void;
  selectBuilding: (id: string | null, anchor?: ScreenPoint | null) => void;
  updateSelectedAnchor: (anchor: ScreenPoint | null) => void;
  setDistrictFilter: (district: CityDistrict | 'all') => void;
  toggleMotionPaused: () => void;
  triggerRecenter: () => void;
  applyCameraPreset: (preset: CameraPreset) => void;
  stepZoom: (factor: number) => void;
  setDirectoryOpen: (open: boolean) => void;
  setIncludeForks: (include: boolean) => void;
  setWebglUnavailable: (unavailable: boolean) => void;
  setLowPowerMode: (lowPower: boolean) => void;
  announce: (msg: string) => void;
  focusBuildingFromDirectory: (id: string) => void;
  refreshGitHub: (forceRefreshCommits?: boolean) => Promise<void>;
  saveSessionToken: (token: string | null) => Promise<void>;
  getBuildingById: (id: string | null) => CityBuilding | null;
  focusRequestId: string | null;
  focusRequestNonce: number;
}

const PortfolioContext = createContext<PortfolioContextValue | null>(null);

function getSystemDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function getStoredTheme(): 'light' | 'dark' | null {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    return val === 'light' || val === 'dark' ? val : null;
  } catch {
    return null;
  }
}

function applyColorSchemeMeta(stored: 'light' | 'dark' | null, resolved: ResolvedTheme) {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', stored ?? 'light dark');
  }
  document.documentElement.dataset.theme = resolved;
}

function createSessionIslandSeed(): number {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    if (arr[0] !== 0) return arr[0] >>> 0;
  }
  return ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1;
}

function parseUrlCityOverrides(): {
  seedOverride?: number | string;
  sizeOverride?: IslandSizeCategory;
} {
  if (typeof window === 'undefined') return {};
  const params = new URLSearchParams(window.location.search);
  const rawSeed = params.get('seed')?.trim();
  const rawSize = params.get('size')?.trim().toLowerCase();

  let seedOverride: number | string | undefined;
  if (rawSeed && rawSeed.length > 0) {
    if (/^\d+$/.test(rawSeed)) {
      seedOverride = (Number(rawSeed) >>> 0) || 1;
    } else {
      seedOverride = rawSeed;
    }
  }

  let sizeOverride: IslandSizeCategory | undefined;
  if (rawSize === 'small' || rawSize === 's') sizeOverride = 'small';
  else if (rawSize === 'medium' || rawSize === 'm') sizeOverride = 'medium';
  else if (rawSize === 'large' || rawSize === 'l') sizeOverride = 'large';
  else if (rawSize === 'xl' || rawSize === 'extra-large') sizeOverride = 'extra-large';

  return { seedOverride, sizeOverride };
}

function parseLocationState(): { mode: ViewMode; buildingId: string | null } {
  if (typeof window === 'undefined') return { mode: 'city', buildingId: null };
  const hash = window.location.hash.replace(/^#\/?/, '');
  const [rawMode, query] = hash.split('?');
  const mode: ViewMode = rawMode === 'profile' ? 'profile' : 'city';
  const params = new URLSearchParams(query || '');
  const buildingParam = params.get('building');
  return { mode, buildingId: buildingParam || null };
}

function writeLocationHash(mode: ViewMode, buildingId: string | null, replace = false) {
  if (typeof window === 'undefined') return;
  const nextHash =
    buildingId && mode !== 'profile'
      ? `#/${mode}?building=${encodeURIComponent(buildingId)}`
      : `#/${mode}`;
  if (window.location.hash === nextHash) return;
  try {
    if (replace) {
      window.history.replaceState(null, '', nextHash);
    } else {
      window.history.pushState(null, '', nextHash);
    }
  } catch {
    window.location.hash = nextHash;
  }
}

export const PortfolioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialLoc = useMemo(() => parseLocationState(), []);
  const initialGitHub = useMemo(() => readCachedGitHubData(), []);

  const [storedOverride, setStoredOverride] = useState<'light' | 'dark' | null>(() =>
    getStoredTheme()
  );
  const [systemDark, setSystemDark] = useState<boolean>(() => getSystemDark());
  const resolvedTheme: ResolvedTheme = storedOverride ?? (systemDark ? 'dark' : 'light');

  const [includeForks, setIncludeForksState] = useState<boolean>(false);
  const urlOverrides = useMemo(() => parseUrlCityOverrides(), []);
  const [pageSeed] = useState<number | string>(
    () => urlOverrides.seedOverride ?? createSessionIslandSeed()
  );
  const [profile, setProfile] = useState<GitHubProfile>(initialGitHub.profile);
  const [repos, setRepos] = useState<GitHubRepoRecord[]>(initialGitHub.repos);
  const [syncState, setSyncState] = useState<GitHubSyncState>(initialGitHub.syncState);

  const [generationFallbackUsed, setGenerationFallbackUsed] = useState(false);

  const hasGeneratedOnceRef = useRef(false);
  const cityModel = useMemo(() => {
    const tStart = typeof performance !== 'undefined' ? performance.now() : 0;
    try {
      const built = buildCityModel(profile, repos, {
        includeForks,
        seed: pageSeed,
        sizeCategory: urlOverrides.sizeOverride,
      });
      const elapsed = typeof performance !== 'undefined' ? performance.now() - tStart : 0;
      if (hasGeneratedOnceRef.current && elapsed > DWARKA_CONFIG.LOADER.regenShowDelayMs) {
        loaderProgress.resetForRegeneration();
      }
      hasGeneratedOnceRef.current = true;
      loaderProgress.setStage('generation', 1);
      return built;
    } catch {
      loaderProgress.setStage('generation', 1);
      return buildCityModel(profile, [], {
        includeForks: false,
        seed: 101,
        sizeCategory: 'medium',
      });
    }
  }, [profile, repos, includeForks, pageSeed, urlOverrides.sizeOverride]);

  useEffect(() => {
    if (cityModel.dwarkaPlan.generationTimeMs < 0) {
      setGenerationFallbackUsed(true);
    }
  }, [cityModel]);
  void generationFallbackUsed;

  const setIncludeForks = useCallback((include: boolean) => {
    setIncludeForksState(include);
    setActiveBuildingIdState(null);
    setSelectedBuildingId(null);
    setSelectedAnchor(null);
  }, []);

  const [viewMode, setViewModeState] = useState<ViewMode>(initialLoc.mode);
  const [activeBuildingId, setActiveBuildingIdState] = useState<string | null>(null);
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(initialLoc.buildingId);
  const [selectedAnchor, setSelectedAnchor] = useState<ScreenPoint | null>(null);
  const [districtFilter, setDistrictFilter] = useState<CityDistrict | 'all'>('all');

  const hoverDismissTimerRef = useRef<number | null>(null);

  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [motionPaused, setMotionPaused] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const [recenterNonce, setRecenterNonce] = useState(0);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('city');
  const [presetNonce, setPresetNonce] = useState(0);
  const [zoomStepFactor, setZoomStepFactor] = useState(1);
  const [zoomStepNonce, setZoomStepNonce] = useState(0);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [lowPowerMode, setLowPowerMode] = useState(false);
  const [discoveredIds, setDiscoveredIds] = useState<string[]>([]);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');
  const [focusRequestId, setFocusRequestId] = useState<string | null>(null);
  const [focusRequestNonce, setFocusRequestNonce] = useState(0);

  const announce = useCallback((msg: string) => {
    setStatusAnnouncement('');
    requestAnimationFrame(() => setStatusAnnouncement(msg));
  }, []);

  const refreshGitHub = useCallback(
    async (forceRefreshAnalysis = false) => {
      loaderProgress.setStage('github', 0.35);
      setSyncState((prev) => ({ ...prev, status: 'syncing', errorMessage: null }));
      const result = await syncGitHubPortfolio({ forceRefreshAnalysis });
      setProfile(result.profile);
      setRepos(result.repos);
      setSyncState(result.syncState);
      loaderProgress.setStage('github', 1);
      if (result.syncState.status === 'live') {
        announce(`Synchronized ${result.repos.length} GitHub repositories for ${result.profile.login}`);
      }
    },
    [announce]
  );

  const saveSessionToken = useCallback(
    async (token: string | null) => {
      setSessionToken(token);
      await refreshGitHub(true);
    },
    [refreshGitHub]
  );

  // Sync live GitHub repos on mount & periodically every 5 minutes (ETag conditional)
  useEffect(() => {
    loaderProgress.setStage('github', 0.5);
    const guardTimer = window.setTimeout(() => {
      // Cached/fallback data already loaded synchronously; never let loader stall on network
      loaderProgress.setStage('github', 1);
    }, 350);
    void refreshGitHub(false);
    const id = window.setInterval(() => {
      void refreshGitHub(false);
    }, SYNC_INTERVAL_MS);
    return () => {
      window.clearTimeout(guardTimer);
      window.clearInterval(id);
    };
  }, [refreshGitHub]);

  // Seed initial discovered swatches from actual occupied city buildings
  useEffect(() => {
    setDiscoveredIds((prev) => {
      if (prev.length > 0) return prev;
      return cityModel.buildings
        .filter((b) => b.isOccupied)
        .slice(0, 3)
        .map((b) => b.buildingId);
    });
  }, [cityModel]);

  useEffect(() => {
    applyColorSchemeMeta(storedOverride, resolvedTheme);
    if (typeof document !== 'undefined') {
      document.title = 'Dwarka · narayan-nkj';
    }
  }, [storedOverride, resolvedTheme]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const darkMq = window.matchMedia('(prefers-color-scheme: dark)');
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onDarkChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    const onMotionChange = (e: MediaQueryListEvent) => {
      setPrefersReducedMotion(e.matches);
      if (e.matches) setMotionPaused(true);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setStoredOverride(
          e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : null
        );
      }
    };
    darkMq.addEventListener('change', onDarkChange);
    motionMq.addEventListener('change', onMotionChange);
    window.addEventListener('storage', onStorage);
    return () => {
      darkMq.removeEventListener('change', onDarkChange);
      motionMq.removeEventListener('change', onMotionChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseLocationState();
      setViewModeState(parsed.mode);
      setSelectedBuildingId(parsed.buildingId);
      setActiveBuildingIdState(null);
      if (!parsed.buildingId) setSelectedAnchor(null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const markDiscovered = useCallback((id: string) => {
    setDiscoveredIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const cancelHoverDismiss = useCallback(() => {
    if (hoverDismissTimerRef.current !== null) {
      window.clearTimeout(hoverDismissTimerRef.current);
      hoverDismissTimerRef.current = null;
    }
  }, []);

  const scheduleHoverDismiss = useCallback(() => {
    cancelHoverDismiss();
    hoverDismissTimerRef.current = window.setTimeout(() => {
      setActiveBuildingIdState(null);
      hoverDismissTimerRef.current = null;
    }, 240);
  }, [cancelHoverDismiss]);

  const setActiveBuildingId = useCallback(
    (id: string | null, immediate = false) => {
      if (id) {
        cancelHoverDismiss();
        setActiveBuildingIdState(id);
      } else if (immediate) {
        cancelHoverDismiss();
        setActiveBuildingIdState(null);
      } else {
        scheduleHoverDismiss();
      }
    },
    [cancelHoverDismiss, scheduleHoverDismiss]
  );

  const getBuildingById = useCallback(
    (id: string | null): CityBuilding | null => {
      if (!id) return null;
      return cityModel.buildings.find((b) => b.buildingId === id) ?? null;
    },
    [cityModel]
  );

  const setViewMode = useCallback(
    (mode: ViewMode) => {
      setViewModeState(mode);
      setActiveBuildingIdState(null);
      if (mode === 'profile') setSelectedAnchor(null);
      writeLocationHash(mode, mode === 'profile' ? null : selectedBuildingId);
      announce(mode === 'city' ? '3D City map view' : 'Developer profile view');
    },
    [announce, selectedBuildingId]
  );

  const toggleTheme = useCallback(() => {
    const target: ResolvedTheme = resolvedTheme === 'dark' ? 'light' : 'dark';
    const osTheme: ResolvedTheme = systemDark ? 'dark' : 'light';
    let nextStored: 'light' | 'dark' | null;
    if (target === osTheme) {
      nextStored = null;
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore
      }
    } else {
      nextStored = target;
      try {
        localStorage.setItem(STORAGE_KEY, target);
      } catch {
        // Ignore
      }
    }
    setStoredOverride(nextStored);
    announce(`Switched to ${target} theme`);
  }, [announce, resolvedTheme, systemDark]);

  const selectBuilding = useCallback(
    (id: string | null, anchor: ScreenPoint | null = null) => {
      cancelHoverDismiss();
      setSelectedBuildingId(id);
      setSelectedAnchor(anchor);
      if (id) {
        const bldg = cityModel.buildings.find((b) => b.buildingId === id);
        if (bldg?.isOccupied) markDiscovered(id);
        if (bldg) {
          announce(`Selected ${bldg.displayName}`);
        }
      } else {
        announce('Building details closed');
      }
      writeLocationHash(viewMode, id);
    },
    [announce, cancelHoverDismiss, cityModel, markDiscovered, viewMode]
  );

  const updateSelectedAnchor = useCallback((anchor: ScreenPoint | null) => {
    setSelectedAnchor(anchor);
  }, []);

  const toggleMotionPaused = useCallback(() => {
    setMotionPaused((prev) => {
      const next = !prev;
      announce(next ? 'Ambient city motion paused' : 'Ambient city motion playing');
      return next;
    });
  }, [announce]);

  const triggerRecenter = useCallback(() => {
    setCameraPreset('city');
    setRecenterNonce((n) => n + 1);
    announce('City camera recentered');
  }, [announce]);

  const applyCameraPreset = useCallback(
    (preset: CameraPreset) => {
      setCameraPreset(preset);
      setPresetNonce((n) => n + 1);
      announce(`Camera preset: ${preset}`);
    },
    [announce]
  );

  const stepZoom = useCallback((factor: number) => {
    setZoomStepFactor(factor);
    setZoomStepNonce((n) => n + 1);
  }, []);

  const focusBuildingFromDirectory = useCallback(
    (id: string) => {
      if (viewMode === 'profile') {
        setViewModeState('city');
      }
      setSelectedBuildingId(id);
      const bldg = cityModel.buildings.find((b) => b.buildingId === id);
      if (bldg?.isOccupied) markDiscovered(id);
      setFocusRequestId(id);
      setFocusRequestNonce((n) => n + 1);
      setDirectoryOpen(false);
      writeLocationHash(viewMode === 'profile' ? 'city' : viewMode, id);
      if (bldg) announce(`Focused building ${bldg.displayName}`);
    },
    [announce, cityModel, markDiscovered, viewMode]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (directoryOpen) {
          setDirectoryOpen(false);
          e.stopPropagation();
        } else if (selectedBuildingId) {
          selectBuilding(null);
          e.stopPropagation();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [directoryOpen, selectedBuildingId, selectBuilding]);

  const value: PortfolioContextValue = {
    viewMode,
    resolvedTheme,
    profile,
    repos,
    cityModel,
    syncState,
    activeBuildingId,
    selectedBuildingId,
    selectedAnchor,
    districtFilter,
    motionPaused,
    prefersReducedMotion,
    recenterNonce,
    cameraPreset,
    presetNonce,
    zoomStepFactor,
    zoomStepNonce,
    directoryOpen,
    includeForks,
    webglUnavailable,
    lowPowerMode,
    discoveredIds,
    statusAnnouncement,
    setViewMode,
    toggleTheme,
    setActiveBuildingId,
    cancelHoverDismiss,
    scheduleHoverDismiss,
    selectBuilding,
    updateSelectedAnchor,
    setDistrictFilter,
    toggleMotionPaused,
    triggerRecenter,
    applyCameraPreset,
    stepZoom,
    setDirectoryOpen,
    setIncludeForks,
    setWebglUnavailable,
    setLowPowerMode,
    announce,
    focusBuildingFromDirectory,
    refreshGitHub,
    saveSessionToken,
    getBuildingById,
    focusRequestId,
    focusRequestNonce,
  };

  return <PortfolioContext.Provider value={value}>{children}</PortfolioContext.Provider>;
};

export function usePortfolio(): PortfolioContextValue {
  const ctx = useContext(PortfolioContext);
  if (!ctx) throw new Error('usePortfolio must be used inside PortfolioProvider');
  return ctx;
}
