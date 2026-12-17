<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { fileLifecycleClient, FileLifecycleError } from '../api/file-lifecycle';

const route = useRoute();
const busy = ref(false);
const started = ref(false);
const error = ref('');
let request: AbortController | undefined;
watch(
  () => route.params.token,
  () => {
    request?.abort();
    request = undefined;
    started.value = false;
    busy.value = false;
    error.value = '';
  },
);
async function download() {
  if (busy.value || typeof route.params.token !== 'string') return;
  const controller = new AbortController();
  request = controller;
  started.value = false;
  busy.value = true;
  error.value = '';
  try {
    const access = await fileLifecycleClient.redeem(route.params.token, controller.signal);
    if (controller.signal.aborted) return;
    const link = document.createElement('a');
    link.href = access.url;
    link.rel = 'noreferrer';
    link.click();
    started.value = true;
  } catch (failure) {
    if (controller.signal.aborted) return;
    error.value =
      failure instanceof FileLifecycleError && failure.status === 404
        ? 'A megosztási link érvénytelen vagy lejárt.'
        : 'A letöltés most nem indítható. Próbáld újra.';
  } finally {
    if (request === controller) busy.value = false;
  }
}
onBeforeUnmount(() => request?.abort());
</script>

<template>
  <main class="mx-auto max-w-lg px-6 py-12">
    <RouterLink to="/" class="text-xl font-semibold text-indigo-600">CloudVault</RouterLink>
    <section class="mt-8 rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
      <h1 class="text-2xl font-semibold">Megosztott fájl</h1>
      <button
        type="button"
        :disabled="busy"
        class="mt-5 rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
        @click="download"
      >
        {{ busy ? 'Letöltés előkészítése…' : 'Fájl letöltése' }}
      </button>
      <p v-if="started" role="status" class="mt-3 text-emerald-800">A letöltést elindítottuk a böngészőben.</p>
      <p v-if="error" role="alert" class="mt-3 text-red-700">{{ error }}</p>
    </section>
  </main>
</template>
