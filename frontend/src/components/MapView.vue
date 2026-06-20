<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch, nextTick } from 'vue';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useDroneStore } from '../store/drone';

const store = useDroneStore();
const mapContainer = ref<HTMLElement>();
let map: L.Map | null = null;
let waypointLayer: L.LayerGroup | null = null;
let routeLayer: L.Polyline | null = null;
let zoneLayer: L.LayerGroup | null = null;
let droneMarker: L.CircleMarker | null = null;

let routeLayerA: L.Polyline | null = null;
let routeLayerB: L.Polyline | null = null;
let waypointLayerA: L.LayerGroup | null = null;
let waypointLayerB: L.LayerGroup | null = null;
let legendControl: L.Control | null = null;

const addMode = ref(false);

function initMap() {
  if (!mapContainer.value || map) return;
  map = L.map(mapContainer.value).setView(store.mapCenter, 12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap',
    maxZoom: 18,
  }).addTo(map);

  waypointLayer = L.layerGroup().addTo(map);
  zoneLayer = L.layerGroup().addTo(map);
  waypointLayerA = L.layerGroup().addTo(map);
  waypointLayerB = L.layerGroup().addTo(map);

  map.on('click', (e: L.LeafletMouseEvent) => {
    if (addMode.value) {
      store.addWaypoint(e.latlng.lat, e.latlng.lng);
    }
  });
}

function drawNoFlyZones() {
  if (!zoneLayer) return;
  zoneLayer.clearLayers();
  for (const zone of store.noFlyZones) {
    const color =
      zone.type === 'airport' ? '#ef4444' :
      zone.type === 'military' ? '#f97316' : '#a855f7';
    L.circle([zone.center[0], zone.center[1]], {
      radius: zone.radius,
      color,
      fillColor: color,
      fillOpacity: 0.15,
      weight: 2,
    })
      .bindPopup(`<b>${zone.name}</b><br>Type: ${zone.type}<br>Radius: ${zone.radius}m`)
      .addTo(zoneLayer);
  }
}

function drawWaypoints() {
  if (!waypointLayer) return;
  waypointLayer.clearLayers();
  store.waypoints.forEach((wp, idx) => {
    const marker = L.circleMarker([wp.lat, wp.lng], {
      radius: 8,
      color: '#3b82f6',
      fillColor: '#60a5fa',
      fillOpacity: 0.9,
      weight: 2,
    });
    marker.bindTooltip(`WP${idx + 1}`, { permanent: true, direction: 'top', className: 'wp-tooltip' });
    marker.bindPopup(`
      <div style="min-width:160px">
        <b>Waypoint ${idx + 1}</b><br>
        Altitude: ${wp.altitude}m<br>
        Speed: ${wp.speed} m/s<br>
        Action: ${wp.action}<br>
        <button onclick="this.closest('.leaflet-popup').remove()" style="margin-top:4px;color:#ef4444">Remove</button>
      </div>
    `);
    marker.on('dragend', (e: any) => {
      const ll = e.target.getLatLng();
      store.updateWaypoint(wp.id, { lat: ll.lat, lng: ll.lng });
    });
    marker.addTo(waypointLayer!);
  });
}

function drawRoute() {
  if (routeLayer && map) {
    map.removeLayer(routeLayer);
    routeLayer = null;
  }
  if (store.waypoints.length < 2 || !map) return;

  const latlngs = store.waypoints.map((w) => [w.lat, w.lng] as [number, number]);

  let hasDanger = false;
  for (const wp of store.waypoints) {
    for (const zone of store.noFlyZones) {
      const d = Math.sqrt(
        (wp.lat - zone.center[0]) ** 2 + (wp.lng - zone.center[1]) ** 2
      ) * 111000;
      if (d < zone.radius * 1.5) hasDanger = true;
    }
  }

  routeLayer = L.polyline(latlngs, {
    color: hasDanger ? '#ef4444' : '#22c55e',
    weight: 3,
    opacity: 0.8,
    dashArray: hasDanger ? '8,4' : undefined,
  }).addTo(map);
}

