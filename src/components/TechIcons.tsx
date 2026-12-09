import React from 'react';
import type { GitHubRepoRecord, TechIconId } from '../types/github';

export function resolveRepoTechIcon(repo: GitHubRepoRecord | null | undefined): TechIconId {
  if (!repo) return 'code';
  const name = repo.name.toLowerCase();
  const topics = repo.topics.map((t) => t.toLowerCase());
  const lang = (repo.language || '').toLowerCase();

  if (name.includes('sonar') || topics.includes('sonar-analysis')) return 'sonar';
  if (
    name.includes('shield') ||
    name.includes('phantom') ||
    name.includes('claimcheck') ||
    topics.includes('cybersecurity') ||
    topics.includes('supply-chain-security')
  ) {
    return 'security';
  }
  if (name.includes('phoenix') || name.includes('chakra')) return 'telemetry';
  if (topics.includes('react') || name.includes('taskflow')) return 'react';
  if (lang === 'typescript') return 'typescript';
  if (lang === 'python') return 'python';
  if (lang === 'javascript') return 'javascript';
  if (lang === 'html' || lang === 'css') return 'html';
  return 'code';
}

export function getTechLabel(icon: TechIconId): string {
  switch (icon) {
    case 'typescript':
      return 'TypeScript';
    case 'python':
      return 'Python';
    case 'javascript':
      return 'JavaScript';
    case 'html':
      return 'Web / HTML';
    case 'react':
      return 'React / TS';
    case 'security':
      return 'Security Gate';
    case 'sonar':
      return 'Acoustic / AI';
    case 'telemetry':
      return 'Systems / Signals';
    default:
      return 'Software Project';
  }
}

/**
 * Draws crisp vector technology & project icons onto a 96x96 CanvasTexture for 3D floating pins.
 */
export function drawTechIconCanvas(
  ctx: CanvasRenderingContext2D,
  icon: TechIconId,
  cx: number,
  cy: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (icon) {
    case 'sonar': {
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 6, 4.2, 0, Math.PI * 2);
      ctx.fill();
      for (const r of [11, 18]) {
        ctx.beginPath();
        ctx.arc(0, 6, r, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
      break;
    }
    case 'security': {
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(0, -17);
      ctx.lineTo(14, -11);
      ctx.lineTo(14, 2);
      ctx.quadraticCurveTo(14, 14, 0, 18);
      ctx.quadraticCurveTo(-14, 14, -14, 2);
      ctx.lineTo(-14, -11);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-6, 1);
      ctx.lineTo(-1.5, 6);
      ctx.lineTo(7, -4);
      ctx.stroke();
      break;
    }
    case 'telemetry': {
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-17, 2);
      ctx.lineTo(-9, 2);
      ctx.lineTo(-4, -12);
      ctx.lineTo(4, 13);
      ctx.lineTo(9, 2);
      ctx.lineTo(17, 2);
      ctx.stroke();
      break;
    }
    case 'react': {
      ctx.beginPath();
      ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.6;
      for (const angle of [0, Math.PI / 3, -Math.PI / 3]) {
        ctx.save();
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 6.8, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'python': {
      // Interlocking geometric twin bars representing Python logo cleanly
      ctx.beginPath();
      ctx.roundRect(-13, -14, 18, 12, 5);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-5, 2, 18, 12, 5);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(-8, -9, 2.1, 0, Math.PI * 2);
      ctx.arc(8, 9, 2.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'typescript': {
      ctx.font = '800 22px Inter, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TS', 0, 1);
      break;
    }
    case 'javascript': {
      ctx.font = '800 22px Inter, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('JS', 0, 1);
      break;
    }
    case 'html':
    case 'code':
    default: {
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(-7, -9);
      ctx.lineTo(-15, 0);
      ctx.lineTo(-7, 9);
      ctx.moveTo(7, -9);
      ctx.lineTo(15, 0);
      ctx.lineTo(7, 9);
      ctx.moveTo(2, -11);
      ctx.lineTo(-2, 11);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

export const TechBadgeIcon: React.FC<{ icon: TechIconId; size?: number }> = ({
  icon,
  size = 15,
}) => {
  switch (icon) {
    case 'sonar':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="17" r="2.2" fill="currentColor" stroke="none" />
          <path d="M7.5 13a6.5 6.5 0 0 1 9 0" />
          <path d="M4.5 9.5a11 11 0 0 1 15 0" />
        </svg>
      );
    case 'security':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3l8 3.5v5.5c0 4.5-3.3 8.1-8 9.5-4.7-1.4-8-5-8-9.5V6.5L12 3z" />
          <path d="m8.8 12.2 2.2 2.2 4.3-4.5" />
        </svg>
      );
    case 'telemetry':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 12h4l3-7 4 14 3-7h4" />
        </svg>
      );
    case 'react':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
          <ellipse cx="12" cy="12" rx="9" ry="3.8" />
          <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(60 12 12)" />
          <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-60 12 12)" />
        </svg>
      );
    case 'python':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <rect x="4" y="4" width="11" height="7" rx="3" />
          <rect x="9" y="13" width="11" height="7" rx="3" />
        </svg>
      );
    case 'typescript':
      return (
        <span style={{ fontSize: Math.round(size * 0.72), fontWeight: 800, letterSpacing: '-0.03em' }}>
          TS
        </span>
      );
    case 'javascript':
      return (
        <span style={{ fontSize: Math.round(size * 0.72), fontWeight: 800, letterSpacing: '-0.03em' }}>
          JS
        </span>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 6l-3 12" />
        </svg>
      );
  }
};
