<script setup lang="ts">
import type { AssetSummary } from '#shared/contracts/assets'
import type { NoteSummary } from '#shared/contracts/notes'
import type { NoteInput } from '~/composables/useNotes'
import type { WorkspaceMode } from './WorkspaceModeToggle.vue'
import NotePreview from './NotePreview.vue'
import NoteRichTextEditor from './NoteRichTextEditor.vue'
import WorkspaceModeToggle from './WorkspaceModeToggle.vue'
import { canonicalFilename, canonicalNotePath } from '~/utils/note-filename'
import { createNoteTemplates, type NoteTemplate } from '~/utils/note-templates'

const props = defineProps<{
  initial: NoteInput
  saving: boolean
  mode: 'create' | 'edit'
  notes?: readonly NoteSummary[]
  assets?: readonly AssetSummary[]
  savedAt?: Date
  autosave?: boolean
  initialTemplateId?: string
}>()
const { $ts, $td } = useI18n()
const noteTemplates = computed(() => createNoteTemplates(key => $ts(key)))
const emit = defineEmits<{ save: [value: NoteInput], delete: [], dirtyChange: [dirty: boolean], contentChange: [markdown: string], modeChange: [mode: WorkspaceMode] }>()

const form = reactive<NoteInput>({ ...props.initial, tags: [...props.initial.tags] })
const tagsText = shallowRef(props.initial.tags.join(', '))
const workspaceMode = shallowRef<WorkspaceMode>(props.mode === 'create' ? 'edit' : 'read')
const pathTouched = shallowRef(props.mode === 'edit')
const appliedTemplateId = shallowRef(props.initialTemplateId)
const lastSaveAttempt = shallowRef<string>()
let lastObservedSnapshot = snapshot(normalizedInput(props.initial))
let autosaveTimer: ReturnType<typeof setTimeout> | undefined

function snapshot(value: NoteInput) {
  return JSON.stringify({ title: value.title, path: value.path, tags: value.tags, content: value.content })
}

function normalizedInput(value: NoteInput): NoteInput {
  return {
    title: value.title.trim(),
    path: value.path.trim() ? canonicalNotePath(value.path) : '',
    tags: value.tags.map(tag => tag.trim()).filter(Boolean),
    content: value.content
  }
}

const initialSnapshot = shallowRef(snapshot(normalizedInput(props.initial)))
const submittedSnapshot = shallowRef<string>()
const folder = computed(() => props.initial.path.includes('/') ? props.initial.path.slice(0, props.initial.path.lastIndexOf('/') + 1) : '')
const normalized = computed<NoteInput>(() => ({
  title: form.title.trim(),
  path: form.path.trim() ? canonicalNotePath(form.path) : '',
  tags: tagsText.value.split(',').map(tag => tag.trim()).filter(Boolean),
  content: form.content
}))
const dirty = computed(() => snapshot(normalized.value) !== initialSnapshot.value)
const canSave = computed(() => normalized.value.title.length > 0 && form.path.trim().length > 0 && dirty.value && !props.saving)
const showEditor = computed(() => workspaceMode.value === 'edit' || workspaceMode.value === 'split')
const showPreview = computed(() => workspaceMode.value === 'read' || workspaceMode.value === 'split')

watch(() => form.title, (title) => {
  if (props.mode === 'create' && !pathTouched.value) form.path = `${folder.value}${canonicalFilename(title)}`
})
watch(dirty, value => emit('dirtyChange', value), { immediate: true })
watch(() => form.content, value => emit('contentChange', value), { immediate: true })
watch(workspaceMode, value => emit('modeChange', value), { immediate: true })
watch(() => props.initial, (value) => {
  const currentSnapshot = snapshot(normalized.value)
  if (!submittedSnapshot.value || currentSnapshot === submittedSnapshot.value) {
    Object.assign(form, value)
    tagsText.value = value.tags.join(', ')
  }
  initialSnapshot.value = snapshot(normalizedInput(value))
  submittedSnapshot.value = undefined
  pathTouched.value = props.mode === 'edit'
  workspaceMode.value = props.mode === 'create' ? 'edit' : 'read'
}, { deep: true })
watch([() => snapshot(normalized.value), () => props.saving], ([candidate, saving]) => {
  clearTimeout(autosaveTimer)
  if (candidate !== lastObservedSnapshot) {
    lastObservedSnapshot = candidate
    if (candidate !== lastSaveAttempt.value) lastSaveAttempt.value = undefined
  }
  if (!props.autosave || saving || !canSave.value || candidate === lastSaveAttempt.value) return
  autosaveTimer = setTimeout(() => submit(), 1_200)
})
onBeforeUnmount(() => clearTimeout(autosaveTimer))

function submit() {
  if (!canSave.value) return
  clearTimeout(autosaveTimer)
  submittedSnapshot.value = snapshot(normalized.value)
  lastSaveAttempt.value = submittedSnapshot.value
  emit('save', normalized.value)
}

function markPathTouched() {
  pathTouched.value = true
}

function applyTemplate(template: NoteTemplate) {
  const replacingContent = form.content.trim().length > 0 || tagsText.value.trim().length > 0
  if (replacingContent && appliedTemplateId.value !== template.id && import.meta.client && !window.confirm($ts('note.replaceTemplate'))) return
  form.content = template.content
  tagsText.value = template.tags.join(', ')
  appliedTemplateId.value = template.id
}

