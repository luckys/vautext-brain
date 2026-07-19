<script setup lang="ts">
import NoteAttachmentButton from './NoteAttachmentButton.vue'
import { availableAttachmentPath } from '~/utils/attachment-path'
import { joinMarkdownFrontmatter, splitMarkdownFrontmatter } from '~/utils/markdown-frontmatter'
import { createNoteBubbleToolbarItems, createNoteSuggestionItems, createNoteToolbarItems } from '~/utils/note-editor-items'

const markdown = defineModel<string>({ required: true })
const { $ts } = useI18n()
const translate = (key: string) => $ts(key)
const noteToolbarItems = computed(() => createNoteToolbarItems(translate))
const noteBubbleToolbarItems = computed(() => createNoteBubbleToolbarItems(translate))
const noteSuggestionItems = computed(() => createNoteSuggestionItems(translate))

interface EditorCommandChain {
  focus: () => EditorCommandChain
  insertContentAt: (position: number, content: string) => EditorCommandChain
  run: () => boolean
}

interface VaultEditor {
  state: { selection: { from: number } }
  view: { posAtCoords: (coordinates: { left: number, top: number }) => { pos: number } | null }
  chain: () => EditorCommandChain
}

const toast = useToast()
const { assets, fetchAssets, uploadAsset } = useAssets()
const uploading = shallowRef(false)
const draggingFiles = shallowRef(false)
const editorComponent = useTemplateRef<{ editor?: VaultEditor }>('editorComponent')

const markdownParts = computed(() => splitMarkdownFrontmatter(markdown.value))
const editableBody = computed({
  get: () => markdownParts.value.body,
  set: body => markdown.value = joinMarkdownFrontmatter(markdownParts.value.frontmatter, body)
})
const editorProps = {
  attributes: {
    'aria-label': 'Markdown',
    'spellcheck': 'true'
  }
}

function uploadErrorMessage(error: unknown) {
  if (error && typeof error === 'object') {
    const candidate = error as { data?: { message?: string }, message?: string }
    return candidate.data?.message || candidate.message || $ts('attachments.uploadFailed')
  }
  return $ts('attachments.uploadFailed')
}

async function attachFiles(editor: VaultEditor, files: readonly File[], position = editor.state.selection.from) {
  if (!files.length || uploading.value) return
  uploading.value = true
  await fetchAssets()
  const unavailablePaths = new Set((assets.value ?? []).map(asset => asset.path))
  const uploadedPaths: string[] = []

  try {
    for (const file of files) {
      const path = availableAttachmentPath(file.name, unavailablePaths)
      await uploadAsset(path, file)
      unavailablePaths.add(path)
      uploadedPaths.push(path)
    }
    insertEmbeds(editor, uploadedPaths, position)
    toast.add({
      title: uploadedPaths.length === 1 ? $ts('attachments.added') : $ts('attachments.addedMany', { count: uploadedPaths.length }),
      description: uploadedPaths.join(', '),
      icon: 'i-lucide-paperclip',
      color: 'success'
    })
  } catch (error) {
    insertEmbeds(editor, uploadedPaths, position)
    toast.add({
      title: uploadedPaths.length ? $ts('attachments.partial') : $ts('attachments.failed'),
      description: uploadErrorMessage(error),
      icon: 'i-lucide-circle-alert',
      color: 'error'
    })
  } finally {
    uploading.value = false
  }
}

function insertEmbeds(editor: VaultEditor, paths: readonly string[], position: number) {
  if (!paths.length) return
  const embeds = paths.map(path => `![[${path}]]`).join('\n\n')
  editor.chain().focus().insertContentAt(position, embeds).run()
}

function onPaste(event: ClipboardEvent) {
  const editor = editorComponent.value?.editor
  const files = [...(event.clipboardData?.files ?? [])]
  if (!editor || !files.length) return
  event.preventDefault()
  void attachFiles(editor, files)
}

function onDrop(event: DragEvent, moved: boolean) {
  const editor = editorComponent.value?.editor
  const files = [...(event.dataTransfer?.files ?? [])]
  draggingFiles.value = false
  if (!editor || !files.length || moved) return
  event.preventDefault()
  const position = editor.view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos
  void attachFiles(editor, files, position)
}
</script>

<template>
  <div
    class="relative overflow-visible rounded-xl border bg-elevated/20 transition-colors"
    :class="draggingFiles ? 'border-primary ring-2 ring-primary/20' : 'border-default'"
    @dragenter="draggingFiles = true"
    @dragleave.self="draggingFiles = false"
  >
    <div
      v-if="draggingFiles"
      class="pointer-events-none absolute inset-3 z-30 grid place-items-center rounded-lg border-2 border-dashed border-primary bg-default/90 text-sm font-medium text-primary backdrop-blur-sm"
    >
      {{ $ts('attachments.drop') }}
    </div>
    <div
      v-if="markdownParts.frontmatter"
      class="flex items-center gap-2 border-b border-default px-4 py-2 text-xs text-muted"
    >
      <UIcon
        name="i-lucide-shield-check"
        class="size-4 text-primary"
      />
      {{ $ts('attachments.frontmatter') }}
    </div>

    <UEditor
      ref="editorComponent"
      v-slot="{ editor }"
      v-model="editableBody"
      content-type="markdown"
      :editor-props="editorProps"
      :starter-kit="{ link: { openOnClick: false } }"
      :on-paste="onPaste"
      :on-drop="(event, _slice, moved) => onDrop(event, moved)"
      :placeholder="$ts('note.writePlaceholder')"
      class="min-h-[55vh] w-full"
      :ui="{
        root: 'relative',
        base: 'min-h-[48vh] px-5 py-6 focus:outline-none sm:px-8',
        content: 'mx-auto max-w-3xl'
      }"
    >
      <div class="sticky top-16 z-10 overflow-x-auto border-b border-default bg-default/95 px-2 py-1.5 backdrop-blur-lg">
        <div class="flex min-w-max items-center gap-1">
          <UEditorToolbar
            :editor="editor"
            :items="noteToolbarItems"
          />
          <NoteAttachmentButton
            :uploading="uploading"
            @select="attachFiles(editor, $event)"
          />
        </div>
      </div>

      <UEditorToolbar
        :editor="editor"
        :items="noteBubbleToolbarItems"
        layout="bubble"
        class="relative z-50 shadow-lg"
        :options="{
          placement: 'top',
          offset: 8,
          flip: { padding: 8 },
          shift: { padding: 8 }
        }"
      />

      <UEditorSuggestionMenu
        :editor="editor"
        :items="noteSuggestionItems"
      />

      <UEditorDragHandle
        :editor="editor"
        icon="i-lucide-grip-vertical"
      />
    </UEditor>
  </div>
</template>
