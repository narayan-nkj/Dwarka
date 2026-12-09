import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DISTRICT_LABELS, formatBuildingCategory } from '../data/cityModel';
import { DWARKA_CONFIG } from '../dwarka/config';
import { usePortfolio } from '../state/PortfolioContext';
import { IconClose } from './Icons';
import { formatCodeSize } from './ProjectCard';
import { TechBadgeIcon } from './TechIcons';

export const ProjectDirectory: React.FC = () => {
  const {
    directoryOpen,
    setDirectoryOpen,
    cityModel,
    selectedBuildingId,
    focusBuildingFromDirectory,
  } = usePortfolio();

  const [query, setQuery] = useState('');
  const [showReserved, setShowReserved] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (directoryOpen) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [directoryOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cityModel.buildings.filter((b) => {
      if (!b.isOccupied) {
        if (!showReserved || !b.isReservedSlot) return false;
      }
      if (!q) return true;
      if (!b.isOccupied) {
        return (
          'available reserved empty building future'.includes(q) ||
          DISTRICT_LABELS[b.district].toLowerCase().includes(q)
        );
      }
      const r = b.repo;
      return (
        b.displayName.toLowerCase().includes(q) ||
        (b.landmarkRole?.toLowerCase().includes(q) ?? false) ||
        (r?.description?.toLowerCase().includes(q) ?? false) ||
        (r?.language?.toLowerCase().includes(q) ?? false) ||
        DISTRICT_LABELS[b.district].toLowerCase().includes(q) ||
        formatBuildingCategory(b.buildingType).toLowerCase().includes(q)
      );
    });
  }, [cityModel.buildings, query, showReserved]);

  if (!directoryOpen) return null;

  return (
    <>
      <div
        className="directory-backdrop"
        onClick={() => setDirectoryOpen(false)}
        aria-hidden="true"
      />
      <aside
        id="project-directory-drawer"
        className="directory-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="GitHub city building directory"
      >
        <div className="directory-header">
          <div className="directory-header-meta">
            <span className="directory-cyber-kicker">DWARKA // LANDMARKS</span>
            <h2 className="directory-title">Dwarka Directory</h2>
            <div className="directory-subtitle">
              <span>{cityModel.stats.occupiedCount} GitHub repos</span>
              <span className="directory-subtitle-sep" aria-hidden="true">·</span>
              <span>{cityModel.stats.totalBuildings} total structures</span>
            </div>
          </div>
          <button
            type="button"
            className="project-card-close"
            onClick={() => setDirectoryOpen(false)}
            aria-label="Close repository directory"
          >
            <IconClose />
          </button>
        </div>

        <div className="directory-search-wrap">
          <label htmlFor="directory-search-input" className="sr-only">
            Filter repositories
          </label>
          <div className="directory-search-field">
            <svg
              className="directory-search-icon"
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="7" cy="7" r="4.8" stroke="currentColor" strokeWidth="1.4" />
              <path d="M10.6 10.6L14 14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
            <input
              ref={searchInputRef}
              id="directory-search-input"
              className="directory-search"
              type="search"
              placeholder="Search repo, language, district…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <label className="directory-vacant-toggle">
            <input
              type="checkbox"
              checked={showReserved}
              onChange={(e) => setShowReserved(e.target.checked)}
            />
            <span>Include {cityModel.stats.reservedEmptyCount} reserved buildings</span>
          </label>
        </div>

        <ul className="directory-list">
          {filtered.length === 0 ? (
            <li className="directory-empty-state">
              No matching city buildings found.
            </li>
          ) : (
            filtered.map((bldg, index) => {
              const isSelected = selectedBuildingId === bldg.buildingId;
              const nodeIndex = String(index + 1).padStart(2, '0');
              return (
                <li key={bldg.buildingId}>
                  <button
                    type="button"
                    className={`directory-item-btn${isSelected ? ' is-selected' : ''}`}
                    style={
                      {
                        '--item-accent': bldg.projectMarker.accent,
                      } as React.CSSProperties
                    }
                    onClick={() => focusBuildingFromDirectory(bldg.buildingId)}
                  >
                    <span
                      className="project-badge"
                      style={{ backgroundColor: bldg.projectMarker.accent }}
                      aria-hidden="true"
                    >
                      {bldg.isOccupied ? (
                        <TechBadgeIcon icon={bldg.projectMarker.techIcon} size={14} />
                      ) : (
                        '+'
                      )}
                    </span>
                    <div className="directory-item-body">
                      <div className="directory-item-name">
                        <span className="directory-node-idx" aria-hidden="true">
                          {nodeIndex}
                        </span>
                        <span className="directory-node-label">{bldg.displayName}</span>
                        {bldg.isOccupied && bldg.repo ? (
                          <span className="status-pill">
                            {formatCodeSize(bldg.repo.sourceCodeBytes)}
                          </span>
                        ) : (
                          <span className="status-pill is-vacant-pill">Reserved</span>
                        )}
                      </div>
                      <p className="directory-item-summary">
                        {bldg.isOccupied && bldg.repo
                          ? `${bldg.landmarkRole ?? 'Sacred Landmark'} · ${bldg.repo.language ?? 'Code'} · ${bldg.repo.sourceFileCount ?? '?'} files`
                          : `Reserved courtyard plot in ${DISTRICT_LABELS[bldg.district]}`}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })
          )}
        </ul>
        <footer className="directory-footer-about">{DWARKA_CONFIG.ABOUT_LINE}</footer>
      </aside>
    </>
  );
};
