<script setup lang="ts">
import { ref, onMounted, watch, nextTick } from 'vue';
import { useDroneStore } from '../store/drone';
import type { TerrainProfilePoint } from '../types';

const store = useDroneStore();
const canvas = ref<HTMLCanvasElement>();

function calcDistances(profile: TerrainProfilePoint[]): number[] {
  const distances: number[] = [0];
  for (let i = 1; i < profile.length; i++) {
    const dx = (profile[i].lng - profile[i - 1].lng) * 111000;
    const dy = (profile[i].lat - profile[i - 1].lat) * 111000;
    distances.push(distances[i - 1] + Math.sqrt(dx * dx + dy * dy));
  }
  return distances;
}

function drawProfile(
  ctx: CanvasRenderingContext2D,
  profile: TerrainProfilePoint[],
  distances: number[],
  maxDist: number,
  minAlt: number,
  altRange: number,
  padding: { top: number; right: number; bottom: number; left: number },
  plotW: number,
  plotH: number,
  color: string,
  darkColor: string,
  dashed = false
) {
  const toX = (d: number) => padding.left + (d / maxDist) * plotW;
  const toY = (a: number) => padding.top + plotH - ((a - minAlt) / altRange) * plotH;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(toX(distances[0]), toY(profile[0].altitude));
  for (let i = 1; i < profile.length; i++) {
    ctx.lineTo(toX(distances[i]), toY(profile[i].altitude));
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  if (dashed) ctx.setLineDash([8, 4]);
  ctx.stroke();
  ctx.restore();

  for (let i = 0; i < profile.length; i += Math.max(1, Math.floor(profile.length / 15))) {
    ctx.beginPath();
    ctx.arc(toX(distances[i]), toY(profile[i].altitude), 3.5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = darkColor;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawTerrain(
  ctx: CanvasRenderingContext2D,
  profile: TerrainProfilePoint[],
  distances: number[],
  maxDist: number,
  minAlt: number,
  altRange: number,
  padding: { top: number; right: number; bottom: number; left: number },
  plotW: number,
  plotH: number
) {
  const toX = (d: number) => padding.left + (d / maxDist) * plotW;
  const toY = (a: number) => padding.top + plotH - ((a - minAlt) / altRange) * plotH;

  ctx.beginPath();
  ctx.moveTo(toX(distances[0]), toY(profile[0].terrainElevation));
  for (let i = 1; i < profile.length; i++) {
    ctx.lineTo(toX(distances[i]), toY(profile[i].terrainElevation));
  }
  ctx.lineTo(toX(distances[distances.length - 1]), padding.top + plotH);
  ctx.lineTo(toX(0), padding.top + plotH);
  ctx.closePath();
  ctx.fillStyle = 'rgba(139,92,46,0.6)';
  ctx.fill();
  ctx.strokeStyle = '#92613a';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawAxes(
  ctx: CanvasRenderingContext2D,
  maxDist: number,
  minAlt: number,
  altRange: number,
  padding: { top: number; right: number; bottom: number; left: number },
  plotW: number,
  plotH: number
) {
  const toX = (d: number) => padding.left + (d / maxDist) * plotW;
  const toY = (a: number) => padding.top + plotH - ((a - minAlt) / altRange) * plotH;

  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padding.left, padding.top);
  ctx.lineTo(padding.left, padding.top + plotH);
  ctx.lineTo(padding.left + plotW, padding.top + plotH);
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'center';
  const xTicks = 5;
  for (let i = 0; i <= xTicks; i++) {
    const d = (maxDist / xTicks) * i;
    const x = toX(d);
    ctx.fillText(`${(d / 1000).toFixed(1)} km`, x, padding.top + plotH + 16);
    ctx.beginPath();
    ctx.moveTo(x, padding.top + plotH);
    ctx.lineTo(x, padding.top + plotH + 4);
    ctx.strokeStyle = '#475569';
    ctx.stroke();
  }

  ctx.textAlign = 'right';
  const yTicks = 4;
  for (let i = 0; i <= yTicks; i++) {
    const a = minAlt + (altRange / yTicks) * i;
    const y = toY(a);
    ctx.fillText(`${Math.round(a)}m`, padding.left - 6, y + 4);
    ctx.beginPath();
    ctx.moveTo(padding.left - 3, y);
    ctx.lineTo(padding.left, y);
    ctx.strokeStyle = '#475569';
    ctx.stroke();
  }
}

function draw() {
  const ctx = canvas.value?.getContext('2d');
  if (!ctx) return;

  const W = 800;
  const H = 200;
  const padding = { top: 20, right: 20, bottom: 30, left: 50 };
  const plotW = W - padding.left - padding.right;
  const plotH = H - padding.top - padding.bottom;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, W, H);

  const profileA = store.terrainProfileA;
  const profileB = store.terrainProfileB;
  const profile = store.terrainProfile;

  const isCompare = store.comparisonMode && (profileA.length >= 2 || profileB.length >= 2);

  if (!isCompare) {
    if (profile.length < 2) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('暂无航线数据 — 规划航线后显示地形剖面', W / 2, H / 2);
      return;
    }

    const distances = calcDistances(profile);
    const maxDist = distances[distances.length - 1] || 1;

    let minAlt = Infinity;
    let maxAlt = -Infinity;
    for (const p of profile) {
      minAlt = Math.min(minAlt, p.terrainElevation);
      maxAlt = Math.max(maxAlt, p.altitude);
    }
    minAlt = Math.max(0, minAlt - 20);
    maxAlt = maxAlt + 20;
    const altRange = maxAlt - minAlt || 1;

    drawTerrain(ctx, profile, distances, maxDist, minAlt, altRange, padding, plotW, plotH);
    drawProfile(ctx, profile, distances, maxDist, minAlt, altRange, padding, plotW, plotH, '#3b82f6', '#1d4ed8');
    drawAxes(ctx, maxDist, minAlt, altRange, padding, plotW, plotH);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(padding.left + 10, padding.top + 4, 12, 3);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('飞行高度', padding.left + 26, padding.top + 10);
    ctx.fillStyle = 'rgba(139,92,46,0.8)';
    ctx.fillRect(padding.left + 90, padding.top + 2, 12, 8);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('地形', padding.left + 106, padding.top + 10);
  } else {
    const hasA = profileA.length >= 2;
    const hasB = profileB.length >= 2;
    const refProfile = hasA ? profileA : profileB;
    const distancesRef = calcDistances(refProfile);
    const maxDist = distancesRef[distancesRef.length - 1] || 1;

    let minAlt = Infinity;
    let maxAlt = -Infinity;
    const allProfiles: TerrainProfilePoint[][] = [];
    if (hasA) allProfiles.push(profileA);
    if (hasB) allProfiles.push(profileB);
    for (const prof of allProfiles) {
      for (const p of prof) {
        minAlt = Math.min(minAlt, p.terrainElevation);
        maxAlt = Math.max(maxAlt, p.altitude);
      }
    }
    minAlt = Math.max(0, minAlt - 20);
    maxAlt = maxAlt + 20;
    const altRange = maxAlt - minAlt || 1;

    drawTerrain(ctx, refProfile, distancesRef, maxDist, minAlt, altRange, padding, plotW, plotH);

    if (hasA) {
      const distA = calcDistances(profileA);
      const maxA = distA[distA.length - 1] || 1;
      drawProfile(ctx, profileA, distA, maxA, minAlt, altRange, padding, plotW, plotH, '#3b82f6', '#1d4ed8', false);
    }
    if (hasB) {
      const distB = calcDistances(profileB);
      const maxB = distB[distB.length - 1] || 1;
      drawProfile(ctx, profileB, distB, maxB, minAlt, altRange, padding, plotW, plotH, '#f97316', '#c2410c', true);
    }

    drawAxes(ctx, maxDist, minAlt, altRange, padding, plotW, plotH);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(padding.left + 10, padding.top + 4, 12, 3);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`方案A(${store.algorithmA === 'astar' ? 'A*' : 'RRT'})`, padding.left + 26, padding.top + 10);

    ctx.fillStyle = '#f97316';
    ctx.fillRect(padding.left + 110, padding.top + 2, 12, 2);
    ctx.fillRect(padding.left + 110, padding.top + 6, 12, 2);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`方案B(${store.algorithmB === 'astar' ? 'A*' : 'RRT'})`, padding.left + 126, padding.top + 10);

    ctx.fillStyle = 'rgba(139,92,46,0.8)';
    ctx.fillRect(padding.left + 220, padding.top + 2, 12, 8);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('地形', padding.left + 236, padding.top + 10);
  }
}

onMounted(() => nextTick(draw));
watch(
  [() => store.terrainProfile, () => store.terrainProfileA, () => store.terrainProfileB, () => store.comparisonMode, () => store.algorithmA, () => store.algorithmB],
  () => nextTick(draw),
  { deep: true }
);
</script>

<template>
  <canvas
    ref="canvas"
    width="800"
    height="200"
    class="w-full rounded-lg border border-slate-700"
  />
</template>
