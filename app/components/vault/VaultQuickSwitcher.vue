<script setup lang="ts">
import type { CommandPaletteGroup } from '@nuxt/ui'
import type { NoteSummary } from '~/composables/useNotes'

const props = defineProps<{ notes: readonly NoteSummary[], activeId?: string, loading?: boolean }>()
const open = defineModel<boolean>('open', { default: false })
const searchTerm = shallowRef('')

const groups = computed<CommandPaletteGroup[]>(() => [
  {
    id: 'actions',
    label: 'Actions',
    items: [
      {
        label: 'Create new note',
        description: 'Start a blank Markdown note',
        icon: 'i-lucide-file-plus-2',
        onSelect: () => openRoute('/notes/new')
      }
    ]
  },
  {
    id: 'notes',
    label: `Notes (${props.notes.length})`,
    items: props.notes.map(note => ({
      label: note.title || 'Untitled',
      description: note.path,
      keywords: note.tags.join(' '),
      icon: 'i-lucide-file-text',
      active: note.id === props.activeId,
      onSelect: () => openRoute(`/notes/${note.id}`)
    }))
  }
])

function openRoute(to: string) {
  open.value = false
  searchTerm.value = ''
  void navigateTo(to)
}

defineShortcuts({
  meta_o: {
    usingInput: true,
    handler: () => {
      open.value = true
    }
  }
})

watch(open, (value) => {
  if (!value) searchTerm.value = ''
})
</script>

<template>
  <UModal
    v-model:open="open"
    :ui="{ content: 'sm:max-w-2xl overflow-hidden' }"
  >
    <template #content>
      <UCommandPalette
        v-model:search-term="searchTerm"
        :groups="groups"
        :loading="loading"
        placeholder="Open a note…"
        close
        class="h-[min(32rem,72dvh)]"
        :fuse="{
          fuseOptions: {
            ignoreLocation: true,
            threshold: 0.25,
            keys: ['label', 'description', 'keywords']
          },
          resultLimit: 20,
          matchAllWhenSearchEmpty: true
        }"
        @update:open="open = $event"
      >
        <template #empty>
          <div class="flex flex-col items-center gap-2 py-10">
            <UIcon
              name="i-lucide-file-search"
              class="size-6 text-dimmed"
            />
            <p>No matching notes.</p>
          </div>
        </template>
        <template #footer>
          <div class="flex items-center justify-between gap-4 px-2 py-1 text-xs text-muted">
            <span class="flex items-center gap-1.5">
              <UKbd value="arrowup" />
              <UKbd value="arrowdown" />
              Navigate
            </span>
            <span class="flex items-center gap-1.5">
              <UKbd value="enter" /> Open
              <UKbd value="escape" /> Close
            </span>
          </div>
        </template>
      </UCommandPalette>
    </template>
  </UModal>
</template>
