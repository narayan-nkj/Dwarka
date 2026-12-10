import * as THREE from 'three';
import { DWARKA_CONFIG } from '../dwarka/config';
import type { PalacePBRMaterials } from './materials';

export interface PalaceFlagHandle {
  mesh: THREE.Mesh;
  basePositions: Float32Array;
  phase: number;
  period: number;
  length: number;
}

export interface PalaceDoveHandle {
  group: THREE.Group;
  cx: number;
  cy: number;
  cz: number;
  radius: number;
  speed: number;
  phase: number;
}

export interface PalacePeacockHandle {
  group: THREE.Group;
  cx: number;
  cz: number;
  phase: number;
}

export interface PalaceAnimationContext {
  mats: PalacePBRMaterials;
  chakraFinial: THREE.Object3D | null;
  haloSprite: THREE.Sprite | null;
  flags: PalaceFlagHandle[];
  doves: PalaceDoveHandle[];
  peacocks: PalacePeacockHandle[];
  lotusPadInst: THREE.InstancedMesh | null;
  lotusBaseMatrices: Float32Array;
  aartiInst: THREE.InstancedMesh | null;
  aartiOrders: number[];
  pointLights: THREE.PointLight[];
  coneLights: THREE.Mesh[];
  emissiveFade: number;
}

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

/**
 * Updates all Royal Palace (Rajaprasada) live animations per frame with zero allocations:
 * - Water normal scroll
 * - 6°/s Sudarshana chakra finial rotation
 * - Pennant wave sway (±6° over 1.2..2s)
 * - Gentle lotus pad bobbing
 * - Strolling peacocks in flanking Udyana gardens
 * - Circling doves around gilded spire crown
 * - Nighttime 25s Aarti wave lighting main staircase & plinth diyas one-by-one over 4s
 * - Loader exit emissive fade-in & day/night light balance
 */
