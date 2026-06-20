<script setup lang="ts">
import { computed } from 'vue';
import { useDroneStore } from '../store/drone';

const store = useDroneStore();

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function batteryColor(pct: number): string {
  if (pct < 50) return '#22c55e';
  if (pct < 80) return '#eab308';
  return '#ef4444';
}

function diffColor(diff: number, lowerIsBetter = true): string {
  if (Math.abs(diff) < 0.001) return '#94a3b8';
  if (lowerIsBetter) return diff < 0 ? '#22c55e' : '#ef4444';
  return diff > 0 ? '#22c55e' : '#ef4444';
}

function formatDiff(diff: number, unit = '', decimals = 2): string {
  const sign = diff > 0 ? '+' : '';
  return `${sign}${diff.toFixed(decimals)}${unit}`;
}

function formatTimeDiff(diff: number): string {
  const sign = diff > 0 ? '+' : '';
  const abs = Math.abs(diff);
  const m = Math.floor(abs / 60);
  const s = Math.floor(abs % 60);
  return `${sign}${m}:${s.toString().padStart(2, '0')}`;
}

function detourGrade(score: number): { text: string; color: string } {
  if (score <= 1.1) return { text: '极佳', color: '#22c55e' };
  if (score <= 1.3) return { text: '良好', color: '#84cc16' };
  if (score <= 1.6) return { text: '一般', color: '#eab308' };
  if (score <= 2.0) return { text: '较差', color: '#f97316' };
  return { text: '绕行多', color: '#ef4444' };
}

const algoName = (a: string) => (a === 'astar' ? 'A* 搜索' : 'RRT 随机树');

const hasResult = computed(() => !!store.comparisonResult);
</script>

