import React, { useEffect, useState } from 'react';
import { usePortfolio } from '../state/PortfolioContext';
import {
  IconDirectory,
  IconFullscreen,
  IconGitHub,
  IconMinus,
  IconPause,
  IconPlay,
  IconPlus,
  IconReset,
  IconSync,
} from './Icons';

export const TopBar: React.FC = () => {
  const {
    viewMode,
    cityModel,
    syncState,
    refreshGitHub,
    saveSessionToken,
    motionPaused,
    toggleMotionPaused,
    triggerRecenter,
    stepZoom,
    directoryOpen,
    setDirectoryOpen,
    includeForks,
    setIncludeForks,
    lowPowerMode,
    setLowPowerMode,
    applyCameraPreset,
  } = usePortfolio();

  const [syncMenuOpen, setSyncMenuOpen] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes / test harnesses
    }
  };

  const inCityView = viewMode !== 'profile';
  const isSyncing = syncState.status === 'syncing';
  const isStale = syncState.status === 'stale' || syncState.status === 'error';

  return (
    <header className="top-bar">
      <div className="top-left-controls" role="toolbar" aria-label="Scene and directory controls">
        {inCityView && (
          <>
            <button
              type="button"
              className="icon-chip is-square"
              onClick={toggleMotionPaused}
              aria-label={motionPaused ? 'Play ambient city motion' : 'Pause ambient city motion'}
              title={motionPaused ? 'Play ambient motion' : 'Pause ambient motion'}
            >
              {motionPaused ? <IconPlay /> : <IconPause />}
            </button>
            <button
              type="button"
              className="icon-chip is-square"
              onClick={triggerRecenter}
              aria-label="Reset and recenter city camera"
              title="Reset view (R)"
            >
              <IconReset />
            </button>
            <button
              type="button"
              className="icon-chip is-square"
              onClick={() => stepZoom(0.76)}
              aria-label="Zoom out"
              title="Zoom out (-)"
            >
              <IconMinus />
            </button>
            <button
              type="button"
              className="icon-chip is-square"
              onClick={() => stepZoom(1.32)}
              aria-label="Zoom in"
              title="Zoom in (+)"
            >
              <IconPlus />
            </button>
          </>
        )}

        <button
          type="button"
          className="icon-chip"
          onClick={() => setDirectoryOpen(!directoryOpen)}
          aria-expanded={directoryOpen}
          aria-controls="project-directory-drawer"
          aria-label="Open GitHub city directory"
          title="GitHub repository directory"
        >
          <IconDirectory />
          <span>Repos ({cityModel.stats.occupiedCount})</span>
        </button>

        {inCityView && (
          <>
            <button
              type="button"
              className="icon-chip"
              aria-pressed={lowPowerMode}
              onClick={() => setLowPowerMode(!lowPowerMode)}
              title="Toggle 2D architectural city map"
            >
              <span>{lowPowerMode ? '3D' : '2D'}</span>
            </button>
            {!lowPowerMode && (
              <button
                type="button"
                className="icon-chip"
                onClick={() => applyCameraPreset('palace')}
                aria-label="Cinematic Royal Palace view"
                title="Cinematic Royal Palace view (P)"
              >
                <span>Palace</span>
              </button>
            )}
            <button
              type="button"
              className="icon-chip is-square"
              aria-pressed={isFullscreen}
              onClick={() => {
                void toggleFullscreen();
              }}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            >
              <IconFullscreen active={isFullscreen} />
            </button>
          </>
        )}

        <div className="sync-chip-wrap">
          <button
            type="button"
            className={`icon-chip sync-chip${isStale ? ' is-stale' : ''}`}
            onClick={() => setSyncMenuOpen((o) => !o)}
            aria-expanded={syncMenuOpen}
            aria-label="GitHub synchronization status"
            title={syncState.errorMessage || `GitHub sync (${syncState.status})`}
          >
            <IconGitHub />
            <span className="sync-label">
              {isSyncing ? 'Syncing…' : isStale ? 'Cached' : cityModel.owner.login}
            </span>
          </button>

          {syncMenuOpen && (
            <div className="sync-popover" role="dialog" aria-label="GitHub City Sync">
              <div className="sync-popover-row">
                <strong>GitHub Source</strong>
                <a href={cityModel.owner.htmlUrl} target="_blank" rel="noopener noreferrer">
                  @{cityModel.owner.login}
                </a>
              </div>
              <div className="sync-popover-row">
                <span>Status</span>
                <span>
                  {isSyncing
                    ? 'Syncing live API…'
                    : syncState.status === 'live'
                      ? 'Live synced'
                      : isStale
                        ? 'Cached (API fallback)'
                        : 'Cached'}
                </span>
              </div>
              <div className="sync-popover-row">
                <span>Buildings</span>
                <span>
                  {cityModel.stats.occupiedCount} repo · {cityModel.stats.totalBuildings} total
                </span>
              </div>
              {syncState.rateLimitRemaining !== null && (
                <div className="sync-popover-row">
                  <span>API Quota Left</span>
                  <span>{syncState.rateLimitRemaining}</span>
                </div>
              )}
              {syncState.errorMessage && (
                <p className="sync-error-note">{syncState.errorMessage}</p>
              )}

              <label className="sync-fork-toggle">
                <input
                  type="checkbox"
                  checked={includeForks}
                  onChange={(e) => setIncludeForks(e.target.checked)}
                />
                <span>Include forked repositories</span>
              </label>

              <button
                type="button"
                className="sync-action-btn"
                disabled={isSyncing}
                onClick={() => {
                  void refreshGitHub(true);
                }}
              >
                <IconSync />
                <span>{isSyncing ? 'Analyzing codebases…' : 'Refresh GitHub Now'}</span>
              </button>

              <form
                className="sync-token-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void saveSessionToken(tokenInput);
                  setTokenInput('');
                }}
              >
                <label htmlFor="gh-session-token" className="sync-token-label">
                  Optional session token (private repos / 5k limit, memory-only):
                </label>
                <div className="sync-token-row">
                  <input
                    id="gh-session-token"
                    type="password"
                    className="sync-token-input"
                    placeholder={syncState.usingSessionToken ? 'Session token active' : 'ghp_...'}
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                  />
                  <button type="submit" className="sync-token-save">
                    {syncState.usingSessionToken && !tokenInput ? 'Clear' : 'Use'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
