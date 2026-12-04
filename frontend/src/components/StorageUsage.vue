<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import { fileLifecycleClient, FileLifecycleError, type StorageUsage } from '../api/file-lifecycle';

const props = defineProps<{ refreshVersion: number; busy: boolean }>();
const emit = defineEmits<{ unauthorized: [] }>();
const usage = ref<StorageUsage>();
const error = ref('');
let request: AbortController | undefined;
let timer: ReturnType<typeof setTimeout>;
let active = true;
let visible = false;
let refreshPending = false;

const fields = computed(() => usage.value && [
  { label: 'Használt', bytes: usage.value.usedStorageBytes },
  { label: 'Foglalt', bytes: usage.value.reservedStorageBytes },
  { label: 'Teljes kvóta', bytes: usage.value.storageLimitBytes },
]);
const formatter = new Intl.NumberFormat('hu-HU', { maximumFractionDigits: 2 });
function display(bytes: number) {
  if (bytes >= 1024 ** 3) return formatter.format(bytes / 1024 ** 3) + ' GiB';
  if (bytes >= 1024 ** 2) return formatter.format(bytes / 1024 ** 2) + ' MiB';
  if (bytes >= 1024) return formatter.format(bytes / 1024) + ' KiB';
  return formatter.format(bytes) + ' B';
}
async function load() {
  clearTimeout(timer);
  if (!active || !visible) return;
  if (request) { refreshPending = true; return; }
  const controller = new AbortController();
  request = controller;
  try {
    const current = await fileLifecycleClient.usage(controller.signal);
    if (!controller.signal.aborted) { usage.value = current; error.value = ''; }
  } catch (failure) {
    if (controller.signal.aborted) return;
    if (failure instanceof FileLifecycleError && failure.status === 401) {
      active = false;
      emit('unauthorized');
    } else error.value = 'A tárhelyadatok jelenleg nem frissíthetők.';
  } finally {
    request = undefined;
    const pending = refreshPending;
    refreshPending = false;
    if (active && visible) timer = setTimeout(() => { void load(); }, pending ? 0 : error.value ? 30_000 : 10_000);
  }
}
function visibilityChanged() {
  visible = document.visibilityState === 'visible';
  if (visible) void load();
  else { clearTimeout(timer); request?.abort(); }
}
watch(() => [props.refreshVersion, props.busy], () => { void load(); });
onMounted(() => { document.addEventListener('visibilitychange', visibilityChanged); visibilityChanged(); });
onBeforeUnmount(() => {
  active = false;
  clearTimeout(timer);
  request?.abort();
  document.removeEventListener('visibilitychange', visibilityChanged);
});
</script>

<template>
  <section class="mt-6 border-t border-slate-200 pt-5" aria-labelledby="usage-title">
    <h2 id="usage-title" class="font-semibold">Tárhely</h2>
    <dl v-if="fields" class="mt-2 grid grid-cols-3 gap-3 text-sm">
      <div v-for="field in fields" :key="field.label">
        <dt class="text-slate-600">{{ field.label }}</dt>
        <dd class="font-semibold" :title="formatter.format(field.bytes) + ' bájt'">{{ display(field.bytes) }}</dd>
      </div>
    </dl>
    <p v-else-if="!error" role="status" class="mt-2 text-sm text-slate-600">Tárhelyadatok betöltése…</p>
    <p v-if="error" role="alert" class="mt-2 text-sm text-red-700">{{ error }}</p>
  </section>
</template>
