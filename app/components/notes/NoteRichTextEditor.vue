<script setup lang="ts">
import { joinMarkdownFrontmatter, splitMarkdownFrontmatter } from '~/utils/markdown-frontmatter'
import { noteBubbleToolbarItems, noteSuggestionItems, noteToolbarItems } from '~/utils/note-editor-items'

const markdown = defineModel<string>({ required: true })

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
</script>

<template>
  <div class="overflow-visible rounded-xl border border-default bg-elevated/20">
    <div
      v-if="markdownParts.frontmatter"
      class="flex items-center gap-2 border-b border-default px-4 py-2 text-xs text-muted"
    >
      <UIcon
        name="i-lucide-shield-check"
        class="size-4 text-primary"
      />
      YAML frontmatter is preserved outside the rich-text editor.
    </div>

    <UEditor
      v-slot="{ editor }"
      v-model="editableBody"
      content-type="markdown"
      :editor-props="editorProps"
      :starter-kit="{ link: { openOnClick: false } }"
      placeholder="Write, or type '/' for commands…"
      class="min-h-[55vh] w-full"
      :ui="{
        root: 'relative',
        base: 'min-h-[48vh] px-5 py-6 focus:outline-none sm:px-8',
        content: 'mx-auto max-w-3xl'
      }"
    >
      <div class="sticky top-16 z-10 overflow-x-auto border-b border-default bg-default/95 px-2 py-1.5 backdrop-blur-lg">
        <UEditorToolbar
          :editor="editor"
          :items="noteToolbarItems"
          class="min-w-max"
        />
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
