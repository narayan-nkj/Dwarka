import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { usePortfolio } from '../state/PortfolioContext';
import { IconClose } from './Icons';

export function formatCodeSize(bytes: number | null): string {
  if (bytes === null) return 'Unavailable';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export const ProjectCard: React.FC = () => {
  const {
    viewMode,
    activeBuildingId,
    selectedBuildingId,
    selectedAnchor,
    selectBuilding,
    getBuildingById,
    cancelHoverDismiss,
    scheduleHoverDismiss,
  } = usePortfolio();

  const cardRef = useRef<HTMLDivElement>(null);
  const [cardSize, setCardSize] = useState({ width: 296, height: 108 });

  const displayId = selectedBuildingId ?? activeBuildingId;
  const isPinned = Boolean(selectedBuildingId);
  const bldg = getBuildingById(displayId);

  useLayoutEffect(() => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setCardSize({ width: rect.width, height: rect.height });
    }
  }, [displayId, isPinned]);

  const handleMouseEnter = useCallback(() => {
    cancelHoverDismiss();
  }, [cancelHoverDismiss]);

  const handleMouseLeave = useCallback(() => {
    if (!isPinned) {
      scheduleHoverDismiss();
    }
  }, [isPinned, scheduleHoverDismiss]);

  if (!bldg || viewMode === 'profile') return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const margin = vw < 540 ? 12 : 16;
  const dockReserve = vw < 640 ? 114 : 100;

  let left = vw - cardSize.width - margin;
  let top = 74;

  if (selectedAnchor) {
    const preferLeft = selectedAnchor.x - cardSize.width / 2;
    const preferAbove = selectedAnchor.y - cardSize.height - 20;
    const preferBelow = selectedAnchor.y + 20;

    left = Math.max(margin, Math.min(preferLeft, vw - cardSize.width - margin));
    if (preferAbove >= 66) {
      top = preferAbove;
    } else {
      top = Math.min(preferBelow, vh - cardSize.height - dockReserve);
    }
    top = Math.max(66, Math.min(top, vh - cardSize.height - dockReserve));
  }

  // Minimalist Unoccupied Reserved Building Hover Popup
  if (!bldg.isOccupied || !bldg.repo) {
    return (
      <aside
        ref={cardRef}
        className="project-card is-vacant"
        style={{ left: `${Math.round(left)}px`, top: `${Math.round(top)}px` }}
        role="region"
        aria-label="Reserved building plot details"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <div className="project-card-header">
          <h2 className="project-card-title">Available for your next project</h2>

          {isPinned && (
            <button
              type="button"
              className="project-card-close"
              onClick={() => selectBuilding(null)}
              aria-label="Close reserved building card"
              title="Dismiss (Esc)"
            >
              <IconClose />
            </button>
          )}
        </div>

        <p className="project-card-summary">
          Reserved courtyard residence ready for an upcoming repository—scales to codebase size.
        </p>
      </aside>
    );
  }

  // Minimalist Project Hover Card: Landmark Role · Repo Name + 2-3 line description
  const { repo } = bldg;
  const summaryText =
    repo.description?.trim() || 'Interactive GitHub repository landmark in Dwarka.';
  const roleLabel = bldg.landmarkRole ?? 'Sacred Landmark';

  return (
    <aside
      ref={cardRef}
      className="project-card is-clickable"
      style={
        {
          left: `${Math.round(left)}px`,
          top: `${Math.round(top)}px`,
          '--card-accent': bldg.projectMarker.accent,
        } as React.CSSProperties
      }
      role="region"
      aria-label={`${repo.name} repository details`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        if (repo.htmlUrl) {
          window.open(repo.htmlUrl, '_blank', 'noopener,noreferrer');
        }
      }}
    >
      <div className="project-card-header">
        <a
          className="project-card-identity project-card-anchor"
          href={repo.htmlUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
        >
          <span
            className="project-card-accent-bar"
            style={{ background: bldg.projectMarker.accent }}
            aria-hidden="true"
          />
          <h2 className="project-card-title">{repo.name}</h2>
        </a>

        {isPinned && (
          <button
            type="button"
            className="project-card-close"
            onClick={(e) => {
              e.stopPropagation();
              selectBuilding(null);
            }}
            aria-label={`Close ${repo.name} card`}
            title="Dismiss (Esc)"
          >
            <IconClose />
          </button>
        )}
      </div>

      <div className="project-card-role-tag">
        {roleLabel} · {repo.name}
      </div>
      <p className="project-card-summary is-clamped">{summaryText}</p>
    </aside>
  );
};
