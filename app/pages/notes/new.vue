<script setup lang="ts">
import type { NoteInput } from '~/composables/useNotes'
import NoteEditorForm from '~/components/notes/NoteEditorForm.vue'
import { getNoteTemplate } from '~/utils/note-templates'

const route = useRoute('/notes/new')
const { $ts } = useI18n()
const { createNote, error, clearError } = useNotes()
const { assets, fetchAssets } = useAssets()
const saving = shallowRef(false)
const dirty = shallowRef(false)
const folder = safeFolderContext(route.query.folder)
const initialTemplate = getNoteTemplate(route.query.template, key => $ts(key))
const initial: NoteInput = {
  title: '',
  path: folder ? `${folder}/` : '',
  tags: initialTemplate ? [...initialTemplate.tags] : [],
  content: initialTemplate?.content ?? ''
}

clearError()
onMounted(() => void fetchAssets())

useUnsavedChanges(dirty, $ts('note.leaveUnsaved'))

async function create(input: NoteInput) {
  saving.value = true
  clearError()
  try {
    const note = await createNote(input)
    dirty.value = false
    await navigateTo(`/notes/${note.id}`)
  } catch {
    // Error is exposed by the composable and rendered below.
  } finally {
    saving.value = false
  }
}

onBeforeUnmount(clearError)
</script>

<template>
  <div class="min-h-full">
    <UAlert
      v-if="error"
      class="m-4 ml-16 lg:ml-4"
      color="error"
      variant="subtle"
      :title="$ts('note.createError')"
      :description="error.message"
      icon="i-lucide-circle-alert"
    />
    <NoteEditorForm
      :initial="initial"
      :initial-template-id="initialTemplate?.id"
      :assets="assets ?? []"
      :saving="saving"
      mode="create"
      @save="create"
      @dirty-change="dirty = $event"
    />
  </div>
</template>