function clearComparisonLayers() {
  if (routeLayerA && map) { map.removeLayer(routeLayerA); routeLayerA = null; }
  if (routeLayerB && map) { map.removeLayer(routeLayerB); routeLayerB = null; }
  if (waypointLayerA) waypointLayerA.clearLayers();
  if (waypointLayerB) waypointLayerB.clearLayers();
  if (legendControl && map) { map.removeControl(legendControl); legendControl = null; }
}

function drawComparisonRoutes() {
  clearComparisonLayers();
  if (!map) return;
  if (store.waypointsA.length < 2 && store.waypointsB.length < 2) return;

  if (store.waypointsA.length >= 2) {
    const latlngsA = store.waypointsA.map((w) => [w.lat, w.lng] as [number, number]);
    routeLayerA = L.polyline(latlngsA, {
      color: '#3b82f6',
      weight: 4,
      opacity: 0.85,
    }).addTo(map);

    store.waypointsA.forEach((wp, idx) => {
      const marker = L.circleMarker([wp.lat, wp.lng], {
        radius: 6,
        color: '#1d4ed8',
        fillColor: '#3b82f6',
        fillOpacity: 0.9,
        weight: 2,
      });
      marker.bindTooltip(`A${idx + 1}`, { permanent: true, direction: 'top', className: 'wp-tooltip-a' });
      if (waypointLayerA) marker.addTo(waypointLayerA);
    });
  }

  if (store.waypointsB.length >= 2) {
    const latlngsB = store.waypointsB.map((w) => [w.lat, w.lng] as [number, number]);
    routeLayerB = L.polyline(latlngsB, {
      color: '#f97316',
      weight: 4,
      opacity: 0.85,
      dashArray: '10,5',
    }).addTo(map);

    store.waypointsB.forEach((wp, idx) => {
      const marker = L.circleMarker([wp.lat, wp.lng], {
        radius: 6,
        color: '#c2410c',
        fillColor: '#f97316',
        fillOpacity: 0.9,
        weight: 2,
      });
      marker.bindTooltip(`B${idx + 1}`, { permanent: true, direction: 'bottom', className: 'wp-tooltip-b' });
      if (waypointLayerB) marker.addTo(waypointLayerB);
    });
  }

  addLegend();
}

function addLegend() {
  if (!map || legendControl) return;
  const Legend = L.Control.extend({
    onAdd: () => {
      const div = L.DomUtil.create('div', 'info legend');
      div.style.backgroundColor = 'rgba(15,23,42,0.95)';
      div.style.padding = '8px 12px';
      div.style.borderRadius = '6px';
      div.style.border = '1px solid #334155';
      div.style.fontSize = '11px';
      div.style.color = '#e2e8f0';
      div.innerHTML = `
        <div style="font-weight:bold;margin-bottom:4px">📊 航线对比图例</div>
        <div style="display:flex;align-items:center;gap:6px;margin:2px 0">
          <div style="width:20px;height:3px;background:#3b82f6"></div>
          <span>方案 A (${store.algorithmA === 'astar' ? 'A*' : 'RRT'})</span>
        </div>
        <div style="display:flex;align-items:center;gap:6px;margin:2px 0">
          <div style="width:20px;height:3px;background:#f97316;border-top:2px dashed #f97316"></div>
          <span>方案 B (${store.algorithmB === 'astar' ? 'A*' : 'RRT'})</span>
        </div>
      `;
      return div;
    },
  });
  legendControl = new Legend({ position: 'bottomleft' });
  legendControl.addTo(map);
}

function redrawAll() {
  if (store.comparisonMode) {
    if (routeLayer && map) { map.removeLayer(routeLayer); routeLayer = null; }
    if (waypointLayer) waypointLayer.clearLayers();
    drawComparisonRoutes();
  } else {
    clearComparisonLayers();
    drawWaypoints();
    drawRoute();
  }
}

function drawSimDrone() {
  if (!map || store.waypoints.length < 2) return;
  const progress = store.simProgress / 100;
  const totalWp = store.waypoints.length;
  const segIdx = Math.min(Math.floor(progress * (totalWp - 1)), totalWp - 2);
  const segProgress = (progress * (totalWp - 1)) - segIdx;
  const wp1 = store.waypoints[segIdx];
  const wp2 = store.waypoints[segIdx + 1];
  const lat = wp1.lat + (wp2.lat - wp1.lat) * segProgress;
  const lng = wp1.lng + (wp2.lng - wp1.lng) * segProgress;

  if (droneMarker) {
    droneMarker.setLatLng([lat, lng]);
  } else {
    droneMarker = L.circleMarker([lat, lng], {
      radius: 10,
      color: '#fbbf24',
      fillColor: '#f59e0b',
      fillOpacity: 1,
      weight: 3,
    }).addTo(map);
  }
}

