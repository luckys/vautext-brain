<script setup lang="ts">
import NoteSidebar from '~/components/vault/NoteSidebar.vue'
import NoteImportDialog from '~/components/vault/NoteImportDialog.vue'
import FolderSyncDialog from '~/components/vault/FolderSyncDialog.vue'
import VaultCommandPalette from '~/components/vault/VaultCommandPalette.vue'
import VaultQuickSwitcher from '~/components/vault/VaultQuickSwitcher.vue'
import type { NoteSummary } from '~/composables/useNotes'

interface SidebarDeleteTarget {
  kind: 'note' | 'folder'
  path: string
  notes: NoteSummary[]
}

const route = useRoute()
const { $ts } = useI18n()
const toast = useToast()
const { notes, isLoading, listError, fetchNotes, deleteNotes } = useNotes()
const mobileOpen = shallowRef(false)
const commandPaletteOpen = shallowRef(false)
const quickSwitcherOpen = shallowRef(false)
const importOpen = shallowRef(false)
const folderSyncOpen = shallowRef(false)
const folderSync = useFolderSync()
const hydrated = shallowRef(false)
const pendingDelete = shallowRef<SidebarDeleteTarget>()
const deleting = shallowRef(false)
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
  const synced = folderSync.linked.value ? await folderSync.sync() : await fetchNotes()
  toast.add({
    title: $ts(synced ? 'sidebar.synced' : 'sidebar.syncFailed'),
    description: synced ? $ts('sidebar.syncedDescription') : listError.value?.message,
    color: synced ? 'success' : 'error',
    icon: synced ? 'i-lucide-cloud-check' : 'i-lucide-cloud-alert'
  })
}

function openFolderSync() {
  mobileOpen.value = false
  folderSyncOpen.value = true
}

function requestSidebarDelete(target: SidebarDeleteTarget) {
  mobileOpen.value = false
  pendingDelete.value = target
}

async function confirmSidebarDelete() {
  const target = pendingDelete.value
  if (!target) return
  const activeNoteId = activeId.value
  if (activeNoteId && target.notes.some(note => note.id === activeNoteId)) {
    await navigateTo('/')
    if (route.path !== '/') return
  }

  deleting.value = true
  const result = await deleteNotes(target.notes)
  await fetchNotes()
  deleting.value = false
  pendingDelete.value = undefined
  toast.add({
    title: $ts(result.failed.length ? 'sidebar.deletePartial' : 'sidebar.deleted'),
    description: $ts('sidebar.deleteResult', { deleted: result.deleted.length, failed: result.failed.length }),
    color: result.failed.length ? 'warning' : 'success',
    icon: result.failed.length ? 'i-lucide-triangle-alert' : 'i-lucide-trash-2'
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
        @folder-sync="openFolderSync"
        @retry="fetchNotes"
        @sync="syncNotes"
        @delete-target="requestSidebarDelete"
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
          @folder-sync="openFolderSync"
          @retry="fetchNotes"
          @sync="syncNotes"
          @delete-target="requestSidebarDelete"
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

    <FolderSyncDialog
      v-model:open="folderSyncOpen"
      :status="folderSync.status.value"
      :root-name="folderSync.rootName.value"
      :last-synced-at="folderSync.lastSyncedAt.value"
      :conflicts="folderSync.conflicts.value"
      :error="folderSync.error.value"
      @link="folderSync.link"
      @permission="folderSync.grantPermission"
      @sync="folderSync.sync"
      @unlink="folderSync.unlink"
    />

    <UModal
      :open="Boolean(pendingDelete)"
      :title="$ts(pendingDelete?.kind === 'folder' ? 'sidebar.deleteFolderTitle' : 'sidebar.deleteNoteTitle')"
      :description="pendingDelete?.kind === 'folder' ? $tc('sidebar.deleteFolderDescription', { path: pendingDelete.path, count: pendingDelete.notes.length }) : $ts('sidebar.deleteNoteDescription', { path: pendingDelete?.path ?? '' })"
      @update:open="value => { if (!value && !deleting) pendingDelete = undefined }"
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            :label="$ts('common.cancel')"
            :disabled="deleting"
            @click="pendingDelete = undefined"
          />
          <UButton
            color="error"
            icon="i-lucide-trash-2"
            :label="$ts('sidebar.moveToTrash')"
            :loading="deleting"
            @click="confirmSidebarDelete"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>
