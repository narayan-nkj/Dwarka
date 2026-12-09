import React, { Suspense } from 'react';
import { BottomDock } from './components/BottomDock';
import { CityFallbackSvg } from './components/CityFallbackSvg';
import { ProfileView } from './components/ProfileView';
import { ProjectCard } from './components/ProjectCard';
import { ProjectDirectory } from './components/ProjectDirectory';
import { TopBar } from './components/TopBar';
import { formatCodeSize } from './components/ProjectCard';
import { PortfolioProvider, usePortfolio } from './state/PortfolioContext';

const LazyCityScene = React.lazy(() =>
  import('./components/CityScene').then((mod) => ({ default: mod.CityScene }))
);

class SceneErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return <CityFallbackSvg reason="webgl" />;
    }
    return this.props.children;
  }
}

const PortfolioShell: React.FC = () => {
  const {
    viewMode,
    cityModel,
    statusAnnouncement,
    focusBuildingFromDirectory,
    selectedBuildingId,
  } = usePortfolio();

  const isProfile = viewMode === 'profile';
  const showCoverageDebug =
    typeof window !== 'undefined' &&
    (new URLSearchParams(window.location.search).get('debug') === 'coverage' ||
      window.location.hash.includes('debug=coverage'));
  const cov = cityModel.coverageStats;

  return (
    <div
      className={`app-shell${isProfile ? ' is-profile' : ''}`}
      data-island-category={cityModel.islandSizeCategory}
      data-island-width={cityModel.islandBounds.width}
      data-island-depth={cityModel.islandBounds.depth}
      data-island-seed={cityModel.islandSeed}
      data-total-buildings={cityModel.stats.totalBuildings}
      data-occupied-count={cityModel.stats.occupiedCount}
    >
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <TopBar />

      {showCoverageDebug && cov && (
        <aside
          aria-label="Coverage debug telemetry"
          style={{
            position: 'fixed',
            top: 64,
            left: 16,
            zIndex: 45,
            background: 'rgba(15, 23, 42, 0.9)',
            color: '#f8fafc',
            padding: '10px 14px',
            borderRadius: 10,
            fontSize: 12,
            fontFamily: 'ui-monospace, Menlo, monospace',
            lineHeight: 1.5,
            pointerEvents: 'none',
            border: '1px solid rgba(255,255,255,0.14)',
          }}
        >
          <div><strong>COVERAGE DEBUG</strong></div>
          <div>Coverage: {cov.coveragePct}% ({cov.coveredCells}/{cov.buildableCells})</div>
          <div>Houses: {cov.houseUnitCount} | Other: {cov.otherBuildingCount}</div>
          <div>Roads: {cov.totalRoadLength}u | Trees: {cityModel.trees.length}</div>
          <div>Empty Cells: {cov.emptyCells} | Max Gap: {cov.largestEmptySpanUnits}u</div>
        </aside>
      )}

      {isProfile ? (
        <ProfileView />
      ) : (
        <main id="main-content" className="scene-stage" aria-label="Interactive GitHub city portfolio">
          <SceneErrorBoundary>
            <Suspense fallback={<CityFallbackSvg reason="low-power" />}>
              <LazyCityScene />
            </Suspense>
          </SceneErrorBoundary>

          {/* Screen-reader & keyboard accessible building list paired with canvas */}
          <nav className="sr-only" aria-label="City repository buildings and plots">
            <ul>
              {cityModel.buildings
                .filter((b) => b.isOccupied || b.isReservedSlot)
                .map((bldg) => (
                  <li key={bldg.buildingId}>
                    <button
                      type="button"
                      aria-pressed={selectedBuildingId === bldg.buildingId}
                      onClick={() => focusBuildingFromDirectory(bldg.buildingId)}
                    >
                      {bldg.isOccupied && bldg.repo
                        ? `${bldg.landmarkRole ?? 'Sacred Landmark'}, repository ${bldg.repo.name} (${formatCodeSize(bldg.repo.sourceCodeBytes)}) — ${bldg.repo.description || 'GitHub repository'}`
                        : `Reserved courtyard plot (${bldg.buildingId}) — Available for your next project`}
                    </button>
                  </li>
                ))}
            </ul>
          </nav>
        </main>
      )}

      <ProjectCard />
      <ProjectDirectory />
      <BottomDock />

      <p className="sr-only" role="status" aria-live="polite">
        {statusAnnouncement}
      </p>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <PortfolioProvider>
      <PortfolioShell />
    </PortfolioProvider>
  );
};

export default App;
