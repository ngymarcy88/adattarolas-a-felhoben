<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { fileLifecycleClient, FileLifecycleError, type ShareDetails } from '../api/file-lifecycle';

import { formatBytes } from '../format-bytes';

const route = useRoute();
const busy = ref(false);
const started = ref(false);
const error = ref('');
const details = ref<ShareDetails>();
const loading = ref(false);
const invalid = ref(false);
let expiryTimer: ReturnType<typeof setTimeout> | undefined;
let request: AbortController | undefined;

function clearShare() {
  clearTimeout(expiryTimer);
  request?.abort();
  request = undefined;
  details.value = undefined;
  started.value = false;
  busy.value = false;
  loading.value = false;
  error.value = '';
}

function unavailable() {
  clearShare();
  invalid.value = true;
  error.value = 'A megosztási link érvénytelen vagy lejárt.';
}

async function loadDetails() {
  clearShare();
  invalid.value = false;
  const token = route.params.token;
  if (typeof token !== 'string') return unavailable();
  const controller = new AbortController();
  request = controller;
  loading.value = true;
  try {
    const file = await fileLifecycleClient.shareDetails(token, controller.signal);
    if (controller.signal.aborted) return;
    const remaining = Date.parse(file.expiresAt) - Date.now();
    if (remaining <= 0) return unavailable();
    details.value = file;
    expiryTimer = setTimeout(unavailable, remaining);
  } catch (failure) {
    if (controller.signal.aborted) return;
    if (failure instanceof FileLifecycleError && failure.status === 404) return unavailable();
    error.value = 'A fájl adatai most nem érhetők el. Próbáld újra.';
  } finally {
    if (request === controller) loading.value = false;
  }
}
watch(() => route.params.token, loadDetails, { immediate: true });

async function download() {
  if (busy.value || !details.value || typeof route.params.token !== 'string') return;
  if (Date.parse(details.value.expiresAt) <= Date.now()) return unavailable();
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
    if (failure instanceof FileLifecycleError && failure.status === 404) return unavailable();
    error.value = 'A letöltés most nem indítható. Próbáld újra.';
  } finally {
    if (request === controller) busy.value = false;
  }
}
onBeforeUnmount(clearShare);
</script>

<template>
  <main class="mx-auto max-w-lg px-6 py-12">
    <RouterLink to="/" class="text-xl font-semibold text-indigo-600">CloudVault</RouterLink>
    <section class="mt-8 rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
      <h1 class="text-2xl font-semibold">Megosztott fájl</h1>
      <p v-if="loading" role="status" class="mt-4 text-slate-600">Fájladatok betöltése…</p>
      <dl v-if="details" class="mt-5 space-y-3 rounded-xl bg-slate-50 p-4">
        <div>
          <dt class="text-sm text-slate-600">Fájlnév</dt>
          <dd class="break-all font-semibold">
            <bdi>{{ details.originalName }}</bdi>
          </dd>
        </div>
        <div>
          <dt class="text-sm text-slate-600">Méret</dt>
          <dd>{{ formatBytes(details.sizeBytes) }}</dd>
        </div>
        <div>
          <dt class="text-sm text-slate-600">A megosztás lejárata (helyi idő)</dt>
          <dd>
            <time :datetime="details.expiresAt">{{ new Date(details.expiresAt).toLocaleString('hu-HU') }}</time>
          </dd>
        </div>
      </dl>
      <button
        v-if="details"
        type="button"
        :disabled="busy"
        class="mt-5 rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
        @click="download"
      >
        {{ busy ? 'Letöltés előkészítése…' : 'Fájl letöltése' }}
      </button>
      <p v-if="started" role="status" class="mt-3 text-emerald-800">A letöltést elindítottuk a böngészőben.</p>
      <p v-if="error" role="alert" class="mt-3 text-red-700">{{ error }}</p>
      <button v-if="!loading && !details && !invalid" type="button" class="mt-3 underline" @click="loadDetails">
        Újrapróbálás
      </button>
    </section>
  </main>
</template>