watch([() => store.waypoints.length, () => store.comparisonMode], () => {
  redrawAll();
});

watch([() => store.waypointsA.length, () => store.waypointsB.length], () => {
  if (store.comparisonMode) {
    drawComparisonRoutes();
  }
});

watch([() => store.algorithmA, () => store.algorithmB], () => {
  if (store.comparisonMode && (store.waypointsA.length > 0 || store.waypointsB.length > 0)) {
    drawComparisonRoutes();
  }
});

watch(() => store.noFlyZones.length, drawNoFlyZones);
watch(() => store.simProgress, drawSimDrone);

onMounted(() => {
  nextTick(initMap);
});

onUnmounted(() => {
  if (map) {
    map.remove();
    map = null;
  }
});

function toggleAddMode() {
  addMode.value = !addMode.value;
}

function handlePlanRoute() {
  if (store.waypoints.length < 2) return;
  const first = store.waypoints[0];
  const last = store.waypoints[store.waypoints.length - 1];
  store.planRoute([first.lat, first.lng], [last.lat, last.lng]);
}

function handleCompareRoutes() {
  if (store.waypoints.length < 2) return;
  const first = store.waypoints[0];
  const last = store.waypoints[store.waypoints.length - 1];
  store.planBothRoutes([first.lat, first.lng], [last.lat, last.lng]);
}
</script>

<template>
  <div class="relative w-full h-full">
    <div ref="mapContainer" class="w-full h-full rounded-lg" />
    <div class="absolute top-2 right-2 z-[1000] flex flex-col gap-1">
      <button
        @click="toggleAddMode"
        :class="addMode ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-300'"
        class="px-3 py-1 rounded text-xs font-medium shadow hover:opacity-90 transition"
      >
        {{ addMode ? '✦ 添加模式' : '○ 点击添加' }}
      </button>
      <button
        v-if="!store.comparisonMode"
        @click="handlePlanRoute"
        :disabled="store.waypoints.length < 2"
        class="px-3 py-1 rounded text-xs font-medium bg-green-700 text-white shadow hover:opacity-90 disabled:opacity-40 transition"
      >
        规划航线
      </button>
      <button
        v-if="store.comparisonMode"
        @click="handleCompareRoutes"
        :disabled="store.waypoints.length < 2"
        class="px-3 py-1 rounded text-xs font-medium bg-purple-700 text-white shadow hover:opacity-90 disabled:opacity-40 transition"
      >
        📊 生成对比
      </button>
      <button
        v-if="store.comparisonMode"
        @click="store.clearComparison()"
        class="px-3 py-1 rounded text-xs font-medium bg-yellow-700 text-white shadow hover:opacity-90 transition"
      >
        清除对比
      </button>
      <button
        @click="store.clearRoute()"
        class="px-3 py-1 rounded text-xs font-medium bg-red-700 text-white shadow hover:opacity-90 transition"
      >
        清除
      </button>
    </div>
  </div>
</template>

<style scoped>
:deep(.wp-tooltip) {
  background: rgba(30, 41, 59, 0.9);
  color: #e2e8f0;
  border: 1px solid #475569;
  font-size: 10px;
  padding: 1px 4px;
  border-radius: 4px;
}
:deep(.wp-tooltip-a) {
  background: rgba(30, 58, 138, 0.95);
  color: #bfdbfe;
  border: 1px solid #3b82f6;
  font-size: 10px;
  padding: 1px 4px;
  border-radius: 4px;
  font-weight: 600;
}
:deep(.wp-tooltip-b) {
  background: rgba(154, 52, 18, 0.95);
  color: #fed7aa;
  border: 1px solid #f97316;
  font-size: 10px;
  padding: 1px 4px;
  border-radius: 4px;
  font-weight: 600;
}
</style>
