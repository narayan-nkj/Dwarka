import React, { useEffect, useMemo } from 'react';
import { DISTRICT_LABELS, formatBuildingCategory } from '../data/cityModel';
import { DWARKA_CONFIG } from '../dwarka/config';
import { triggerLoaderExit } from '../loader/exit';
import { loaderProgress } from '../loader/progress';
import { usePortfolio } from '../state/PortfolioContext';
import { IconExternal, IconGitHub } from './Icons';
import { formatCodeSize } from './ProjectCard';
import { TechBadgeIcon } from './TechIcons';

export const ProfileView: React.FC = () => {
  const { profile, cityModel, syncState, focusBuildingFromDirectory, setViewMode } =
    usePortfolio();

  useEffect(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        loaderProgress.setStage('assets', 1);
        loaderProgress.setStage('gpuCompile', 1);
        loaderProgress.markFirstFrameRendered(() => triggerLoaderExit());
      });
    });
  }, []);

  const repoBuildings = useMemo(
    () =>
      cityModel.buildings
        .filter((b) => b.isOccupied && b.repo)
        .sort((a, b) => (b.sourceCodeBytes ?? 0) - (a.sourceCodeBytes ?? 0)),
    [cityModel.buildings]
  );

  return (
    <main id="main-content" className="profile-page" aria-label={`${profile.name} profile`}>
      <div className="profile-column">
        <header className="profile-header">
          <div className="profile-mark" aria-label={`${profile.login} monogram`}>
            NKJ
          </div>
          <div className="profile-meta-right">
            <nav className="profile-toc-icons" aria-label="Profile sections">
              <a className="profile-toc-link" href="#city-stats">
                City Stats
              </a>
              <a className="profile-toc-link" href="#repositories">
                Repositories
              </a>
              <a className="profile-toc-link" href="#languages">
                Languages
              </a>
              <a className="profile-toc-link" href="#connect">
                GitHub
              </a>
            </nav>
            <div>
              @{profile.login} · {profile.location ?? 'GitHub'}
            </div>
          </div>
        </header>

        <section id="about" aria-labelledby="profile-heading">
          <h1 id="profile-heading" className="profile-name">
            {profile.name}
          </h1>
          <div className="profile-prose">
            <p>{profile.bio || `Interactive GitHub city generated from @${profile.login}.`}</p>
            <p>
              {DWARKA_CONFIG.ABOUT_LINE} Each landmark represents a live repository in{' '}
              <strong>@{profile.login}</strong>, scaled logarithmically from analyzed source-code
              volume and file complexity. Unmarked courtyard residences serve as reserved plots for
              future software projects.
            </p>
          </div>
        </section>

        <hr className="profile-divider" />

        <section id="city-stats" aria-labelledby="stats-heading">
          <h2 id="stats-heading" className="profile-section-title">
            Live Dwarka Telemetry
          </h2>
          <div className="profile-stats-grid">
            <div className="profile-stat-box">
              <span className="profile-stat-num">{cityModel.stats.occupiedCount}</span>
              <span className="profile-stat-label">Project Buildings</span>
            </div>
            <div className="profile-stat-box">
              <span className="profile-stat-num">{cityModel.stats.totalBuildings}</span>
              <span className="profile-stat-label">Total City Buildings</span>
            </div>
            <div className="profile-stat-box">
              <span className="profile-stat-num">
                {formatCodeSize(cityModel.stats.totalSourceBytes)}
              </span>
              <span className="profile-stat-label">Analyzed Source Code</span>
            </div>
            <div className="profile-stat-box">
              <span className="profile-stat-num">{cityModel.stats.reservedEmptyCount}</span>
              <span className="profile-stat-label">Reserved Slots</span>
            </div>
          </div>
          <p className="profile-sync-note">
            Sync status: <strong>{syncState.status}</strong>
            {syncState.lastSyncedAt
              ? ` · Updated ${new Date(syncState.lastSyncedAt).toLocaleString()}`
              : ''}
          </p>
        </section>

        <hr className="profile-divider" />

        <section id="repositories" aria-labelledby="repos-heading">
          <h2 id="repos-heading" className="profile-section-title">
            Repository Buildings ({repoBuildings.length})
          </h2>
          <div className="sidequests-grid">
            {repoBuildings.map((b) => (
              <button
                key={b.buildingId}
                type="button"
                className="sidequest-card"
                onClick={() => focusBuildingFromDirectory(b.buildingId)}
                title={`Locate ${b.displayName} in the 3D city`}
              >
                <span
                  className="sidequest-icon"
                  style={{ borderColor: `${b.projectMarker.accent}55` }}
                  aria-hidden="true"
                >
                  <span style={{ color: b.projectMarker.accent }}>
                    <TechBadgeIcon icon={b.projectMarker.techIcon} size={18} />
                  </span>
                </span>
                <div className="sidequest-text">
                  <span className="sidequest-label">{b.displayName}</span>
                  <span className="sidequest-sub">
                    {formatCodeSize(b.sourceCodeBytes)} · {formatBuildingCategory(b.buildingType)} ·{' '}
                    {DISTRICT_LABELS[b.district]}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>

        <hr className="profile-divider" />

        <section id="languages" aria-labelledby="lang-heading">
          <h2 id="lang-heading" className="profile-section-title">
            Analyzed Codebase Languages
          </h2>
          <ul className="highlights-list">
            {cityModel.stats.languages.slice(0, 8).map((lang) => (
              <li key={lang.name}>
                <span className="highlights-arrow" aria-hidden="true">
                  →
                </span>
                <span>
                  {lang.name}: {formatCodeSize(lang.bytes)} ({lang.repoCount}{' '}
                  {lang.repoCount === 1 ? 'repository' : 'repositories'})
                </span>
              </li>
            ))}
          </ul>
        </section>

        <hr className="profile-divider" />

        <section id="connect" aria-labelledby="connect-heading">
          <h2 id="connect-heading" className="profile-section-title">
            GitHub Account
          </h2>
          <ul className="connect-list">
            <li className="connect-row">
              <IconGitHub />
              <span>GitHub</span>
              <a href={profile.htmlUrl} target="_blank" rel="noopener noreferrer">
                github.com/{profile.login} <IconExternal />
              </a>
            </li>
          </ul>
        </section>

        <footer className="profile-footer-cta">
          <button type="button" className="footer-city-btn" onClick={() => setViewMode('city')}>
            Explore Dwarka in 3D →
          </button>
        </footer>
      </div>
    </main>
  );
};
