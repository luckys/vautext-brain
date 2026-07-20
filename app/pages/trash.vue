<script setup lang="ts">
import type { TrashedNoteSummary } from '#shared/contracts/notes'
import TrashNoteCard from '~/components/trash/TrashNoteCard.vue'

const toast = useToast()
const { $ts, $tc } = useI18n()
const { upsertNote } = useNotes()
const { items, loading, error, clearError, fetchTrash, restoreNote, purgeNote, purgeAll } = useTrash()
const action = shallowRef<{ trashId: string, kind: 'restore' | 'purge' }>()
const pendingPurge = shallowRef<TrashedNoteSummary>()
const emptyModalOpen = shallowRef(false)
const emptying = shallowRef(false)

onMounted(fetchTrash)
onBeforeUnmount(clearError)

function currentAction(item: TrashedNoteSummary) {
  return action.value?.trashId === item.trashId ? action.value.kind : undefined
}

async function restore(item: TrashedNoteSummary) {
  action.value = { trashId: item.trashId, kind: 'restore' }
  try {
    upsertNote(await restoreNote(item))
    toast.add({ title: $ts('trash.restored'), description: item.path, icon: 'i-lucide-rotate-ccw', color: 'success' })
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
    toast.add({ title: $ts('trash.deleted'), description: item.path, icon: 'i-lucide-trash-2' })
  } catch {
    // The modal remains open and the shared error explains the failure.
  } finally {
    action.value = undefined
  }
}

async function emptyTrash() {
  const snapshot = [...items.value]
  if (!snapshot.length) return
  emptying.value = true
  const result = await purgeAll(snapshot)
  await fetchTrash()
  emptying.value = false
  emptyModalOpen.value = false
  toast.add({
    title: $ts(result.failed.length ? 'trash.emptyPartial' : 'trash.emptied'),
    description: $ts('trash.emptyResult', { deleted: result.purged.length, failed: result.failed.length }),
    color: result.failed.length ? 'warning' : 'success',
    icon: result.failed.length ? 'i-lucide-triangle-alert' : 'i-lucide-trash-2'
  })
}
</script>

<template>
  <div class="mx-auto min-h-full w-full max-w-4xl px-6 py-16 sm:px-10 sm:py-20">
    <header class="border-b border-default pb-8">
      <div class="flex items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="flex size-11 items-center justify-center rounded-xl bg-elevated text-muted">
            <UIcon
              name="i-lucide-trash-2"
              class="size-5"
            />
          </div>
          <div>
            <h1 class="text-3xl font-semibold tracking-tight text-highlighted">
              {{ $ts('trash.title') }}
            </h1>
            <p class="mt-1 text-sm text-muted">
              {{ $ts('trash.description') }}
            </p>
          </div>
        </div>
        <UButton
          v-if="items.length"
          color="error"
          variant="soft"
          icon="i-lucide-trash-2"
          :label="$ts('trash.emptyAction')"
          :disabled="loading || emptying || Boolean(action)"
          @click="emptyModalOpen = true"
        />
      </div>
    </header>

    <UAlert
      v-if="error"
      class="mt-6"
      :color="error.conflict ? 'warning' : 'error'"
      variant="subtle"
      :title="error.conflict ? $ts('trash.changed') : $ts('trash.actionFailed')"
      :description="error.message"
      icon="i-lucide-circle-alert"
    />

    <div
      v-if="loading"
      class="mt-8 space-y-3"
      :aria-label="$ts('trash.loading')"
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
        {{ $ts('trash.empty') }}
      </h2>
      <p class="mt-1 text-sm text-muted">
        {{ $ts('trash.emptyDescription') }}
      </p>
    </div>

    <UModal
      :open="Boolean(pendingPurge)"
      :title="$ts('trash.deleteTitle')"
      :description="$ts('trash.deleteDescription')"
      @update:open="value => { if (!value && action?.kind !== 'purge') pendingPurge = undefined }"
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            :label="$ts('common.cancel')"
            :disabled="action?.kind === 'purge'"
            @click="pendingPurge = undefined"
          />
          <UButton
            color="error"
            icon="i-lucide-trash-2"
            :label="$ts('trash.delete')"
            :loading="action?.kind === 'purge'"
            @click="purge"
          />
        </div>
      </template>
    </UModal>

    <UModal
      v-model:open="emptyModalOpen"
      :title="$ts('trash.emptyTitle')"
      :description="$tc('trash.emptyConfirmation', items.length)"
      :dismissible="!emptying"
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            :label="$ts('common.cancel')"
            :disabled="emptying"
            @click="emptyModalOpen = false"
          />
          <UButton
            color="error"
            icon="i-lucide-trash-2"
            :label="$ts('trash.emptyAction')"
            :loading="emptying"
            @click="emptyTrash"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>
