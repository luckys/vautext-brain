<script setup lang="ts">
import type { Note, NoteInput } from '~/composables/useNotes'
import EditorState from '~/components/notes/EditorState.vue'
import NoteContextPanel from '~/components/notes/NoteContextPanel.vue'
import NoteEditorForm from '~/components/notes/NoteEditorForm.vue'

const route = useRoute('/notes/[noteId]')
const { notes, getNote, updateNote, deleteNote, error, clearError } = useNotes()
const { assets, fetchAssets } = useAssets()
const note = shallowRef<Note | null>(null)
const loading = shallowRef(true)
const saving = shallowRef(false)
const deleting = shallowRef(false)
const requestKind = shallowRef<'save' | 'delete'>('save')
const savedAt = shallowRef<Date>()
const dirty = shallowRef(false)
const deleteModalOpen = shallowRef(false)
const contextOpen = shallowRef(false)
const noteId = computed(() => String(route.params.noteId))
let loadSequence = 0

useUnsavedChanges(dirty)

async function load() {
  const sequence = ++loadSequence
  loading.value = true
  savedAt.value = undefined
  deleteModalOpen.value = false
  requestKind.value = 'save'
  dirty.value = false
  clearError()
  try {
    const loaded = await getNote(noteId.value)
    if (sequence === loadSequence) note.value = loaded
  } catch {
    if (sequence === loadSequence) note.value = null
  } finally {
    if (sequence === loadSequence) loading.value = false
  }
}

onMounted(() => {
  void load()
  void fetchAssets()
})
watch(noteId, () => {
  contextOpen.value = false
  void load()
})

async function save(input: NoteInput) {
  const currentNote = note.value
  const currentNoteId = noteId.value
  if (!currentNote) return
  saving.value = true
  requestKind.value = 'save'
  clearError()
  try {
    const updated = await updateNote(currentNoteId, { ...input, etag: currentNote.etag })
    if (currentNoteId === noteId.value) {
      note.value = updated
      savedAt.value = new Date()
    }
  } catch {
    // The note-scoped request error is rendered while preserving the raw draft.
  } finally {
    saving.value = false
  }
}

function reloadDiscardingDraft() {
  if (!import.meta.client || window.confirm('Discard your draft and load the latest saved version?')) void load()
}

async function remove() {
  const currentNote = note.value
  if (!currentNote) return
  deleting.value = true
  requestKind.value = 'delete'
  clearError()
  try {
    await deleteNote(noteId.value, currentNote.etag)
    dirty.value = false
    deleteModalOpen.value = false
    await navigateTo('/')
  } catch {
    // The request error remains attached to this note view.
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <div class="min-h-full">
    <EditorState
      v-if="loading"
      loading
      title="Opening note"
      description="Retrieving the latest version from your vault."
      icon="i-lucide-loader-circle"
    />
    <EditorState
      v-else-if="!note"
      title="Note unavailable"
      :description="error?.message || 'This note may have moved or been deleted.'"
      icon="i-lucide-file-question"
      @retry="load"
    />
    <template v-else>
      <div class="grid min-h-full xl:grid-cols-[minmax(0,1fr)_17rem]">
        <div class="min-w-0">
          <UAlert
            v-if="error"
            class="m-4 ml-16 lg:ml-4"
            :color="error.conflict ? 'warning' : 'error'"
            variant="subtle"
            :title="error.conflict ? 'A newer version exists' : requestKind === 'delete' ? 'Could not delete note' : 'Could not save note'"
            :description="error.conflict ? 'Your draft is safe here. Reload to review the latest saved version.' : error.message"
            :icon="error.conflict ? 'i-lucide-git-compare-arrows' : 'i-lucide-circle-alert'"
          >
            <template
              v-if="error.conflict"
              #actions
            >
              <UButton
                color="warning"
                variant="soft"
                size="xs"
                label="Discard draft and reload"
                @click="reloadDiscardingDraft"
              />
            </template>
          </UAlert>
          <UButton
            class="fixed right-4 top-4 z-20 xl:hidden"
            icon="i-lucide-panel-right"
            color="neutral"
            variant="solid"
            aria-label="Open note context"
            @click="contextOpen = true"
          />
          <NoteEditorForm
            :initial="note"
            :notes="notes"
            :assets="assets ?? []"
            :saving="saving"
            :saved-at="savedAt"
            autosave
            mode="edit"
            @save="save"
            @delete="deleteModalOpen = true"
            @dirty-change="dirty = $event"
          />
        </div>
        <NoteContextPanel
          class="hidden border-l border-default xl:flex"
          :note="note"
          :notes="notes"
        />
      </div>

      <USlideover
        v-model:open="contextOpen"
        title="Note context"
        description="Outgoing links and backlinks"
        side="right"
        :ui="{ body: 'p-0 sm:p-0' }"
      >
        <template #body>
          <NoteContextPanel
            :note="note"
            :notes="notes"
            @navigate="contextOpen = false"
          />
        </template>
      </USlideover>

      <UModal
        v-model:open="deleteModalOpen"
        title="Move this note to trash?"
        description="The note will leave the vault but can be restored from Trash."
      >
        <template #footer>
          <div class="flex w-full justify-end gap-2">
            <UButton
              color="neutral"
              variant="ghost"
              label="Cancel"
              :disabled="deleting"
              @click="deleteModalOpen = false"
            />
            <UButton
              color="error"
              icon="i-lucide-trash-2"
              label="Move to trash"
              :loading="deleting"
              @click="remove"
            />
          </div>
        </template>
      </UModal>
    </template>
  </div>
</template>
