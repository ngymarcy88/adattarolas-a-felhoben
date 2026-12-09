<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { imageMetadataClient, processingClient, ProcessingRequestError, type ProcessingState } from '../api/processing';

const props = defineProps<{ fileId: string; disabled?: boolean }>();

const labels: Record<ProcessingState, string> = {
  NOT_SCHEDULED: 'nincs ütemezve',
  QUEUED: 'várakozik',
  RUNNING: 'folyamatban',
  RETRY_WAIT: 'újabb kísérletre vár',
  BLOCKED_QUOTA: 'nincs elég tárhely',
  SUCCEEDED: 'elkészült',
  FAILED: 'a feldolgozás nem sikerült',
  CANCELLED: 'a feldolgozás leállt',
};

const pending = ref(false);
const result = ref<{ thumbnail: string; metadata: string }>();
const error = ref('');
let request: AbortController | undefined;

async function load() {
  if (props.disabled || pending.value) return;
  const controller = new AbortController();
  request = controller;
  pending.value = true;
  error.value = '';
  try {
    const [[thumbnail], metadata] = await Promise.all([
      processingClient.status([props.fileId], controller.signal),
      imageMetadataClient.status(props.fileId, controller.signal),
    ]);
    if (controller.signal.aborted) return;
    result.value = {
      thumbnail:
        thumbnail.errorCode === 'PROCESSOR_INPUT_INVALID'
          ? 'a kép sérült vagy nem jeleníthető meg'
          : labels[thumbnail.state],
      metadata: labels[metadata.state],
    };
  } catch (cause) {
    if (!controller.signal.aborted) {
      result.value = undefined;
      error.value =
        cause instanceof ProcessingRequestError
          ? cause.message
          : 'A feldolgozás állapota most nem kérhető le. Próbáld újra.';
    }
  } finally {
    pending.value = false;
  }
}

onBeforeUnmount(() => request?.abort());
</script>

<template>
  <div class="mt-2 text-sm">
    <button type="button" :disabled="disabled || pending" class="rounded-lg border px-3 py-2" @click="load">
      {{ result || error ? 'Feldolgozás állapotának frissítése' : 'Feldolgozás ellenőrzése' }}
    </button>
    <div role="status" aria-live="polite">
      <p v-if="pending">Feldolgozás állapotának betöltése…</p>
      <dl v-else-if="result" class="mt-2">
        <div>
          <dt class="inline font-medium">Kiskép</dt>
          <dd class="ml-1 inline">{{ result.thumbnail }}</dd>
        </div>
        <div>
          <dt class="inline font-medium">Képadatok</dt>
          <dd class="ml-1 inline">{{ result.metadata }}</dd>
        </div>
      </dl>
    </div>
    <p v-if="error" role="alert" class="mt-2 text-red-700">{{ error }}</p>
  </div>
</template>
