<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { imageMetadataClient, ProcessingRequestError, type ImageMetadataStatus } from '../api/processing';

const props = defineProps<{ fileId: string; now: number; disabled?: boolean }>();
const status = ref<ImageMetadataStatus>();
const busy = ref(false);
const error = ref('');
const retryAt = ref(0);
let request: AbortController | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;

function reset() {
  clearTimeout(timer);
  request?.abort();
  request = undefined;
  status.value = undefined;
  busy.value = false;
  error.value = '';
  retryAt.value = 0;
}

async function refresh(retryJob = false) {
  if (props.disabled || busy.value || Date.now() < retryAt.value) return;
  clearTimeout(timer);
  const controller = new AbortController();
  const id = props.fileId;
  request = controller;
  busy.value = true;
  error.value = '';
  try {
    if (retryJob && status.value?.retryable)
      await imageMetadataClient.retry(id, status.value.retryRevision, controller.signal);
    const latest = await imageMetadataClient.status(id, controller.signal);
    if (controller.signal.aborted) return;
    status.value = latest;
    if (['QUEUED', 'RUNNING', 'RETRY_WAIT'].includes(latest.state))
      timer = setTimeout(() => {
        void refresh();
      }, 5000);
  } catch (cause) {
    if (controller.signal.aborted) return;
    const failure = cause instanceof ProcessingRequestError ? cause : undefined;
    retryAt.value = failure?.retryAfterMs ? Date.now() + failure.retryAfterMs : 0;
    error.value = failure?.message ?? 'A képadatok most nem kérhetők le.';
  } finally {
    if (request === controller) {
      request = undefined;
      busy.value = false;
    }
  }
}

watch(
  () => [props.fileId, props.disabled] as const,
  () => {
    reset();
    void refresh();
  },
  { immediate: true },
);
onBeforeUnmount(reset);
</script>

<template>
  <section class="mt-4 text-sm text-slate-700" aria-label="Képadatok">
    <dl v-if="status?.result" class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
      <dt>Képméret</dt>
      <dd>{{ status.result.width }} × {{ status.result.height }} px</dd>
      <dt>Készítés ideje</dt>
      <dd>
        {{
          status.result.capturedAt
            ? status.result.capturedAt.replace('T', ' ') + ' (kép szerinti helyi idő)'
            : 'Nincs megadva'
        }}
      </dd>
    </dl>
    <template v-else-if="error">
      <p role="alert">{{ error }}</p>
      <button type="button" class="mt-2 underline" :disabled="disabled || busy || retryAt > now" @click="refresh()">
        Képadatok frissítése
      </button>
    </template>
    <p v-else-if="status?.state === 'NOT_SCHEDULED'">Ehhez a képhez nincs feldolgozott képadat.</p>
    <template v-else-if="status && ['FAILED', 'CANCELLED', 'BLOCKED_QUOTA'].includes(status.state)">
      <p role="status">A képadatok feldolgozása nem sikerült.</p>
      <button
        v-if="status.retryable"
        type="button"
        class="mt-2 underline"
        :disabled="disabled || busy"
        @click="refresh(true)"
      >
        Képadatok újrapróbálása
      </button>
    </template>
    <p v-else-if="!disabled" role="status">Képadatok feldolgozása…</p>
  </section>
</template>
