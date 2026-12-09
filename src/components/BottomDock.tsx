import React, { useEffect, useRef } from 'react';
import { DWARKA_CONFIG } from '../dwarka/config';
import { usePortfolio } from '../state/PortfolioContext';
import { IconCity, IconHome, IconMoon, IconSun } from './Icons';

export const BottomDock: React.FC = () => {
  const { viewMode, setViewMode, resolvedTheme, toggleTheme } = usePortfolio();
  const barRef = useRef<HTMLDivElement>(null);

  // Roving tabindex fallback for browsers without native focusgroup
  useEffect(() => {
    const bar = barRef.current;
    if (!bar || 'focusGroup' in HTMLElement.prototype) return;

    const items = Array.from(bar.querySelectorAll<HTMLButtonElement>('button'));
    items.forEach((btn, idx) => {
      btn.tabIndex = idx === 0 ? 0 : -1;
    });

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (target instanceof HTMLButtonElement && items.includes(target)) {
        items.forEach((b) => {
          b.tabIndex = b === target ? 0 : -1;
        });
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement;
      const idx = items.indexOf(active as HTMLButtonElement);
      if (idx === -1) return;
      const rtl = getComputedStyle(bar).direction === 'rtl';
      let nextIdx: number | null = null;
      if (e.key === 'ArrowRight') nextIdx = (idx + (rtl ? -1 : 1) + items.length) % items.length;
      if (e.key === 'ArrowLeft') nextIdx = (idx + (rtl ? 1 : -1) + items.length) % items.length;
      if (e.key === 'Home') nextIdx = 0;
      if (e.key === 'End') nextIdx = items.length - 1;

      if (nextIdx !== null) {
        e.preventDefault();
        items[nextIdx].focus();
      }
    };

    bar.addEventListener('focusin', onFocusIn);
    bar.addEventListener('keydown', onKeyDown);
    return () => {
      bar.removeEventListener('focusin', onFocusIn);
      bar.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <nav className="bottom-dock-wrap" aria-label="Primary view and theme dock">
      <div
        ref={barRef}
        className="bottom-dock"
        role="toolbar"
        aria-label="Portfolio modes"
        {...({ focusgroup: 'toolbar wrap' } as Record<string, string>)}
      >
        <div className="dock-group" role="group" aria-label="View modes">
          <button
            type="button"
            className="dock-btn is-mode"
            aria-pressed={viewMode === 'profile'}
            aria-label="Home and Profile"
            onClick={() => setViewMode('profile')}
          >
            <IconHome />
            <span className="dock-btn-tooltip" aria-hidden="true">
              Home / Profile
            </span>
          </button>

          <button
            type="button"
            className="dock-btn is-mode"
            aria-pressed={viewMode === 'city'}
            aria-label="City Map"
            title={DWARKA_CONFIG.ABOUT_LINE}
            onClick={() => setViewMode('city')}
          >
            <IconCity />
            <span className="dock-btn-tooltip" aria-hidden="true">
              City
            </span>
          </button>
        </div>

        <span className="dock-separator" role="separator" aria-orientation="vertical" />

        <div className="dock-group" role="group" aria-label="Theme">
          <button
            type="button"
            className="dock-btn"
            aria-pressed={resolvedTheme === 'dark'}
            aria-label={
              resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
            }
            onClick={toggleTheme}
          >
            {resolvedTheme === 'dark' ? <IconMoon /> : <IconSun />}
            <span className="dock-btn-tooltip" aria-hidden="true">
              {resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode'}
            </span>
          </button>
        </div>
      </div>
    </nav>
  );
};