function onShortcut(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLocaleLowerCase() === 's') {
    event.preventDefault()
    submit()
  }
}
</script>

<template>
  <form
    class="flex min-h-full flex-col"
    @submit.prevent="submit"
    @keydown="onShortcut"
  >
    <header class="sticky top-0 z-10 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-default bg-default/90 px-4 pl-16 backdrop-blur-lg sm:px-8 sm:pl-16 lg:pl-8">
      <div class="min-w-0 flex-1">
        <p class="truncate font-mono text-xs text-muted">
          {{ form.path || '/untitled.md' }}
        </p>
        <p
          class="mt-0.5 text-[11px] text-dimmed"
          aria-live="polite"
        >
          {{ saving ? $ts('note.saving') : dirty ? autosave ? $ts('note.autosavePending') : $ts('note.unsaved') : savedAt ? $ts('note.saved', { time: $td(savedAt, { hour: '2-digit', minute: '2-digit' }) }) : $ts('note.upToDate') }}
        </p>
      </div>
      <WorkspaceModeToggle
        v-if="mode === 'edit'"
        v-model="workspaceMode"
      />
      <div class="flex items-center gap-2">
        <NoteSpeechControls
          v-if="mode === 'edit'"
          :markdown="form.content"
        />
        <UButton
          v-if="mode === 'edit'"
          type="button"
          icon="i-lucide-trash-2"
          color="error"
          variant="ghost"
          :aria-label="$ts('note.delete')"
          @click="emit('delete')"
        />
        <UButton
          v-if="showEditor"
          type="submit"
          icon="i-lucide-save"
          :loading="saving"
          :disabled="!canSave"
          :label="$ts('common.save')"
        />
      </div>
    </header>

    <div class="mx-auto w-full max-w-6xl flex-1 px-6 py-9 sm:px-10 sm:py-12">
      <template v-if="showEditor">
        <div
          v-if="mode === 'create'"
          class="mb-7 flex flex-wrap items-center gap-2"
          :aria-label="$ts('note.templates')"
        >
          <span class="mr-1 text-xs font-medium text-muted">{{ $ts('note.startWith') }}</span>
          <UButton
            v-for="template in noteTemplates"
            :key="template.id"
            type="button"
            size="xs"
            color="neutral"
            :variant="appliedTemplateId === template.id ? 'soft' : 'ghost'"
            :icon="template.icon"
            :label="template.label"
            @click="applyTemplate(template)"
          />
        </div>
        <label
          class="sr-only"
          for="note-title"
        >{{ $ts('note.title') }}</label>
        <input
          id="note-title"
          v-model="form.title"
          required
          maxlength="180"
          class="w-full bg-transparent text-3xl font-semibold tracking-[-0.035em] text-highlighted outline-none placeholder:text-dimmed sm:text-5xl"
          :placeholder="$ts('note.titlePlaceholder')"
          :autofocus="mode === 'create'"
        >
        <div class="mt-7 grid gap-4 border-y border-default py-4 sm:grid-cols-2">
          <UFormField
            :label="$ts('note.path')"
            required
            :hint="$ts('note.pathHint')"
          >
            <UInput
              v-model="form.path"
              required
              class="w-full"
              icon="i-lucide-folder"
              :placeholder="$ts('note.pathPlaceholder')"
              @input="markPathTouched"
            />
          </UFormField>
          <UFormField
            :label="$ts('note.tags')"
            :hint="$ts('note.tagsHint')"
          >
            <UInput
              v-model="tagsText"
              class="w-full"
              icon="i-lucide-tags"
              :placeholder="$ts('note.tagsPlaceholder')"
            />
          </UFormField>
        </div>
      </template>
      <div
        v-else
        class="mb-8 border-b border-default pb-6"
      >
        <h1 class="text-3xl font-semibold tracking-tight text-highlighted sm:text-5xl">
          {{ form.title }}
        </h1>
        <div
          v-if="normalized.tags.length"
          class="mt-4 flex flex-wrap gap-2"
        >
          <UBadge
            v-for="tag in normalized.tags"
            :key="tag"
            color="primary"
            variant="subtle"
          >
            #{{ tag }}
          </UBadge>
        </div>
      </div>

      <div
        class="mt-8"
        :class="workspaceMode === 'split' ? 'grid gap-8 xl:grid-cols-2 xl:divide-x xl:divide-default' : ''"
      >
        <div
          v-if="showEditor"
          class="min-w-0"
          :class="workspaceMode === 'split' ? 'xl:pr-8' : ''"
        >
          <div class="mb-3 flex items-center justify-between">
            <span class="text-xs font-semibold uppercase tracking-[0.12em] text-muted">{{ $ts('note.richText') }}</span>
            <span class="text-xs text-dimmed">{{ $ts(autosave ? 'note.autosaveShortcut' : 'note.saveShortcut') }}</span>
          </div>
          <NoteRichTextEditor
            v-model="form.content"
          />
        </div>
        <div
          v-if="showPreview"
          class="min-w-0"
          :class="workspaceMode === 'split' ? 'xl:pl-8' : ''"
        >
          <p
            v-if="workspaceMode === 'split'"
            class="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-muted"
          >
            {{ $ts('note.preview') }}
          </p>
          <NotePreview
            :markdown="form.content"
            :notes="notes ?? []"
            :assets="assets ?? []"
            :source-path="normalized.path"
          />
        </div>
      </div>
    </div>
  </form>
</template>
