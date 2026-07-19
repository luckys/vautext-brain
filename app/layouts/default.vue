<script setup lang="ts">
import NoteSidebar from '~/components/vault/NoteSidebar.vue'
import NoteImportDialog from '~/components/vault/NoteImportDialog.vue'
import VaultCommandPalette from '~/components/vault/VaultCommandPalette.vue'
import VaultQuickSwitcher from '~/components/vault/VaultQuickSwitcher.vue'

const route = useRoute()
const { $ts } = useI18n()
const toast = useToast()
const { notes, isLoading, listError, fetchNotes } = useNotes()
const mobileOpen = shallowRef(false)
const commandPaletteOpen = shallowRef(false)
const quickSwitcherOpen = shallowRef(false)
const importOpen = shallowRef(false)
const hydrated = shallowRef(false)
const activeId = computed(() => typeof route.params.noteId === 'string' ? route.params.noteId : undefined)

onMounted(() => {
  hydrated.value = true
  fetchNotes()
})

function closeMobile() {
  mobileOpen.value = false
}

function openImport() {
  mobileOpen.value = false
  importOpen.value = true
}

async function syncNotes() {
  const synced = await fetchNotes()
  toast.add({
    title: $ts(synced ? 'sidebar.synced' : 'sidebar.syncFailed'),
    description: synced ? $ts('sidebar.syncedDescription') : listError.value?.message,
    color: synced ? 'success' : 'error',
    icon: synced ? 'i-lucide-cloud-check' : 'i-lucide-cloud-alert'
  })
}

watch(() => route.fullPath, closeMobile)
watch(commandPaletteOpen, (value) => {
  if (value) quickSwitcherOpen.value = false
})
watch(quickSwitcherOpen, (value) => {
  if (value) commandPaletteOpen.value = false
})
</script>

<template>
  <div
    class="h-dvh overflow-hidden bg-default text-default"
    :data-vault-hydrated="hydrated"
  >
    <div class="grid h-full lg:grid-cols-[19rem_minmax(0,1fr)]">
      <NoteSidebar
        class="hidden border-r border-default lg:flex"
        :notes="notes"
        :active-id="activeId"
        :loading="isLoading"
        :error="listError?.message"
        @command-palette="commandPaletteOpen = true"
        @quick-switch="quickSwitcherOpen = true"
        @import-notes="openImport"
        @retry="fetchNotes"
        @sync="syncNotes"
      />
      <main class="relative min-w-0 overflow-y-auto">
        <UButton
          class="fixed left-4 top-4 z-20 lg:hidden"
          icon="i-lucide-panel-left"
          color="neutral"
          variant="solid"
          :aria-label="$ts('layout.openNavigation')"
          @click="mobileOpen = true"
        />
        <slot />
      </main>
    </div>

    <USlideover
      v-model:open="mobileOpen"
      side="left"
      :title="$ts('layout.navigation')"
      class="lg:hidden"
      :ui="{ body: 'p-0 sm:p-0', content: 'w-[min(88vw,22rem)] max-w-none' }"
    >
      <template #body>
        <NoteSidebar
          class="h-full min-h-[calc(100dvh-5rem)]"
          :notes="notes"
          :active-id="activeId"
          :loading="isLoading"
          :error="listError?.message"
          @close="closeMobile"
          @command-palette="commandPaletteOpen = true"
          @quick-switch="quickSwitcherOpen = true"
          @import-notes="openImport"
          @retry="fetchNotes"
          @sync="syncNotes"
        />
      </template>
    </USlideover>

    <VaultCommandPalette
      v-model:open="commandPaletteOpen"
      @quick-switch="quickSwitcherOpen = true"
    />

    <VaultQuickSwitcher
      v-model:open="quickSwitcherOpen"
      :notes="notes"
      :active-id="activeId"
      :loading="isLoading"
    />

    <NoteImportDialog
      v-model:open="importOpen"
      :existing-paths="notes.map(note => note.path)"
    />
  </div>
</template>
