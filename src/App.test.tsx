// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

describe('Dense GitHub Metropolis interactive shell & 2D/3D parity', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    const store = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
        clear: () => store.clear(),
      },
    });
    window.location.hash = '';
    if (!document.querySelector('meta[name="color-scheme"]')) {
      const meta = document.createElement('meta');
      meta.setAttribute('name', 'color-scheme');
      meta.setAttribute('content', 'light dark');
      document.head.appendChild(meta);
    }
    if (!window.matchMedia) {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: vi.fn().mockImplementation((query: string) => ({
          matches: false,
          media: query,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        })),
      });
    }
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(null, { status: 304 }))
    );

    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    container.remove();
    document.body.innerHTML = '';
  });

  it('switches modes between City and Profile without Blueprint button, showing analyzed codebase telemetry', async () => {
    const root = createRoot(container);
    await act(async () => {
      root.render(<App />);
    });

    expect(container.querySelector('button[aria-label="Blueprint Showcase"]')).toBeNull();
    expect(container.querySelectorAll('.bottom-dock .dock-btn').length).toBe(3);

    const themeBtn = container.querySelector(
      'button[aria-label*="Switch to"]'
    ) as HTMLButtonElement;
    await act(async () => {
      themeBtn.click();
    });
    expect(document.documentElement.dataset.theme).toBe('dark');

    const profileBtn = container.querySelector(
      'button[aria-label="Home and Profile"]'
    ) as HTMLButtonElement;
    await act(async () => {
      profileBtn.click();
    });
    expect(container.textContent).toContain('Narayan Kumar Jha');
    expect(container.textContent).toContain('CHAKRA-DPI-AWS');
    expect(container.textContent).toContain('Analyzed Source Code');

    await act(async () => {
      root.unmount();
    });
  });

  it('opens Directory, displays minimalist card for CHAKRA-DPI-AWS, switches to 2D map, and opens reserved house card', async () => {
    const root = createRoot(container);
    await act(async () => {
      root.render(<App />);
    });

    expect(container.querySelector('button[aria-label="Enter fullscreen"]')).toBeTruthy();
    expect(container.querySelector('.top-swatches')).toBeNull();

    const zoomInBtn = container.querySelector('button[aria-label="Zoom in"]') as HTMLButtonElement;
    const zoomOutBtn = container.querySelector('button[aria-label="Zoom out"]') as HTMLButtonElement;
    const zoomResetBtn = container.querySelector('button[aria-label="Reset and recenter city camera"]') as HTMLButtonElement;
    expect(zoomInBtn).toBeTruthy();
    expect(zoomOutBtn).toBeTruthy();
    expect(zoomResetBtn).toBeTruthy();
    await act(async () => {
      zoomInBtn.click();
      zoomOutBtn.click();
      zoomResetBtn.click();
    });

    const dirBtn = container.querySelector(
      'button[aria-label="Open GitHub city directory"]'
    ) as HTMLButtonElement;
    await act(async () => {
      dirBtn.click();
    });

    const targetBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('CHAKRA-DPI-AWS')
    ) as HTMLButtonElement;
    expect(targetBtn).toBeTruthy();

    await act(async () => {
      targetBtn.click();
    });

    const region = container.querySelector(
      'aside[aria-label="CHAKRA-DPI-AWS repository details"]'
    );
    expect(region).toBeTruthy();
    expect(region?.querySelector('.project-card-title')?.textContent).toBe('CHAKRA-DPI-AWS');
    expect(region?.querySelector('.project-card-summary')).toBeTruthy();
    expect(region?.querySelector('.project-card-badge')).toBeNull();
    expect(region?.textContent).not.toContain('Codebase Size');
    expect(region?.textContent).not.toContain('Stars');
    const anchor = region?.querySelector('a[href="https://github.com/narayan-nkj/CHAKRA-DPI-AWS"]');
    expect(anchor?.getAttribute('target')).toBe('_blank');

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(
      container.querySelector('aside[aria-label="CHAKRA-DPI-AWS repository details"]')
    ).toBeNull();

    // Switch to 2D Architectural Map and click a reserved finished building
    const map2dBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent === '2D'
    ) as HTMLButtonElement;
    await act(async () => {
      map2dBtn?.click();
    });
    expect(container.textContent).toContain('Fit City');

    const reservedBtn = Array.from(container.querySelectorAll('button, [role="button"]')).find(
      (el) => el.getAttribute('aria-label')?.toLowerCase().includes('reserved')
    ) as HTMLElement | undefined;
    expect(reservedBtn).toBeTruthy();
    await act(async () => {
      reservedBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(container.textContent).toContain('Available for your next project');

    await act(async () => {
      root.unmount();
    });
  });
});
