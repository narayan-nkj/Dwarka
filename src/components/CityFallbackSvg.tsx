import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DISTRICT_LABELS } from '../data/cityModel';
import { DWARKA_2D_LEGEND, getPlan2DZoneMarkers } from '../dwarka/plan2d';
import { triggerLoaderExit } from '../loader/exit';
import { loaderProgress } from '../loader/progress';
import { usePortfolio } from '../state/PortfolioContext';
import type { CityDistrict } from '../types/github';
import { formatCodeSize } from './ProjectCard';
import { TechBadgeIcon } from './TechIcons';

const SVG_W = 1600;
const SVG_H = 1040;
const MIN_MAP_ZOOM = 0.45;
const MAX_MAP_ZOOM = 4.2;

const ZONE_FILTERS: Array<{ id: CityDistrict | 'all'; label: string }> = [
  { id: 'all', label: 'All Zones' },
  { id: 'cbd', label: 'Royal Palace' },
  { id: 'startup', label: 'Council Quarter' },
  { id: 'residential', label: 'Residential' },
  { id: 'tech', label: 'Harbour' },
  { id: 'energy', label: 'Fortified Walls' },
];

export const CityFallbackSvg: React.FC<{ reason: 'webgl' | 'low-power' }> = ({ reason }) => {
  const {
    resolvedTheme,
    cityModel,
    activeBuildingId,
    selectedBuildingId,
    districtFilter,
    setDistrictFilter,
    setActiveBuildingId,
    selectBuilding,
    recenterNonce,
    cameraPreset,
    presetNonce,
    zoomStepFactor,
    zoomStepNonce,
    setLowPowerMode,
  } = usePortfolio();

  const plan = cityModel.dwarkaPlan;
  const bounds = cityModel.islandBounds;
  const mapScale = useMemo(() => {
    const sx = (SVG_W * 0.76) / Math.max(20, bounds.width);
    const sy = (SVG_H * 0.64) / Math.max(20, bounds.depth);
    return Math.min(sx, sy);
  }, [bounds.width, bounds.depth]);

  const toMapX = useCallback(
    (worldX: number) => SVG_W / 2 + (worldX - bounds.centerX) * mapScale,
    [bounds.centerX, mapScale]
  );
  const toMapY = useCallback(
    (worldZ: number) => SVG_H / 2 + 28 + (worldZ - bounds.centerZ) * mapScale,
    [bounds.centerZ, mapScale]
  );

  const svgRef = useRef<SVGSVGElement>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1.0);
  const [searchQuery, setSearchQuery] = useState('');
  const [labelsVisible, setLabelsVisible] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setLabelsVisible(true);
      requestAnimationFrame(() => {
        loaderProgress.setStage('assets', 1);
        loaderProgress.setStage('gpuCompile', 1);
        loaderProgress.markFirstFrameRendered(() => triggerLoaderExit());
      });
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const dragRef = useRef<{ active: boolean; x: number; y: number; moved: boolean }>({
    active: false,
    x: 0,
    y: 0,
    moved: false,
  });

  useEffect(() => {
    setPan({ x: 0, y: 0 });
    setZoom(1.0);
  }, [recenterNonce]);

  useEffect(() => {
    if (presetNonce === 0) return;
    setPan({ x: 0, y: 0 });
    if (cameraPreset === 'island') setZoom(0.68);
    else if (cameraPreset === 'district') setZoom(0.92);
    else setZoom(1.08);
  }, [cameraPreset, presetNonce]);

  useEffect(() => {
    if (zoomStepNonce === 0) return;
    setZoom((z) => Math.max(MIN_MAP_ZOOM, Math.min(MAX_MAP_ZOOM, z * zoomStepFactor)));
  }, [zoomStepFactor, zoomStepNonce]);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 28;
      else if (e.deltaMode === 2) dy *= 320;
      dy = Math.max(-110, Math.min(110, dy));
      if (dy === 0) return;
      const sens = e.ctrlKey ? 0.0088 : 0.0024;
      setZoom((z) => Math.max(MIN_MAP_ZOOM, Math.min(MAX_MAP_ZOOM, z * Math.exp(-dy * sens))));
    };

    type WebKitGestureEvent = Event & { scale?: number };
    let gestureBase = 1.0;
    const onGestureStart = (e: Event) => {
      e.preventDefault();
      setZoom((curr) => {
        gestureBase = curr;
        return curr;
      });
    };
    const onGestureChange = (e: Event) => {
      e.preventDefault();
      const scale = (e as WebKitGestureEvent).scale ?? 1;
      setZoom(Math.max(MIN_MAP_ZOOM, Math.min(MAX_MAP_ZOOM, gestureBase * Math.pow(scale, 1.05))));
    };
    const onGestureEnd = (e: Event) => e.preventDefault();

    svgEl.addEventListener('wheel', handleWheel, { passive: false });
    svgEl.addEventListener('gesturestart', onGestureStart, { passive: false });
    svgEl.addEventListener('gesturechange', onGestureChange, { passive: false });
    svgEl.addEventListener('gestureend', onGestureEnd, { passive: false });
    return () => {
      svgEl.removeEventListener('wheel', handleWheel);
      svgEl.removeEventListener('gesturestart', onGestureStart);
      svgEl.removeEventListener('gesturechange', onGestureChange);
      svgEl.removeEventListener('gestureend', onGestureEnd);
    };
  }, []);

  const isDark = resolvedTheme === 'dark';

  const onPointerDown = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    dragRef.current = { active: true, x: e.clientX, y: e.clientY, moved: false };
  }, []);

  const onPointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.x;
      const dy = e.clientY - dragRef.current.y;
      if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;
      dragRef.current.x = e.clientX;
      dragRef.current.y = e.clientY;
      setPan((p) => ({
        x: Math.max(-560, Math.min(560, p.x + dx / zoom)),
        y: Math.max(-380, Math.min(380, p.y + dy / zoom)),
      }));
    },
    [zoom]
  );

  const onPointerUp = useCallback(() => {
    dragRef.current.active = false;
  }, []);

  const islandPath = useMemo(() => {
    const pts = cityModel.islandPerimeter;
    if (pts.length < 3) return '';
    const n = pts.length;
    const sampled: Array<[number, number]> = [];
    const stepsPerSeg = 6;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];
      for (let s = 0; s < stepsPerSeg; s++) {
        const t = s / stepsPerSeg;
        const t2 = t * t;
        const t3 = t2 * t;
        const x =
          0.5 *
          (2 * p1[0] +
            (-p0[0] + p2[0]) * t +
            (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
            (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
        const z =
          0.5 *
          (2 * p1[1] +
            (-p0[1] + p2[1]) * t +
            (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
            (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
        sampled.push([toMapX(x), toMapY(z)]);
      }
    }
    return (
      sampled
        .map(([sx, sy], idx) => `${idx === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`)
        .join(' ') + ' Z'
    );
  }, [cityModel.islandPerimeter, toMapX, toMapY]);

  const wallPath = useMemo(
    () =>
      plan.wallPolygon
        .map(([x, z], idx) => `${idx === 0 ? 'M' : 'L'} ${toMapX(x).toFixed(1)} ${toMapY(z).toFixed(1)}`)
        .join(' ') + ' Z',
    [plan.wallPolygon, toMapX, toMapY]
  );

  const strokeInk = isDark ? '#d8ccb8' : '#4a3824';
  const islandFill = isDark ? '#5d503e' : '#e6d8bd';
  const roadColor = isDark ? '#4a4136' : '#c9baa0';
  const buildingFill = isDark ? '#866b4c' : '#d8b282';
  const reservedFill = isDark ? '#6f5b44' : '#e4d3b8';
  const roofAccentFill = isDark ? '#7d4334' : '#b7664b';
  const markerBg = isDark ? '#0b1929' : '#faf5eb';
  const shadowColor = isDark ? 'rgba(0,0,0,0.68)' : 'rgba(22,55,72,0.22)';

  const q = searchQuery.trim().toLowerCase();
  const zoneMarkers = getPlan2DZoneMarkers(plan);

  return (
    <div className="svg-fallback-wrap">
      <div className="map2d-toolbar" role="region" aria-label="2D master plan controls">
        <div className="map2d-controls-row">
          <span className="map2d-badge">
            {reason === 'webgl'
              ? `Dwarka 2D Master Plan (${cityModel.stats.totalBuildings} structures)`
              : `Dwarka 2D Master Plan (${cityModel.stats.totalBuildings} structures)`}
          </span>
          <div className="map2d-btn-group">
            <button
              type="button"
              className="map2d-btn"
              onClick={() => setZoom((z) => Math.min(3.6, z * 1.24))}
              title="Zoom in 2D map"
            >
              +
            </button>
            <button
              type="button"
              className="map2d-btn"
              onClick={() => setZoom((z) => Math.max(0.65, z * 0.8))}
              title="Zoom out 2D map"
            >
              −
            </button>
            <button
              type="button"
              className="map2d-btn"
              onClick={() => {
                setPan({ x: 0, y: 0 });
                setZoom(1.0);
              }}
              title="Fit entire city"
            >
              Fit City
            </button>
            {reason === 'low-power' && (
              <button
                type="button"
                className="map2d-btn"
                onClick={() => setLowPowerMode(false)}
                title="Switch back to 3D city"
              >
                3D View
              </button>
            )}
          </div>
        </div>

        <div className="map2d-filter-row">
          <input
            type="search"
            className="map2d-search"
            placeholder="Filter repos on plan…"
            aria-label="Filter repositories on 2D master plan"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <div className="map2d-pills">
            {ZONE_FILTERS.map((df) => (
              <button
                key={df.id}
                type="button"
                className="map2d-pill"
                aria-pressed={districtFilter === df.id}
                onClick={() => setDistrictFilter(df.id)}
              >
                {df.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 5-Zone Master Plan Legend Card (visible only in 2D plan view) */}
      <aside className="plan2d-legend-card" aria-label="Dwarka five-zone master plan legend">
        <div className="plan2d-legend-title">Dwarka Five-Zone Plan</div>
        <ol className="plan2d-legend-list">
          {DWARKA_2D_LEGEND.map((item) => (
            <li key={item.zoneNumber} className="plan2d-legend-item">
              <span className="plan2d-legend-num" aria-hidden="true">
                {item.zoneNumber}
              </span>
              <span>
                <strong>{item.label}</strong>
                <span className="plan2d-legend-desc"> — {item.description}</span>
              </span>
            </li>
          ))}
        </ol>
      </aside>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${SVG_W} ${SVG_H}`}
        className="scene-canvas"
        style={{ touchAction: 'none' }}
        role="img"
        aria-label={`Interactive 2D master plan of Dwarka for GitHub profile ${cityModel.owner.login}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={() => {
          if (!dragRef.current.moved && selectedBuildingId) {
            selectBuilding(null);
          }
        }}
      >
        <g
          transform={`translate(${SVG_W / 2} ${SVG_H / 2}) scale(${zoom}) translate(${-SVG_W / 2 + pan.x} ${-SVG_H / 2 + pan.y})`}
        >
          {/* Concentric sea ripple contours */}
          {[1.12, 1.07].map((sc, idx) => (
            <path
              key={sc}
              d={islandPath}
              fill="none"
              stroke={strokeInk}
              strokeWidth="0.9"
              opacity={idx === 0 ? 0.14 : 0.24}
              transform={`translate(${SVG_W / 2} ${SVG_H / 2}) scale(${sc}) translate(${-SVG_W / 2} ${-SVG_H / 2})`}
            />
          ))}
          {/* Island coastline */}
          <path d={islandPath} fill={islandFill} stroke={strokeInk} strokeWidth="1.5" />

          {/* Harbour Quay & Breakwater */}
          <g>
            <rect
              x={toMapX(plan.harbour.quayCenter[0]) - (plan.harbour.quayLength * mapScale) / 2}
              y={toMapY(plan.harbour.quayCenter[1]) - (plan.harbour.quayWidth * mapScale) / 2}
              width={plan.harbour.quayLength * mapScale}
              height={plan.harbour.quayWidth * mapScale}
              transform={`rotate(${((-plan.harbour.quayAngle * 180) / Math.PI).toFixed(2)} ${toMapX(plan.harbour.quayCenter[0])} ${toMapY(plan.harbour.quayCenter[1])})`}
              fill={buildingFill}
              stroke={strokeInk}
              strokeWidth="1.1"
            />
            <polyline
              points={plan.harbour.breakwaterPoints.map(([bx, bz]) => `${toMapX(bx)},${toMapY(bz)}`).join(' ')}
              fill="none"
              stroke={strokeInk}
              strokeWidth={1.35 * mapScale}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points={plan.harbour.breakwaterPoints.map(([bx, bz]) => `${toMapX(bx)},${toMapY(bz)}`).join(' ')}
              fill="none"
              stroke={buildingFill}
              strokeWidth={Math.max(2, 1.35 * mapScale - 2.4)}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>

          {/* Fortified Wall Double-Line Rampart & Bastions */}
          <path d={wallPath} fill="none" stroke={strokeInk} strokeWidth="2.8" />
          <path d={wallPath} fill="none" stroke={islandFill} strokeWidth="1.2" />
          {plan.bastions.map((b, i) => (
            <circle
              key={i}
              cx={toMapX(b.x)}
              cy={toMapY(b.z)}
              r={b.radius * mapScale * 0.85}
              fill={buildingFill}
              stroke={strokeInk}
              strokeWidth="0.9"
            />
          ))}

          {/* Curved & Paired Stone-Paved Avenue Polylines */}
          {plan.avenues.map((av) => {
            const pts = av.curvePoints && av.curvePoints.length >= 2 ? av.curvePoints : [av.start, av.end];
            const pathStr = pts.map(([px, pz], idx) => `${idx === 0 ? 'M' : 'L'} ${toMapX(px).toFixed(1)} ${toMapY(pz).toFixed(1)}`).join(' ');
            const halfW = (av.width * mapScale) * 0.5;
            return (
              <g key={av.id}>
                <path d={pathStr} fill="none" stroke={strokeInk} strokeWidth={av.width * mapScale + 1.5} strokeLinecap="round" strokeLinejoin="round" opacity="0.55" />
                <path d={pathStr} fill="none" stroke={roadColor} strokeWidth={Math.max(1.5, halfW * 2)} strokeLinecap="round" strokeLinejoin="round" />
              </g>
            );
          })}

          {/* Royal Palace Citadel Cloister & Forecourt Plaza */}
          <rect
            x={toMapX(plan.precinct.center[0] - plan.precinct.halfSize)}
            y={toMapY(plan.precinct.center[1] - plan.precinct.halfSize)}
            width={plan.precinct.halfSize * 2 * mapScale}
            height={plan.precinct.halfSize * 2 * mapScale}
            fill="none"
            stroke={strokeInk}
            strokeWidth="1.2"
            strokeDasharray="4 3"
          />
          <g>
            <circle
              cx={toMapX(plan.precinct.plazaPos[0])}
              cy={toMapY(plan.precinct.plazaPos[1])}
              r={plan.precinct.plazaRadius * mapScale}
              fill={roadColor}
              stroke={strokeInk}
              strokeWidth="1.0"
            />
            {Array.from({ length: 16 }).map((_, si) => {
              const a = (si / 16) * Math.PI * 2;
              const px = toMapX(plan.precinct.plazaPos[0]);
              const py = toMapY(plan.precinct.plazaPos[1]);
              const r = plan.precinct.plazaRadius * mapScale * 0.92;
              return (
                <line
                  key={si}
                  x1={px}
                  y1={py}
                  x2={px + Math.cos(a) * r}
                  y2={py + Math.sin(a) * r}
                  stroke={strokeInk}
                  strokeWidth="0.6"
                  opacity="0.7"
                />
              );
            })}
          </g>

          {/* Sacred Groves & Trees */}
          {plan.trees.map((t, i) => (
            <circle
              key={i}
              cx={toMapX(t.x)}
              cy={toMapY(t.z)}
              r={t.scale * (t.kind === 'banyan' ? 4.8 : 3.2)}
              fill={isDark ? '#141414' : '#dce0e5'}
              stroke={strokeInk}
              strokeWidth="0.55"
            />
          ))}

          {/* Ancient Ships */}
          {plan.ships.map((s) => {
            const sx = toMapX(s.x);
            const sy = toMapY(s.z);
            const deg = -((s.heading * 180) / Math.PI);
            return (
              <g key={s.id} transform={`translate(${sx}, ${sy}) rotate(${deg.toFixed(1)})`}>
                <polygon
                  points="-7,-3 6,-3 10,0 6,3 -7,3"
                  fill={buildingFill}
                  stroke={strokeInk}
                  strokeWidth="0.85"
                />
              </g>
            );
          })}

          {/* All Structures (Landmarks + Courtyard Houses) */}
          {cityModel.buildings.map((b) => {
            const bw = b.footprintWidth * mapScale;
            const bd = b.footprintDepth * mapScale;
            const cx = toMapX(b.position[0]);
            const cy = toMapY(b.position[2]);
            const x = cx - bw / 2;
            const y = cy - bd / 2;
            const sh = b.isOccupied ? Math.min(8, 2 + b.buildingHeight * 0.7) : 2.2;
            const matchesDistrict = districtFilter === 'all' || b.district === districtFilter;
            const matchesSearch =
              !q ||
              (b.repo &&
                (b.repo.name.toLowerCase().includes(q) ||
                  (b.repo.language?.toLowerCase().includes(q) ?? false) ||
                  (b.landmarkRole?.toLowerCase().includes(q) ?? false)));
            const dimmed = !matchesDistrict || (q.length > 0 && (!b.isOccupied || !matchesSearch));

            const deg = -((b.rotationY * 180) / Math.PI);
            const rotAttr = deg !== 0 ? `rotate(${deg.toFixed(2)} ${cx} ${cy})` : undefined;

            if (!b.isOccupied && !b.isReservedSlot) {
              return (
                <g key={b.buildingId} opacity={dimmed ? 0.35 : 0.94} transform={rotAttr}>
                  <rect x={x + sh} y={y + sh} width={bw} height={bd} fill={shadowColor} />
                  <rect x={x} y={y} width={bw} height={bd} fill={buildingFill} stroke={strokeInk} strokeWidth="0.7" />
                  <rect x={x + bw * 0.28} y={y + bd * 0.28} width={bw * 0.44} height={bd * 0.44} fill={roadColor} stroke={strokeInk} strokeWidth="0.45" />
                </g>
              );
            }

            const isSelected = selectedBuildingId === b.buildingId;
            const isHovered = activeBuildingId === b.buildingId;
            const highlighted = isSelected || isHovered;

            return (
              <g
                key={b.buildingId}
                role="button"
                tabIndex={0}
                aria-label={
                  b.isOccupied && b.repo
                    ? `${b.landmarkRole ?? 'Landmark'}, repository ${b.repo.name}: ${formatCodeSize(b.repo.sourceCodeBytes)}, ${DISTRICT_LABELS[b.district]}`
                    : `Reserved courtyard plot in ${DISTRICT_LABELS[b.district]}`
                }
                style={{ cursor: 'pointer', opacity: dimmed ? 0.34 : 1 }}
                transform={rotAttr}
                onPointerEnter={() => setActiveBuildingId(b.buildingId, false)}
                onPointerLeave={() => setActiveBuildingId(null, false)}
                onFocus={() => setActiveBuildingId(b.buildingId, false)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (dragRef.current.moved) return;
                  if (b.isOccupied && b.repo?.htmlUrl) {
                    window.open(b.repo.htmlUrl, '_blank', 'noopener,noreferrer');
                  }
                  const rect = (e.currentTarget as SVGGElement).getBoundingClientRect();
                  selectBuilding(b.buildingId, { x: rect.left + rect.width / 2, y: rect.top });
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    const rect = (e.currentTarget as SVGGElement).getBoundingClientRect();
                    selectBuilding(b.buildingId, { x: rect.left + rect.width / 2, y: rect.top });
                  }
                }}
              >
                <rect x={x + sh} y={y + sh} width={bw} height={bd} fill={shadowColor} />
                <rect
                  x={x}
                  y={y}
                  width={bw}
                  height={bd}
                  fill={highlighted && b.isOccupied ? `${b.projectMarker.accent}42` : b.isOccupied ? buildingFill : reservedFill}
                  stroke={highlighted ? b.projectMarker.accent : strokeInk}
                  strokeWidth={b.isOccupied ? 1.15 : 0.85}
                />
                <rect
                  x={x + bw * 0.24}
                  y={y + bd * 0.24}
                  width={bw * 0.52}
                  height={bd * 0.52}
                  fill={highlighted && b.isOccupied ? `${b.projectMarker.accent}68` : roofAccentFill}
                  stroke={strokeInk}
                  strokeWidth="0.6"
                />

                {b.isOccupied && (
                  <g transform={`translate(${cx - 10}, ${y - 18})`}>
                    <rect
                      width="20"
                      height="20"
                      rx="5.5"
                      fill={b.projectMarker.accent}
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                    <foreignObject x="2" y="2" width="16" height="16">
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          display: 'grid',
                          placeItems: 'center',
                          color: '#ffffff',
                        }}
                      >
                        <TechBadgeIcon icon={b.projectMarker.techIcon} size={11} />
                      </div>
                    </foreignObject>
                  </g>
                )}
              </g>
            );
          })}

          {/* Five Numbered White-Outline Circular Zone Markers (1..5) */}
          {zoneMarkers.map((zm) => {
            const mx = toMapX(zm.x);
            const my = toMapY(zm.z);
            return (
              <g
                key={zm.zoneNumber}
                transform={`translate(${mx}, ${my})`}
                className={`plan2d-zone-marker${labelsVisible ? ' is-visible' : ''}`}
                style={{ pointerEvents: 'none' }}
              >
                <circle r="14" fill={markerBg} stroke={strokeInk} strokeWidth="2" />
                <text
                  x="0"
                  y="4.5"
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight="700"
                  fill={strokeInk}
                >
                  {zm.zoneNumber}
                </text>
                <g transform="translate(20, -10)">
                  <rect
                    x="0"
                    y="0"
                    width={zm.label.length * 7.6 + 16}
                    height="20"
                    rx="4"
                    fill={markerBg}
                    stroke={strokeInk}
                    strokeWidth="1"
                  />
                  <text x="8" y="13.5" fontSize="11" fontWeight="600" fill={strokeInk}>
                    {zm.label}
                  </text>
                </g>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
};
