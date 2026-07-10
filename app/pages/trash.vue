<script setup lang="ts">
import type { TrashedNoteSummary } from '#shared/contracts/notes'
import TrashNoteCard from '~/components/trash/TrashNoteCard.vue'

const toast = useToast()
const { upsertNote } = useNotes()
const { items, loading, error, clearError, fetchTrash, restoreNote, purgeNote } = useTrash()
const action = shallowRef<{ trashId: string, kind: 'restore' | 'purge' }>()
const pendingPurge = shallowRef<TrashedNoteSummary>()

onMounted(fetchTrash)
onBeforeUnmount(clearError)

function currentAction(item: TrashedNoteSummary) {
  return action.value?.trashId === item.trashId ? action.value.kind : undefined
}

async function restore(item: TrashedNoteSummary) {
  action.value = { trashId: item.trashId, kind: 'restore' }
  try {
    upsertNote(await restoreNote(item))
    toast.add({ title: 'Note restored', description: item.path, icon: 'i-lucide-rotate-ccw', color: 'success' })
  } catch {
    // The shared trash error is rendered above the list.
  } finally {
    action.value = undefined
  }
}

async function purge() {
  const item = pendingPurge.value
  if (!item) return
  action.value = { trashId: item.trashId, kind: 'purge' }
  try {
    await purgeNote(item)
    pendingPurge.value = undefined
    toast.add({ title: 'Note permanently deleted', description: item.path, icon: 'i-lucide-trash-2' })
  } catch {
    // The modal remains open and the shared error explains the failure.
  } finally {
    action.value = undefined
  }
}
</script>

<template>
  <div class="mx-auto min-h-full w-full max-w-4xl px-6 py-16 sm:px-10 sm:py-20">
    <header class="border-b border-default pb-8">
      <div class="flex items-center gap-3">
        <div class="flex size-11 items-center justify-center rounded-xl bg-elevated text-muted">
          <UIcon
            name="i-lucide-trash-2"
            class="size-5"
          />
        </div>
        <div>
          <h1 class="text-3xl font-semibold tracking-tight text-highlighted">
            Trash
          </h1>
          <p class="mt-1 text-sm text-muted">
            Restore notes or remove them permanently.
          </p>
        </div>
      </div>
    </header>

    <UAlert
      v-if="error"
      class="mt-6"
      :color="error.conflict ? 'warning' : 'error'"
      variant="subtle"
      :title="error.conflict ? 'The note changed' : 'Trash action failed'"
      :description="error.message"
      icon="i-lucide-circle-alert"
    />

    <div
      v-if="loading"
      class="mt-8 space-y-3"
      aria-label="Loading trash"
    >
      <USkeleton
        v-for="index in 3"
        :key="index"
        class="h-28 rounded-xl"
      />
    </div>
    <div
      v-else-if="items.length"
      class="mt-8 space-y-3"
    >
      <TrashNoteCard
        v-for="item in items"
        :key="item.trashId"
        :item="item"
        :action="currentAction(item)"
        @restore="restore(item)"
        @purge="pendingPurge = item"
      />
    </div>
    <div
      v-else
      class="mt-12 rounded-2xl border border-dashed border-default px-6 py-14 text-center"
    >
      <UIcon
        name="i-lucide-trash"
        class="mx-auto size-8 text-dimmed"
      />
      <h2 class="mt-4 font-medium text-highlighted">
        Trash is empty
      </h2>
      <p class="mt-1 text-sm text-muted">
        Deleted notes will remain recoverable here.
      </p>
    </div>

    <UModal
      :open="Boolean(pendingPurge)"
      title="Delete permanently?"
      description="This destroys the Markdown content and cannot be undone."
      @update:open="value => { if (!value && action?.kind !== 'purge') pendingPurge = undefined }"
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            label="Cancel"
            :disabled="action?.kind === 'purge'"
            @click="pendingPurge = undefined"
          />
          <UButton
            color="error"
            icon="i-lucide-trash-2"
            label="Delete permanently"
            :loading="action?.kind === 'purge'"
            @click="purge"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>
