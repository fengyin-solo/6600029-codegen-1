import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type {
  Waypoint,
  NoFlyZone,
  TerrainPoint,
  FlightPlan,
  DroneConfig,
  ComparisonResult,
  PlanLabel,
  TerrainProfilePoint,
} from '../types';
import {
  aStarPathfind,
  rrtPathfind,
  smoothPath,
  calculateFlightStats,
  checkTerrainCollision,
  exportKML,
  mockNoFlyZones,
  mockTerrainData,
  haversine,
} from '../utils/pathfinding';

export const useDroneStore = defineStore('drone', () => {
  const waypoints = ref<Waypoint[]>([]);
  const noFlyZones = ref<NoFlyZone[]>([]);
  const terrainData = ref<TerrainPoint[]>([]);
  const currentPlan = ref<FlightPlan | null>(null);
  const selectedAlgorithm = ref<'astar' | 'rrt'>('astar');
  const isSimulating = ref(false);
  const simProgress = ref(0);
  const mapCenter = ref<[number, number]>([39.9, 116.4]);

  // ─── Comparison mode state ────────────────────────────────────────────────
  const comparisonMode = ref(false);
  const waypointsA = ref<Waypoint[]>([]);
  const waypointsB = ref<Waypoint[]>([]);
  const planA = ref<FlightPlan | null>(null);
  const planB = ref<FlightPlan | null>(null);
  const algorithmA = ref<'astar' | 'rrt'>('astar');
  const algorithmB = ref<'astar' | 'rrt'>('rrt');
  const comparisonResult = ref<ComparisonResult | null>(null);

  const droneConfig = ref<DroneConfig>({
    maxAltitude: 500,
    maxSpeed: 20,
    batteryCapacity: 5000,
    consumptionRate: 100,
    safeDistance: 30,
  });

  // ─── Actions ──────────────────────────────────────────────────────────────
  function addWaypoint(
    lat: number,
    lng: number,
    altitude = 100,
    speed = 10,
    action: Waypoint['action'] = 'none'
  ) {
    const id = `wp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    waypoints.value.push({ id, lat, lng, altitude, speed, action });
  }

  function removeWaypoint(id: string) {
    waypoints.value = waypoints.value.filter((w) => w.id !== id);
  }

  function updateWaypoint(id: string, updates: Partial<Waypoint>) {
    const wp = waypoints.value.find((w) => w.id === id);
    if (wp) Object.assign(wp, updates);
  }

  function planRoute(start: [number, number], goal: [number, number]) {
    const bounds = { minLat: 39.85, maxLat: 39.95, minLng: 116.35, maxLng: 116.45 };
    let raw: Waypoint[];
    if (selectedAlgorithm.value === 'astar') {
      raw = aStarPathfind(start, goal, 30, noFlyZones.value, bounds);
    } else {
      raw = rrtPathfind(start, goal, noFlyZones.value);
    }
    const smoothed = smoothPath(raw);
    waypoints.value = smoothed;
    updatePlan();
  }

  function clearRoute() {
    waypoints.value = [];
    currentPlan.value = null;
    simProgress.value = 0;
  }

  function updatePlan() {
    const stats = calculateFlightStats(waypoints.value, droneConfig.value);
    currentPlan.value = {
      id: `plan-${Date.now()}`,
      name: 'Flight Plan',
      waypoints: [...waypoints.value],
      totalDistance: stats.totalDistance,
      estimatedTime: stats.estimatedTime,
      batteryUsage: stats.batteryUsage,
    };
  }

  let simInterval: ReturnType<typeof setInterval> | null = null;

  function simulateFlight() {
    if (waypoints.value.length < 2 || isSimulating.value) return;
    isSimulating.value = true;
    simProgress.value = 0;
    simInterval = setInterval(() => {
      simProgress.value += 1;
      if (simProgress.value >= 100) {
        simProgress.value = 100;
        isSimulating.value = false;
        if (simInterval) clearInterval(simInterval);
      }
    }, 50);
  }

  function loadMockData() {
    noFlyZones.value = mockNoFlyZones;
    terrainData.value = mockTerrainData;
  }

  function exportPlan(): string {
    if (!currentPlan.value) return '';
    return exportKML(currentPlan.value);
  }

  // ─── Comparison Methods ───────────────────────────────────────────────────
  function toggleComparisonMode() {
    comparisonMode.value = !comparisonMode.value;
    if (!comparisonMode.value) {
      waypointsA.value = [];
      waypointsB.value = [];
      planA.value = null;
      planB.value = null;
      comparisonResult.value = null;
    }
  }

  function runAlgorithm(
    algo: 'astar' | 'rrt',
    start: [number, number],
    goal: [number, number]
  ): Waypoint[] {
    const bounds = { minLat: 39.85, maxLat: 39.95, minLng: 116.35, maxLng: 116.45 };
    let raw: Waypoint[];
    if (algo === 'astar') {
      raw = aStarPathfind(start, goal, 30, noFlyZones.value, bounds);
    } else {
      raw = rrtPathfind(start, goal, noFlyZones.value);
    }
    return smoothPath(raw);
  }

  function buildPlan(wps: Waypoint[], algo: 'astar' | 'rrt', label: string): FlightPlan {
    const stats = calculateFlightStats(wps, droneConfig.value);
    return {
      id: `plan-${label}-${Date.now()}`,
      name: `方案 ${label} (${algo === 'astar' ? 'A*' : 'RRT'})`,
      waypoints: [...wps],
      totalDistance: stats.totalDistance,
      estimatedTime: stats.estimatedTime,
      batteryUsage: stats.batteryUsage,
    };
  }

  function calcDetourScore(wps: Waypoint[]): number {
    if (wps.length < 2) return 0;
    const start = wps[0];
    const end = wps[wps.length - 1];
    const directDist = haversine(start.lat, start.lng, end.lat, end.lng);
    let actualDist = 0;
    for (let i = 1; i < wps.length; i++) {
      actualDist += haversine(wps[i - 1].lat, wps[i - 1].lng, wps[i].lat, wps[i].lng);
    }
    return directDist > 0 ? actualDist / directDist : 1;
  }

  function planBothRoutes(start: [number, number], goal: [number, number]) {
    waypointsA.value = runAlgorithm(algorithmA.value, start, goal);
    waypointsB.value = runAlgorithm(algorithmB.value, start, goal);
    planA.value = buildPlan(waypointsA.value, algorithmA.value, 'A');
    planB.value = buildPlan(waypointsB.value, algorithmB.value, 'B');

    const distDiff = planB.value.totalDistance - planA.value.totalDistance;
    const timeDiff = planB.value.estimatedTime - planA.value.estimatedTime;
    const battDiff = planB.value.batteryUsage - planA.value.batteryUsage;
    const scoreA = calcDetourScore(waypointsA.value);
    const scoreB = calcDetourScore(waypointsB.value);
    const wpDiff = waypointsB.value.length - waypointsA.value.length;

    let winner: 'A' | 'B' | 'tie' = 'tie';
    const aScore = (planA.value.totalDistance * 0.4) + (planA.value.estimatedTime * 0.3) + (planA.value.batteryUsage * 0.3);
    const bScore = (planB.value.totalDistance * 0.4) + (planB.value.estimatedTime * 0.3) + (planB.value.batteryUsage * 0.3);
    if (aScore < bScore) winner = 'A';
    else if (bScore < aScore) winner = 'B';

    comparisonResult.value = {
      planA: planA.value,
      planB: planB.value,
      distanceDiff: distDiff,
      timeDiff: timeDiff,
      batteryDiff: battDiff,
      detourScoreA: scoreA,
      detourScoreB: scoreB,
      waypointCountDiff: wpDiff,
      winner,
    };
  }

  function clearComparison() {
    waypointsA.value = [];
    waypointsB.value = [];
    planA.value = null;
    planB.value = null;
    comparisonResult.value = null;
  }

  function applyPlan(label: 'A' | 'B') {
    const srcWps = label === 'A' ? waypointsA.value : waypointsB.value;
    const srcPlan = label === 'A' ? planA.value : planB.value;
    const srcAlgo = label === 'A' ? algorithmA.value : algorithmB.value;

    if (!srcPlan) return;

    waypoints.value = [...srcWps];
    currentPlan.value = { ...srcPlan };
    selectedAlgorithm.value = srcAlgo;

    comparisonMode.value = false;
    waypointsA.value = [];
    waypointsB.value = [];
    planA.value = null;
    planB.value = null;
    comparisonResult.value = null;
  }

  function getLabels(): PlanLabel[] {
    return [
      { id: 'A', name: '方案 A', algorithm: algorithmA.value, color: '#3b82f6' },
      { id: 'B', name: '方案 B', algorithm: algorithmB.value, color: '#f97316' },
    ];
  }

  // ─── Computed ─────────────────────────────────────────────────────────────
  const totalDistance = computed(() => {
    if (!currentPlan.value) return 0;
    return currentPlan.value.totalDistance;
  });

  const estimatedTime = computed(() => {
    if (!currentPlan.value) return 0;
    return currentPlan.value.estimatedTime;
  });

  const batteryPercent = computed(() => {
    if (!currentPlan.value) return 0;
    return currentPlan.value.batteryUsage;
  });

  const terrainProfile = computed(() => {
    if (waypoints.value.length < 2) return [];
    return waypoints.value.map((wp) => {
      let nearestElev = 0;
      let minDist = Infinity;
      for (const tp of terrainData.value) {
        const d =
          (tp.lat - wp.lat) ** 2 + (tp.lng - wp.lng) ** 2;
        if (d < minDist) {
          minDist = d;
          nearestElev = tp.elevation;
        }
      }
      return {
        lat: wp.lat,
        lng: wp.lng,
        altitude: wp.altitude,
        terrainElevation: nearestElev,
      };
    });
  });

  // ─── Comparison computed ──────────────────────────────────────────────────
  const terrainProfileA = computed<TerrainProfilePoint[]>(() => {
    if (waypointsA.value.length < 2) return [];
    return waypointsA.value.map((wp) => {
      let nearestElev = 0;
      let minDist = Infinity;
      for (const tp of terrainData.value) {
        const d = (tp.lat - wp.lat) ** 2 + (tp.lng - wp.lng) ** 2;
        if (d < minDist) {
          minDist = d;
          nearestElev = tp.elevation;
        }
      }
      return { lat: wp.lat, lng: wp.lng, altitude: wp.altitude, terrainElevation: nearestElev };
    });
  });

  const terrainProfileB = computed<TerrainProfilePoint[]>(() => {
    if (waypointsB.value.length < 2) return [];
    return waypointsB.value.map((wp) => {
      let nearestElev = 0;
      let minDist = Infinity;
      for (const tp of terrainData.value) {
        const d = (tp.lat - wp.lat) ** 2 + (tp.lng - wp.lng) ** 2;
        if (d < minDist) {
          minDist = d;
          nearestElev = tp.elevation;
        }
      }
      return { lat: wp.lat, lng: wp.lng, altitude: wp.altitude, terrainElevation: nearestElev };
    });
  });

  return {
    waypoints,
    noFlyZones,
    terrainData,
    currentPlan,
    droneConfig,
    selectedAlgorithm,
    isSimulating,
    simProgress,
    mapCenter,
    totalDistance,
    estimatedTime,
    batteryPercent,
    terrainProfile,
    comparisonMode,
    waypointsA,
    waypointsB,
    planA,
    planB,
    algorithmA,
    algorithmB,
    comparisonResult,
    terrainProfileA,
    terrainProfileB,
    addWaypoint,
    removeWaypoint,
    updateWaypoint,
    planRoute,
    clearRoute,
    simulateFlight,
    loadMockData,
    exportPlan,
    updatePlan,
    toggleComparisonMode,
    planBothRoutes,
    clearComparison,
    applyPlan,
    getLabels,
  };
});