export function updatePalaceAnimation(
  ctx: PalaceAnimationContext,
  elapsedSec: number,
  dtSec: number,
  isPaused: boolean,
  reducedMotion: boolean,
  isNight: boolean
): void {
  const activeTime = isPaused || reducedMotion ? 0 : elapsedSec;

  // Fade emissive brightness 0 -> 1 over ~1.2s when exiting loader
  ctx.emissiveFade = Math.min(1, ctx.emissiveFade + dtSec / 1.2);
  const nightTarget = isNight ? 1 : 0;
  const nightStrength = nightTarget * ctx.emissiveFade;

  // 1. Palace PBR emissives & subtle chakra floor inlay glow
  ctx.mats.emissiveWindow.emissiveIntensity = isNight ? 1.55 * ctx.emissiveFade : 0.08;
  ctx.mats.chakraInlay.emissiveIntensity = isNight ? 0.85 * ctx.emissiveFade : 0.14;
  ctx.mats.lampGlow.color.setHex(isNight ? 0xffdfa0 : 0xffebb8);

  for (const jMat of ctx.mats.jewelAccents) {
    jMat.emissiveIntensity = isNight ? 0.65 * ctx.emissiveFade : 0.15;
  }

  // Nighttime point lights & gate light cones
  for (let i = 0; i < ctx.pointLights.length; i++) {
    const pl = ctx.pointLights[i];
    const baseInt = (pl.userData.baseIntensity as number) || 1.2;
    const flicker = isPaused || reducedMotion ? 1 : 0.94 + Math.sin(activeTime * 4.2 + i * 1.9) * 0.06;
    pl.intensity = nightStrength * baseInt * flicker;
  }
  for (let i = 0; i < ctx.coneLights.length; i++) {
    const mesh = ctx.coneLights[i];
    mesh.visible = nightStrength > 0.04;
    const mat = mesh.material as THREE.MeshBasicMaterial;
    mat.opacity = 0.095 * nightStrength;
  }

  // Spire white-gold divine halo sprite (subtle, static if reduced motion)
  if (ctx.haloSprite) {
    ctx.haloSprite.visible = true;
    const breath = reducedMotion || isPaused ? 0 : Math.sin(activeTime * ((Math.PI * 2) / 8.0)) * 0.04;
    ctx.mats.haloMat.opacity = (isNight ? 0.24 : 0.11) * ctx.emissiveFade + breath;
  }

  // 2. Water shader uniforms
  ctx.mats.waterShaderMat.uniforms.uTime.value = activeTime;
  ctx.mats.waterShaderMat.uniforms.uDark.value = nightTarget;

  if (isPaused || reducedMotion) {
    // Keep static Aarti diyas dimly lit at night when paused/reduced-motion
    if (ctx.aartiInst) {
      for (let i = 0; i < ctx.aartiOrders.length; i++) {
        _color.setRGB(isNight ? 0.95 * ctx.emissiveFade : 0.55, isNight ? 0.78 * ctx.emissiveFade : 0.45, 0.35);
        ctx.aartiInst.setColorAt(i, _color);
      }
      if (ctx.aartiInst.instanceColor) ctx.aartiInst.instanceColor.needsUpdate = true;
    }
    return;
  }

  // 3. Chakra Finial rotation at 6 deg/sec
  if (ctx.chakraFinial) {
    ctx.chakraFinial.rotation.y += (dtSec * 6 * Math.PI) / 180;
  }

  // 4. Flag vertex sway (±6 deg equivalent tip displacement, 1.2..2s period)
  for (let i = 0; i < ctx.flags.length; i++) {
    const f = ctx.flags[i];
    const posAttr = f.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const base = f.basePositions;
    const omega = (Math.PI * 2) / f.period;
    const len = f.length || 0.4;
    for (let v = 0; v < arr.length; v += 3) {
      const bx = base[v];
      const u = Math.max(0, bx / len); // 0 at mast, 1 at pennant tail
      const wave = Math.sin(activeTime * omega + f.phase - u * 3.1) * Math.tan((6 * Math.PI) / 180) * len * u;
      arr[v + 2] = base[v + 2] + wave;
      arr[v + 1] = base[v + 1] + wave * 0.22;
    }
    posAttr.needsUpdate = true;
  }

  // 5. Reflecting pool lotus pad bobbing (in-place using pre-stored matrix columns)
  if (ctx.lotusPadInst && ctx.lotusBaseMatrices.length > 0) {
    const count = ctx.lotusPadInst.count;
    for (let i = 0; i < count; i++) {
      _mat4.fromArray(ctx.lotusBaseMatrices, i * 16);
      _mat4.decompose(_pos, _quat, _scale);
      _pos.y += Math.sin(activeTime * 1.4 + i * 0.9) * 0.008;
      _mat4.compose(_pos, _quat, _scale);
      ctx.lotusPadInst.setMatrixAt(i, _mat4);
    }
    ctx.lotusPadInst.instanceMatrix.needsUpdate = true;
  }

  // 6. Flanking Udyana peacocks gently strolling
  for (let i = 0; i < ctx.peacocks.length; i++) {
    const p = ctx.peacocks[i];
    const t = activeTime * 0.38 + p.phase;
    const nx = p.cx + Math.cos(t) * 0.24;
    const nz = p.cz + Math.sin(t * 0.8) * 0.22;
    const dx = -Math.sin(t) * 0.24 * 0.38;
    const dz = Math.cos(t * 0.8) * 0.22 * 0.38 * 0.8;
    p.group.position.set(nx, p.group.position.y, nz);
    p.group.rotation.y = Math.atan2(dx, dz);
  }

  // 7. Circling doves soaring smoothly around gilded palace tower
  for (let i = 0; i < ctx.doves.length; i++) {
    const d = ctx.doves[i];
    const ang = activeTime * d.speed + d.phase;
    const x = d.cx + Math.cos(ang) * d.radius;
    const z = d.cz + Math.sin(ang) * (d.radius * 0.82);
    const y = d.cy + Math.sin(ang * 2.0 + i) * 0.32;
    d.group.position.set(x, y, z);
    d.group.rotation.y = -ang;
    d.group.rotation.z = Math.sin(activeTime * 8.0 + i * 1.7) * 0.16;
  }

  // 8. Nighttime Aarti wave sequence (every ~25s, sweeps plinth/stairs over 4s then eases to idle)
  if (ctx.aartiInst && ctx.aartiOrders.length > 0) {
    const interval = DWARKA_CONFIG.PALACE.aartiIntervalSec;
    const sweep = DWARKA_CONFIG.PALACE.aartiSweepSec;
    const maxOrder = 24;
    const cycleT = activeTime % interval;
    const inSweep = isNight && cycleT < sweep + 1.8;

    for (let i = 0; i < ctx.aartiOrders.length; i++) {
      const ord = ctx.aartiOrders[i];
      const norm = ord / maxOrder;
      const flicker = 0.85 + Math.sin(activeTime * (5.2 + (i % 5) * 0.7) + i) * 0.15;
      let boost = 0;
      if (inSweep) {
        const triggerT = norm * sweep;
        const delta = cycleT - triggerT;
        if (delta >= 0 && delta < 2.2) {
          boost = Math.sin(Math.min(1, delta / 2.2) * Math.PI);
        }
      }
      const mult = (isNight ? 0.72 + boost * 1.45 : 0.45) * flicker * ctx.emissiveFade;
      _color.setRGB(Math.min(1.6, 1.0 * mult), Math.min(1.4, 0.82 * mult), Math.min(1.0, 0.42 * mult));
      ctx.aartiInst.setColorAt(i, _color);
    }
    if (ctx.aartiInst.instanceColor) ctx.aartiInst.instanceColor.needsUpdate = true;
  }
}
