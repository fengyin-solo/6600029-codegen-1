<script setup lang="ts">
import { onMounted } from 'vue';
import MapView from './components/MapView.vue';
import TerrainProfile from './components/TerrainProfile.vue';
import FlightStats from './components/FlightStats.vue';
import RouteComparison from './components/RouteComparison.vue';
import { useDroneStore } from './store/drone';

const store = useDroneStore();

onMounted(() => {
  store.loadMockData();
});

function handlePlanRoute() {
  if (store.waypoints.length < 2) return;
  const first = store.waypoints[0];
  const last = store.waypoints[store.waypoints.length - 1];
  store.planRoute([first.lat, first.lng], [last.lat, last.lng]);
}
</script>

<template>
  <div class="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
    <!-- Header -->
    <header class="bg-slate-900 border-b border-slate-800 px-6 py-3 flex items-center justify-between">
      <div class="flex items-center gap-4">
        <h1 class="text-lg font-bold text-sky-400">
          🛸 无人机 3D 航线规划与地形避障
        </h1>
        <div
          class="flex items-center gap-1 px-2 py-1 rounded cursor-pointer text-xs transition"
          :class="
            store.comparisonMode
              ? 'bg-purple-900/60 text-purple-300 border border-purple-600'
              : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700'
          "
          @click="store.toggleComparisonMode()"
        >
          <span>⚖️</span>
          <span>{{ store.comparisonMode ? '对比模式: 开' : '对比模式: 关' }}</span>
        </div>
      </div>
      <div class="text-xs text-slate-500 flex items-center gap-3">
        <span>航点: {{ store.waypoints.length }}</span>
        <span>禁区: {{ store.noFlyZones.length }}</span>
        <span
          v-if="store.comparisonMode"
          class="text-purple-400"
        >
          对比中: {{ store.comparisonResult ? '已生成' : '待生成' }}
        </span>
      </div>
    </header>

    <!-- Main content -->
    <div class="flex flex-1 overflow-hidden">
      <!-- Map area -->
      <div class="flex-1 flex flex-col" style="width: 70%">
        <div class="flex-1 relative">
          <MapView />
        </div>

        <!-- Bottom terrain profile -->
        <div class="p-2 bg-slate-900 border-t border-slate-800">
          <TerrainProfile />
        </div>
      </div>

      <!-- Right sidebar -->
      <div class="w-[30%] min-w-[280px] bg-slate-900 border-l border-slate-800 p-3 flex flex-col gap-3 overflow-y-auto">
        <!-- Comparison panel (shown only in comparison mode) -->
        <template v-if="store.comparisonMode">
          <RouteComparison />
        </template>

        <template v-else>
          <!-- Algorithm selector -->
          <div class="bg-slate-800 rounded-lg p-3">
            <h3 class="text-xs font-semibold text-slate-300 mb-2">规划算法</h3>
            <div class="flex gap-2">
              <label class="flex-1 cursor-pointer">
                <input
                  type="radio"
                  :value="'astar'"
                  v-model="store.selectedAlgorithm"
                  class="hidden peer"
                />
                <div class="text-center py-1.5 rounded text-xs font-medium peer-checked:bg-sky-700 peer-checked:text-white bg-slate-700 text-slate-400 transition">
                  A* 搜索
                </div>
              </label>
              <label class="flex-1 cursor-pointer">
                <input
                  type="radio"
                  :value="'rrt'"
                  v-model="store.selectedAlgorithm"
                  class="hidden peer"
                />
                <div class="text-center py-1.5 rounded text-xs font-medium peer-checked:bg-sky-700 peer-checked:text-white bg-slate-700 text-slate-400 transition">
                  RRT 随机树
                </div>
              </label>
            </div>
          </div>

          <!-- Actions -->
          <div class="bg-slate-800 rounded-lg p-3 space-y-2">
            <h3 class="text-xs font-semibold text-slate-300 mb-2">操作</h3>
            <button
              @click="handlePlanRoute"
              :disabled="store.waypoints.length < 2"
              class="w-full py-2 rounded text-xs font-medium bg-green-700 text-white hover:bg-green-600 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              🧭 规划航线
            </button>
            <button
              @click="store.simulateFlight()"
              :disabled="store.isSimulating || store.waypoints.length < 2"
              class="w-full py-2 rounded text-xs font-medium bg-amber-700 text-white hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              {{ store.isSimulating ? '飞行中...' : '▶ 模拟飞行' }}
            </button>

            <!-- Progress bar -->
            <div v-if="store.isSimulating || store.simProgress > 0" class="space-y-1">
              <div class="flex justify-between text-[10px] text-slate-400">
                <span>模拟进度</span>
                <span>{{ store.simProgress }}%</span>
              </div>
              <div class="w-full bg-slate-700 rounded-full h-2">
                <div
                  class="h-2 rounded-full transition-all bg-amber-500"
                  :style="{ width: store.simProgress + '%' }"
                />
              </div>
            </div>

            <button
              @click="store.clearRoute()"
              class="w-full py-2 rounded text-xs font-medium bg-red-800 text-white hover:bg-red-700 transition"
            >
              🗑 清除航线
            </button>
          </div>

          <!-- Flight stats -->
          <FlightStats />
        </template>

        <!-- Tip card -->
        <div
          class="rounded-lg p-3 text-[10px] border"
          :class="
            store.comparisonMode
              ? 'bg-purple-950/40 border-purple-800/50 text-purple-300'
              : 'bg-slate-800/50 border-slate-700 text-slate-400'
          "
        >
          <div class="font-semibold mb-1">
            {{ store.comparisonMode ? '💡 对比模式使用说明' : '💡 使用提示' }}
          </div>
          <template v-if="store.comparisonMode">
            <ul class="space-y-0.5 list-disc pl-3">
              <li>分别为方案 A/B 选择不同的规划算法</li>
              <li>在地图上设置起点/终点后点击「生成对比」</li>
              <li>地图上蓝色实线为方案 A，橙色虚线为方案 B</li>
              <li>点击「采用方案」将所选航线应用为当前航线</li>
            </ul>
          </template>
          <template v-else>
            <ul class="space-y-0.5 list-disc pl-3">
              <li>点击「○ 点击添加」后在地图上设置航点</li>
              <li>可切换 A* 或 RRT 算法进行航线规划</li>
              <li>开启顶部「对比模式」可同时比较两套方案</li>
            </ul>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>
