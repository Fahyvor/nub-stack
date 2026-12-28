<script setup lang="ts">
import { ref, onMounted } from 'vue';

interface ApiHealth {
  status: string;
  message: string;
  server: string;
  timestamp: string;
}

const health = ref<ApiHealth | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);

onMounted(() => {
  fetch('/api/health')
    .then(res => {
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return res.json();
    })
    .then((data: ApiHealth) => {
      health.value = data;
      loading.value = false;
    })
    .catch((err: unknown) => {
      error.value = err instanceof Error ? err.message : String(err);
      loading.value = false;
    });
});
</script>

<template>
  <div class="min-h-screen flex flex-col items-center justify-center p-6 text-center">
    <div class="max-w-[640px] w-full bg-[#131b2e] border border-slate-800 rounded-2xl p-8 sm:p-10 shadow-2xl">
      <div class="inline-block px-3 py-1 rounded-full bg-blue-500/10 text-blue-400 text-xs font-semibold uppercase tracking-wider mb-4">
        nub-stack fullstack
      </div>

      <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight mb-3 bg-gradient-to-r from-blue-400 via-indigo-300 to-purple-500 bg-clip-text text-transparent">
        {{PROJECT_NAME}}
      </h1>

      <p class="text-slate-400 text-sm sm:text-base mb-8 leading-relaxed">
        Dual-mode architecture: Frontend dev server proxies <code class="text-blue-300 font-mono">/api</code> in dev, while the backend serves the compiled client bundle in production. Styled with Tailwind CSS v4.
      </p>

      <div class="bg-[#0a0f1d] border border-slate-800 rounded-xl p-5 text-left mb-6">
        <div class="flex justify-between items-center mb-3">
          <span class="text-xs text-slate-500 font-semibold uppercase tracking-wide">
            API Status (/api/health)
          </span>
          <span
            class="inline-block w-2.5 h-2.5 rounded-full"
            :class="loading ? 'bg-amber-500 animate-pulse' : error ? 'bg-rose-500' : 'bg-emerald-500'"
          />
        </div>

        <p v-if="loading" class="text-slate-300 text-sm">Checking backend connection...</p>
        <p v-else-if="error" class="text-rose-400 text-sm">Error: {{ error }} (Ensure backend is running)</p>
        <pre
          v-else-if="health"
          class="text-sky-400 text-xs sm:text-sm overflow-x-auto font-mono bg-black/30 p-3 rounded-lg border border-slate-800/60"
        >{{ JSON.stringify(health, null, 2) }}</pre>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
        <div class="p-4 bg-slate-900/90 border border-slate-800 rounded-xl hover:border-slate-700 transition-colors">
          <h3 class="text-sm font-semibold text-slate-200 mb-1">
            Dev Mode
          </h3>
          <p class="text-xs text-slate-400">
            Vite (5173) ⇄ Backend (3000)
          </p>
        </div>
        <div class="p-4 bg-slate-900/90 border border-slate-800 rounded-xl hover:border-slate-700 transition-colors">
          <h3 class="text-sm font-semibold text-slate-200 mb-1">
            Prod Mode
          </h3>
          <p class="text-xs text-slate-400">
            Backend serves static & /api
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
