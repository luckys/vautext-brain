<script setup lang="ts">
import type { CommandPaletteGroup } from '@nuxt/ui'
import type { NoteSummary } from '~/composables/useNotes'

const props = defineProps<{ notes: readonly NoteSummary[], activeId?: string, loading?: boolean }>()
const { $ts } = useI18n()
const open = defineModel<boolean>('open', { default: false })
const searchTerm = shallowRef('')

const groups = computed<CommandPaletteGroup[]>(() => [
  {
    id: 'actions',
    label: $ts('switcher.actions'),
    items: [
      {
        label: $ts('palette.create'),
        description: $ts('palette.createDescription'),
        icon: 'i-lucide-file-plus-2',
        onSelect: () => openRoute('/notes/new')
      }
    ]
  },
  {
    id: 'notes',
    label: `${$ts('palette.notes')} (${props.notes.length})`,
    items: props.notes.map(note => ({
      label: note.title || $ts('common.untitled'),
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
        :placeholder="$ts('switcher.placeholder')"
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
            <p>{{ $ts('switcher.empty') }}</p>
          </div>
        </template>
        <template #footer>
          <div class="flex items-center justify-between gap-4 px-2 py-1 text-xs text-muted">
            <span class="flex items-center gap-1.5">
              <UKbd value="arrowup" />
              <UKbd value="arrowdown" />
              {{ $ts('common.navigate') }}
            </span>
            <span class="flex items-center gap-1.5">
              <UKbd value="enter" /> {{ $ts('common.open') }}
              <UKbd value="escape" /> {{ $ts('common.close') }}
            </span>
          </div>
        </template>
      </UCommandPalette>
    </template>
  </UModal>
</template>