<template>
  <div class="bg-slate-800 rounded-lg p-4 space-y-4">
    <div class="flex items-center justify-between border-b border-slate-700 pb-2">
      <h3 class="text-sm font-bold text-slate-200 flex items-center gap-2">
        <span class="text-purple-400">⚖️</span> 航线方案对比
      </h3>
      <span
        v-if="hasResult"
        class="text-[10px] px-2 py-0.5 rounded-full"
        :class="{
          'bg-blue-900 text-blue-300': store.comparisonResult?.winner === 'A',
          'bg-orange-900 text-orange-300': store.comparisonResult?.winner === 'B',
          'bg-slate-700 text-slate-300': store.comparisonResult?.winner === 'tie',
        }"
      >
        综合推荐:
        {{
          store.comparisonResult?.winner === 'A'
            ? '方案 A'
            : store.comparisonResult?.winner === 'B'
              ? '方案 B'
              : '势均力敌'
        }}
      </span>
    </div>

    <!-- Algorithm selectors -->
    <div class="grid grid-cols-2 gap-3">
      <div class="bg-slate-900 rounded-lg p-3 border-2 border-blue-700/40">
        <div class="flex items-center justify-between mb-2">
          <span class="text-xs font-bold text-blue-400">方案 A</span>
          <span
            v-if="hasResult && store.comparisonResult?.winner === 'A'"
            class="text-[10px] bg-blue-900 text-blue-300 px-1.5 py-0.5 rounded"
          >
            🏆 优胜
          </span>
        </div>
        <div class="flex gap-1">
          <label class="flex-1 cursor-pointer">
            <input
              type="radio"
              :value="'astar'"
              v-model="store.algorithmA"
              class="hidden peer"
            />
            <div
              class="text-center py-1 rounded text-[10px] font-medium transition"
              :class="
                store.algorithmA === 'astar'
                  ? 'bg-blue-700 text-white'
                  : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
              "
            >
              A*
            </div>
          </label>
          <label class="flex-1 cursor-pointer">
            <input
              type="radio"
              :value="'rrt'"
              v-model="store.algorithmA"
              class="hidden peer"
            />
            <div
              class="text-center py-1 rounded text-[10px] font-medium transition"
              :class="
                store.algorithmA === 'rrt'
                  ? 'bg-blue-700 text-white'
                  : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
              "
            >
              RRT
            </div>
          </label>
        </div>
      </div>

      <div class="bg-slate-900 rounded-lg p-3 border-2 border-orange-700/40">
        <div class="flex items-center justify-between mb-2">
          <span class="text-xs font-bold text-orange-400">方案 B</span>
          <span
            v-if="hasResult && store.comparisonResult?.winner === 'B'"
            class="text-[10px] bg-orange-900 text-orange-300 px-1.5 py-0.5 rounded"
          >
            🏆 优胜
          </span>
        </div>
        <div class="flex gap-1">
          <label class="flex-1 cursor-pointer">
            <input
              type="radio"
              :value="'astar'"
              v-model="store.algorithmB"
              class="hidden peer"
            />
            <div
              class="text-center py-1 rounded text-[10px] font-medium transition"
              :class="
                store.algorithmB === 'astar'
                  ? 'bg-orange-700 text-white'
                  : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
              "
            >
              A*
            </div>
          </label>
          <label class="flex-1 cursor-pointer">
            <input
              type="radio"
              :value="'rrt'"
              v-model="store.algorithmB"
              class="hidden peer"
            />
            <div
              class="text-center py-1 rounded text-[10px] font-medium transition"
              :class="
                store.algorithmB === 'rrt'
                  ? 'bg-orange-700 text-white'
                  : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
              "
            >
              RRT
            </div>
          </label>
        </div>
      </div>
    </div>

    <!-- Empty state -->
    <div
      v-if="!hasResult"
      class="bg-slate-900 rounded-lg p-6 text-center"
    >
      <div class="text-3xl mb-2">🗺️</div>
      <div class="text-xs text-slate-400 mb-1">暂无对比数据</div>
      <div class="text-[10px] text-slate-500">
        请先在地图上设置起点和终点，然后点击「生成对比」
      </div>
    </div>

    <!-- Comparison stats -->
    <div v-else class="space-y-3">
      <!-- Distance -->
      <div class="bg-slate-900 rounded-lg p-3">
        <div class="text-[10px] text-slate-400 mb-2 flex items-center justify-between">
          <span>📏 总距离</span>
          <span
            class="font-mono"
            :style="{ color: diffColor(store.comparisonResult!.distanceDiff) }"
          >
            B-A: {{ formatDiff(store.comparisonResult!.distanceDiff / 1000, ' km') }}
          </span>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <div class="text-lg font-bold text-blue-400">
              {{ (store.comparisonResult!.planA.totalDistance / 1000).toFixed(2) }}
              <span class="text-xs text-slate-500">km</span>
            </div>
            <div class="w-full bg-slate-700 rounded-full h-1.5 mt-1">
              <div
                class="h-1.5 rounded-full bg-blue-500"
                :style="{
                  width:
                    Math.min(
                      100,
                      (store.comparisonResult!.planA.totalDistance /
                        Math.max(
                          store.comparisonResult!.planA.totalDistance,
                          store.comparisonResult!.planB.totalDistance
                        )) *
                        100
                    ) + '%',
                }"
              />
            </div>
          </div>
          <div>
            <div class="text-lg font-bold text-orange-400">
              {{ (store.comparisonResult!.planB.totalDistance / 1000).toFixed(2) }}
              <span class="text-xs text-slate-500">km</span>
            </div>
            <div class="w-full bg-slate-700 rounded-full h-1.5 mt-1">
              <div
                class="h-1.5 rounded-full bg-orange-500"
                :style="{
                  width:
                    Math.min(
                      100,
                      (store.comparisonResult!.planB.totalDistance /
                        Math.max(
                          store.comparisonResult!.planA.totalDistance,
                          store.comparisonResult!.planB.totalDistance
                        )) *
                        100
                    ) + '%',
                }"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Time -->
      <div class="bg-slate-900 rounded-lg p-3">
        <div class="text-[10px] text-slate-400 mb-2 flex items-center justify-between">
          <span>⏱️ 预计耗时</span>
          <span
            class="font-mono"
            :style="{ color: diffColor(store.comparisonResult!.timeDiff) }"
          >
            B-A: {{ formatTimeDiff(store.comparisonResult!.timeDiff) }}
          </span>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <div class="text-lg font-bold text-blue-400">
              {{ formatTime(store.comparisonResult!.planA.estimatedTime) }}
            </div>
            <div class="w-full bg-slate-700 rounded-full h-1.5 mt-1">
              <div
                class="h-1.5 rounded-full bg-blue-500"
                :style="{
                  width:
                    Math.min(
                      100,
                      (store.comparisonResult!.planA.estimatedTime /
                        Math.max(
                          store.comparisonResult!.planA.estimatedTime,
                          store.comparisonResult!.planB.estimatedTime
                        )) *
                        100
                    ) + '%',
                }"
              />
            </div>
          </div>
          <div>
            <div class="text-lg font-bold text-orange-400">
              {{ formatTime(store.comparisonResult!.planB.estimatedTime) }}
            </div>
            <div class="w-full bg-slate-700 rounded-full h-1.5 mt-1">
              <div
                class="h-1.5 rounded-full bg-orange-500"
                :style="{
                  width:
                    Math.min(
                      100,
                      (store.comparisonResult!.planB.estimatedTime /
                        Math.max(
                          store.comparisonResult!.planA.estimatedTime,
                          store.comparisonResult!.planB.estimatedTime
                        )) *
                        100
                    ) + '%',
                }"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Battery -->
      <div class="bg-slate-900 rounded-lg p-3">
        <div class="text-[10px] text-slate-400 mb-2 flex items-center justify-between">
          <span>🔋 电量消耗</span>
          <span
            class="font-mono"
            :style="{ color: diffColor(store.comparisonResult!.batteryDiff) }"
          >
            B-A: {{ formatDiff(store.comparisonResult!.batteryDiff, '%', 1) }}
          </span>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <div
              class="text-lg font-bold"
              :style="{ color: batteryColor(store.comparisonResult!.planA.batteryUsage) }"
            >
              {{ store.comparisonResult!.planA.batteryUsage.toFixed(1) }}%
            </div>
            <div class="w-full bg-slate-700 rounded-full h-1.5 mt-1">
              <div
                class="h-1.5 rounded-full transition-all"
                :style="{
                  width: store.comparisonResult!.planA.batteryUsage + '%',
                  backgroundColor: batteryColor(
                    store.comparisonResult!.planA.batteryUsage
                  ),
                }"
              />
            </div>
          </div>
          <div>
            <div
              class="text-lg font-bold"
              :style="{ color: batteryColor(store.comparisonResult!.planB.batteryUsage) }"
            >
              {{ store.comparisonResult!.planB.batteryUsage.toFixed(1) }}%
            </div>
            <div class="w-full bg-slate-700 rounded-full h-1.5 mt-1">
              <div
                class="h-1.5 rounded-full transition-all"
                :style="{
                  width: store.comparisonResult!.planB.batteryUsage + '%',
                  backgroundColor: batteryColor(
                    store.comparisonResult!.planB.batteryUsage
                  ),
                }"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Detour score -->
      <div class="bg-slate-900 rounded-lg p-3">
        <div class="text-[10px] text-slate-400 mb-2">🔄 绕飞效果 (绕行比 = 实际距离/直线距离)</div>
        <div class="grid grid-cols-2 gap-3">
          <div class="bg-slate-800 rounded p-2">
            <div class="flex items-baseline justify-between">
              <span class="text-lg font-bold text-blue-400">
                {{ store.comparisonResult!.detourScoreA.toFixed(2) }}x
              </span>
              <span
                class="text-[10px] px-1.5 py-0.5 rounded"
                :style="{
                  backgroundColor: detourGrade(store.comparisonResult!.detourScoreA).color + '20',
                  color: detourGrade(store.comparisonResult!.detourScoreA).color,
                }"
              >
                {{ detourGrade(store.comparisonResult!.detourScoreA).text }}
              </span>
            </div>
            <div class="text-[10px] text-slate-500 mt-1">
              航点: {{ store.comparisonResult!.planA.waypoints.length }}
            </div>
          </div>
          <div class="bg-slate-800 rounded p-2">
            <div class="flex items-baseline justify-between">
              <span class="text-lg font-bold text-orange-400">
                {{ store.comparisonResult!.detourScoreB.toFixed(2) }}x
              </span>
              <span
                class="text-[10px] px-1.5 py-0.5 rounded"
                :style="{
                  backgroundColor: detourGrade(store.comparisonResult!.detourScoreB).color + '20',
                  color: detourGrade(store.comparisonResult!.detourScoreB).color,
                }"
              >
                {{ detourGrade(store.comparisonResult!.detourScoreB).text }}
              </span>
            </div>
            <div class="text-[10px] text-slate-500 mt-1">
              航点: {{ store.comparisonResult!.planB.waypoints.length }}
              <span
                class="ml-1"
                :style="{
                  color: diffColor(store.comparisonResult!.waypointCountDiff),
                }"
              >
                ({{ formatDiff(store.comparisonResult!.waypointCountDiff, '', 0) }})
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Action buttons -->
      <div class="grid grid-cols-2 gap-2 pt-1">
        <button
          @click="store.applyPlan('A')"
          class="py-2 rounded text-xs font-medium bg-blue-700 text-white hover:bg-blue-600 transition flex items-center justify-center gap-1"
        >
          ✅ 采用方案 A
        </button>
        <button
          @click="store.applyPlan('B')"
          class="py-2 rounded text-xs font-medium bg-orange-700 text-white hover:bg-orange-600 transition flex items-center justify-center gap-1"
        >
          ✅ 采用方案 B
        </button>
      </div>
    </div>
  </div>
</template>
