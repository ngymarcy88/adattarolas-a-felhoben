<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { fileLifecycleClient, FileLifecycleError, type TrashFile } from '../api/file-lifecycle';

const props = defineProps<{ refreshVersion: number; disabled?: boolean }>();
const emit = defineEmits<{ restored: []; unauthorized: [] }>();
const items = ref<TrashFile[]>([]);
const cursor = ref<string | null>(null);
const loading = ref(false);
const ready = ref(false);
const error = ref('');
let active = true;
let refreshPending = false;
let request: AbortController | undefined;

async function perform(operation: (signal: AbortSignal) => Promise<void>) {
  if (!active || loading.value) return;
  const controller = new AbortController();
  request = controller;
  loading.value = true;
  error.value = '';
  try {
    await operation(controller.signal);
  } catch (failure) {
    if (controller.signal.aborted) return;
    if (failure instanceof FileLifecycleError && failure.status === 401) emit('unauthorized');
    else error.value = failure instanceof FileLifecycleError ? failure.message : 'A Kuka most nem érhető el.';
  } finally {
    loading.value = false;
    if (active && refreshPending) {
      refreshPending = false;
      void load();
    }
  }
}
function load(more = false) {
  return perform(async (signal) => {
    const page = await fileLifecycleClient.trash(more ? cursor.value : null, signal);
    if (signal.aborted) return;
    const combined = new Map((more ? items.value : []).map((file) => [file.id, file]));
    for (const file of page.items) combined.set(file.id, file);
    items.value = [...combined.values()];
    cursor.value = page.nextCursor;
    ready.value = true;
  });
}
function restore(id: string) {
  if (props.disabled) return;
  return perform(async (signal) => {
    await fileLifecycleClient.restore(id, signal);
    if (signal.aborted) return;
    items.value = items.value.filter((file) => file.id !== id);
    refreshPending = true;
    emit('restored');
  });
}
watch(
  () => props.refreshVersion,
  () => {
    if (loading.value) refreshPending = true;
    else void load();
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  active = false;
  request?.abort();
});
</script>

<template>
  <details class="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
    <summary class="cursor-pointer text-lg font-semibold">
      Kuka<span v-if="ready && !loading && !error"> ({{ items.length }}{{ cursor ? '+' : '' }})</span>
    </summary>
    <p class="mt-3 text-sm text-slate-600">A fájlok a törléstől számítva 30 napig visszaállíthatók.</p>
    <p v-if="error" role="alert" class="mt-2 text-red-700">{{ error }}</p>
    <p v-if="loading" role="status" class="mt-2 text-sm text-slate-600">A Kuka frissítése…</p>
    <p v-else-if="ready && !items.length && !error" class="mt-2">A Kuka üres.</p>
    <ul class="mt-3 divide-y divide-slate-200">
      <li v-for="file in items" :key="file.id" class="flex flex-wrap items-center justify-between gap-2 py-3">
        <div class="min-w-0">
          <p class="break-all font-medium">{{ file.originalName }}</p>
          <p class="text-sm text-slate-600">
            Visszaállítható eddig: {{ new Date(file.purgeAfter).toLocaleString('hu-HU') }}
          </p>
        </div>
        <button
          type="button"
          :disabled="disabled || loading"
          class="rounded-lg border border-slate-300 px-3 py-2 disabled:opacity-50"
          :aria-label="'Visszaállítás: ' + file.originalName"
          @click="restore(file.id)"
        >
          Visszaállítás
        </button>
      </li>
    </ul>
    <button v-if="cursor" type="button" :disabled="disabled || loading" class="mt-2 underline" @click="load(true)">
      További törölt fájlok
    </button>
    <button type="button" :disabled="disabled || loading" class="mt-2 ml-3 underline" @click="load()">
      Kuka frissítése
    </button>
  </details>
</template>
