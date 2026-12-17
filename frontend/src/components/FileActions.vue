<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { fileLifecycleClient, FileLifecycleError } from '../api/file-lifecycle';

const props = defineProps<{ fileId: string; disabled?: boolean }>();
const emit = defineEmits<{ deleted: []; unauthorized: [] }>();
const action = ref<'share' | 'delete'>();
const busy = ref(false);
const duration = ref(24);
const error = ref('');
const link = ref<{ shareUrl: string; expiresAt: string }>();
const copied = ref(false);
const shareTrigger = ref<HTMLButtonElement>();
const sharePanel = ref<HTMLFormElement>();
const durationField = ref<HTMLSelectElement>();
const copyButton = ref<HTMLButtonElement>();
watch(
  [action, link],
  ([current, result], [previous]) => {
    if (current === 'share') {
      sharePanel.value?.scrollIntoView({ block: 'nearest' });
      (result ? copyButton : durationField).value?.focus();
    } else if (previous === 'share' && !current) {
      shareTrigger.value?.focus();
    }
  },
  { flush: 'post' },
);
let request: AbortController | undefined;

function choose(next: 'share' | 'delete' | undefined) {
  action.value = next;
  error.value = '';
  link.value = undefined;
  copied.value = false;
}
async function submit() {
  if (!action.value || props.disabled || busy.value) return;
  const controller = new AbortController();
  request = controller;
  error.value = '';
  busy.value = true;
  try {
    if (action.value === 'delete') {
      await fileLifecycleClient.trashFile(props.fileId, controller.signal);
      if (!controller.signal.aborted) emit('deleted');
    } else {
      const expiry = new Date(Date.now() + duration.value * 3600_000).toISOString();
      const result = await fileLifecycleClient.createShare(props.fileId, expiry, controller.signal);
      if (!controller.signal.aborted) link.value = result;
    }
  } catch (failure) {
    if (controller.signal.aborted) return;
    if (failure instanceof FileLifecycleError && failure.status === 401) emit('unauthorized');
    else error.value = failure instanceof FileLifecycleError ? failure.message : 'A művelet most nem sikerült.';
  } finally {
    busy.value = false;
  }
}
async function copy() {
  if (!link.value) return;
  copied.value = false;
  error.value = '';
  try {
    await navigator.clipboard.writeText(link.value.shareUrl);
    copied.value = true;
  } catch {
    error.value = 'A másolás nem sikerült. Jelöld ki és másold ki a linket.';
  }
}
onBeforeUnmount(() => request?.abort());
</script>

<template>
  <div class="mt-4">
    <div class="flex flex-wrap gap-2">
      <button
        ref="shareTrigger"
        type="button"
        class="rounded-lg border border-slate-300 px-3 py-2 disabled:opacity-50"
        :disabled="disabled || busy"
        @click="choose('share')"
      >
        Megosztás
      </button>
      <button
        type="button"
        class="rounded-lg border border-slate-300 px-3 py-2 text-red-700 disabled:opacity-50"
        :disabled="disabled || busy"
        @click="choose('delete')"
      >
        Kukába helyezés
      </button>
    </div>
    <form
      v-if="action"
      ref="sharePanel"
      class="mt-3 space-y-3 rounded-xl bg-slate-50 p-4 text-sm"
      @submit.prevent="submit"
    >
      <template v-if="action === 'delete'">
        <p>A fájl 30 napig visszaállítható. A megosztási linkjei érvényüket vesztik.</p>
        <button
          type="submit"
          class="rounded-lg bg-red-700 px-3 py-2 font-semibold text-white disabled:opacity-50"
          :disabled="disabled || busy"
        >
          Áthelyezés a Kukába
        </button>
      </template>
      <template v-else-if="link">
        <label for="created-share-url" class="block font-semibold">Megosztási link</label>
        <input
          id="created-share-url"
          :value="link.shareUrl"
          readonly
          class="w-full rounded-lg border border-slate-300 bg-white p-2"
        />
        <p>Lejárat: {{ new Date(link.expiresAt).toLocaleString('hu-HU') }}</p>
        <button ref="copyButton" type="button" class="underline" @click="copy">Link másolása</button>
        <p v-if="copied" role="status">A link a vágólapra került.</p>
      </template>
      <template v-else>
        <label for="share-duration" class="block font-semibold">A link érvényessége</label>
        <select
          ref="durationField"
          id="share-duration"
          v-model="duration"
          :disabled="busy"
          class="rounded-lg border border-slate-300 p-2"
        >
          <option :value="2">2 óra</option>
          <option :value="24">1 nap</option>
          <option :value="72">3 nap</option>
          <option :value="144">6 nap</option>
        </select>
        <button
          type="submit"
          :disabled="disabled || busy"
          class="ml-2 rounded-lg bg-indigo-600 px-3 py-2 font-semibold text-white disabled:opacity-50"
        >
          Link létrehozása
        </button>
      </template>
      <button type="button" :disabled="busy" class="ml-3 underline" @click="choose(undefined)">Bezárás</button>
    </form>
    <p v-if="error" role="alert" class="mt-2 text-sm text-red-700">{{ error }}</p>
  </div>
</template>
