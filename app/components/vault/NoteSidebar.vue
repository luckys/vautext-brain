<script setup lang="ts">
import type { TreeItem } from '@nuxt/ui'
import type { NoteSummary } from '~/composables/useNotes'
import type { NoteTreeNode } from '~/utils/note-tree'
import LanguageSelector from './LanguageSelector.vue'
import VaultBrand from './VaultBrand.vue'
import { buildNoteTree } from '~/utils/note-tree'

interface VaultTreeFolderItem extends TreeItem {
  key: string
  type: 'folder'
  path: string
  slot?: never
  children: VaultTreeItem[]
}

interface VaultTreeNoteItem extends TreeItem {
  key: string
  type: 'note'
  path: string
  noteId: string
  note: NoteSummary
  slot?: never
  children?: never
}

type VaultTreeItem = VaultTreeFolderItem | VaultTreeNoteItem

const props = defineProps<{ notes: readonly NoteSummary[], activeId?: string, loading: boolean, error?: string }>()
const emit = defineEmits<{
  close: []
  retry: []
  sync: []
  quickSwitch: []
  commandPalette: []
  importNotes: []
  folderSync: []
  deleteTarget: [target: { kind: 'note' | 'folder', path: string, notes: NoteSummary[] }]
}>()
const colorMode = useColorMode()
const { $ts } = useI18n()
const { query, results, loading: searchLoading, error: searchError, search } = useVaultSearch()
const expandedPaths = useState<string[]>('vault-expanded-folders', () => [])
const importReady = shallowRef(false)
const treeElements = { root: 'ul', link: 'div' } as const
const tree = computed(() => buildNoteTree(props.notes).map(toTreeItem))
const searching = computed(() => query.value.trim().length > 0)
const selectedTreeItem = computed(() => props.activeId ? findNoteItem(tree.value, props.activeId) : undefined)

function toTreeItem(node: NoteTreeNode): VaultTreeItem {
  if (node.type === 'folder') {
    return {
      key: node.path,
      type: 'folder',
      path: node.path,
      label: node.name,
      children: node.children.map(toTreeItem)
    }
  }

  return {
    key: `note:${node.note.id}`,
    type: 'note',
    path: node.note.path,
    noteId: node.note.id,
    note: node.note,
    label: node.name,
    icon: 'i-lucide-file-text'
  }
}

function notesFromTree(item: VaultTreeItem): NoteSummary[] {
  if (item.type === 'note') return [item.note]
  return item.children.flatMap(notesFromTree)
}

function requestDelete(item: VaultTreeItem) {
  emit('deleteTarget', {
    kind: item.type,
    path: item.path,
    notes: notesFromTree(item)
  })
}

function findNoteItem(items: readonly VaultTreeItem[], noteId: string): VaultTreeItem | undefined {
  for (const item of items) {
    if (item.noteId === noteId) return item
    const match = item.children && findNoteItem(item.children, noteId)
    if (match) return match
  }
}

function findAncestorPaths(items: readonly VaultTreeItem[], noteId: string, ancestors: string[] = []): string[] | undefined {
  for (const item of items) {
    if (item.noteId === noteId) return ancestors
    if (item.type === 'folder' && item.children) {
      const match = findAncestorPaths(item.children, noteId, [...ancestors, item.path])
      if (match) return match
    }
  }
}

function getTreeKey(item: VaultTreeItem) {
  return item.key
}

function onTreeSelect(event: { preventDefault: () => void }, item: VaultTreeItem) {
  if (item.type === 'folder') {
    event.preventDefault()
    return
  }
  if (!item.noteId) return
  emit('close')
  void navigateTo(`/notes/${item.noteId}`)
}

function toggleColorMode() {
  colorMode.preference = colorMode.value === 'dark' ? 'light' : 'dark'
}

watch([() => props.activeId, tree], ([activeId, items]) => {
  if (!activeId) return
  const ancestors = findAncestorPaths(items, activeId)
  if (ancestors) expandedPaths.value = [...new Set([...expandedPaths.value, ...ancestors])]
}, { immediate: true })

onMounted(() => {
  importReady.value = true
})
</script>

<template>
  <aside class="flex h-full min-h-0 flex-col bg-elevated/60">
    <div class="flex items-center justify-between px-5 py-5">
      <VaultBrand />
      <div class="flex items-center gap-1">
        <UButton
          icon="i-lucide-command"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="$ts('sidebar.commands')"
          @click="emit('commandPalette')"
        />
        <UButton
          icon="i-lucide-search"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="$ts('sidebar.switcher')"
          @click="emit('quickSwitch')"
        />
        <UButton
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="$ts(colorMode.value === 'dark' ? 'sidebar.useLight' : 'sidebar.useDark')"
          @click="toggleColorMode"
        >
          <UIcon
            v-if="colorMode.value === 'dark'"
            name="i-lucide-sun"
            class="size-4"
          />
          <UIcon
            v-else
            name="i-lucide-moon"
            class="size-4"
          />
        </UButton>
      </div>
    </div>

    <div class="px-4 pb-3">
      <UButton
        to="/notes/new"
        block
        icon="i-lucide-plus"
        :label="$ts('sidebar.new')"
        @click="emit('close')"
      />
      <UButton
        class="mt-2"
        block
        color="neutral"
        variant="soft"
        icon="i-lucide-folder-input"
        :label="$ts('sidebar.import')"
        :disabled="!importReady || loading || Boolean(error)"
        @click="emit('importNotes')"
      />
      <UInput
        v-model="query"
        class="mt-3 w-full"
        icon="i-lucide-search"
        :placeholder="$ts('sidebar.searchPlaceholder')"
        :aria-label="$ts('sidebar.searchLabel')"
      />
    </div>

    <nav
      :aria-label="$ts('sidebar.notes')"
      class="min-h-0 flex-1 overflow-y-auto px-3 pb-5"
    >
      <p class="px-2 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
        {{ $ts(searching ? 'sidebar.results' : 'sidebar.files') }}
      </p>
      <div
        v-if="loading"
        class="space-y-2 px-2"
        :aria-label="$ts('sidebar.loading')"
      >
        <USkeleton
          v-for="index in 4"
          :key="index"
          class="h-16 rounded-lg"
        />
      </div>
      <UAlert
        v-else-if="error || searchError"
        color="error"
        variant="subtle"
        :title="$ts('sidebar.loadError')"
        :description="error || searchError"
      >
        <template #actions>
          <UButton
            size="xs"
            color="error"
            variant="soft"
            :label="$ts('common.retry')"
            @click="error ? emit('retry') : search()"
          />
        </template>
      </UAlert>
      <div
        v-else-if="searching && searchLoading"
        class="space-y-2 px-2"
        :aria-label="$ts('sidebar.searching')"
      >
        <USkeleton
          v-for="index in 3"
          :key="index"
          class="h-20 rounded-lg"
        />
      </div>
      <div
        v-else-if="searching && !results.length"
        class="px-3 py-8 text-center"
      >
        <UIcon
          name="i-lucide-file-search"
          class="mx-auto mb-2 size-6 text-dimmed"
        />
        <p class="text-sm font-medium text-toned">
          {{ $ts('sidebar.noMatches') }}
        </p>
        <p class="mt-1 text-xs text-muted">
          {{ $ts('sidebar.searchHint') }}
        </p>
      </div>
      <ul
        v-else-if="searching"
        class="space-y-1"
      >
        <li
          v-for="result in results"
          :key="result.id"
        >
          <NuxtLink
            :to="`/notes/${result.id}`"
            class="block rounded-lg border px-3 py-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-primary"
            :class="result.id === activeId ? 'border-primary/25 bg-primary/10' : 'border-transparent hover:bg-muted/70'"
            @click="emit('close')"
          >
            <span class="flex items-start justify-between gap-2">
              <span class="truncate text-sm font-medium text-highlighted">{{ result.title || $ts('common.untitled') }}</span>
            </span>
            <span class="mt-1 block truncate font-mono text-[11px] text-muted">{{ result.path }}</span>
            <span class="mt-1 line-clamp-2 text-xs leading-5 text-dimmed">{{ result.snippet }}</span>
          </NuxtLink>
        </li>
      </ul>
      <div
        v-else-if="!tree.length"
        class="px-3 py-8 text-center text-sm text-muted"
      >
        {{ $ts('sidebar.empty') }}
      </div>
      <UTree
        v-else
        v-model:expanded="expandedPaths"
        :model-value="selectedTreeItem"
        :items="tree"
        :get-key="getTreeKey"
        :as="treeElements"
        size="sm"
        expanded-icon="i-lucide-folder-open"
        collapsed-icon="i-lucide-folder"
        trailing-icon="i-lucide-chevron-down"
        :ui="{
          root: 'space-y-0.5',
          link: 'cursor-pointer text-toned',
          linkLeadingIcon: 'text-muted',
          linkTrailingIcon: 'text-dimmed'
        }"
        @select="onTreeSelect"
      >
        <template #item-trailing="{ item, expanded }">
          <template v-if="item.type === 'folder'">
            <UButton
              :to="{ path: '/notes/new', query: { folder: item.path } }"
              icon="i-lucide-file-plus-2"
              size="xs"
              color="neutral"
              variant="ghost"
              class="opacity-60 group-hover:opacity-100"
              :aria-label="$ts('sidebar.createIn', { path: item.path })"
              @click.stop="emit('close')"
            />
            <UButton
              icon="i-lucide-trash-2"
              size="xs"
              color="error"
              variant="ghost"
              class="opacity-60 group-hover:opacity-100"
              :aria-label="$ts('sidebar.deleteFolder', { path: item.path })"
              @click.stop="requestDelete(item)"
            />
            <UIcon
              name="i-lucide-chevron-down"
              class="size-4 shrink-0 text-dimmed transition-transform duration-200"
              :class="expanded ? 'rotate-180' : ''"
            />
          </template>
          <UButton
            v-else
            icon="i-lucide-trash-2"
            size="xs"
            color="error"
            variant="ghost"
            class="opacity-60 group-hover:opacity-100"
            :aria-label="$ts('sidebar.deleteNote', { title: item.note.title })"
            @click.stop="requestDelete(item)"
          />
        </template>
      </UTree>
    </nav>
    <div class="border-t border-default p-3">
      <UButton
        block
        color="neutral"
        variant="ghost"
        icon="i-lucide-refresh-cw"
        :label="$ts('sidebar.sync')"
        :loading="loading"
        :disabled="loading"
        class="justify-start"
        @click="emit('sync')"
      />
      <UButton
        block
        color="neutral"
        variant="ghost"
        icon="i-lucide-folder-sync"
        :label="$ts('folderSync.sidebar')"
        class="justify-start"
        @click="emit('folderSync')"
      />
      <UButton
        to="/tags"
        block
        color="neutral"
        variant="ghost"
        icon="i-lucide-tags"
        :label="$ts('sidebar.tags')"
        class="justify-start"
        @click="emit('close')"
      />
      <UButton
        to="/graph"
        block
        color="neutral"
        variant="ghost"
        icon="i-lucide-orbit"
        :label="$ts('sidebar.graph')"
        class="justify-start"
        @click="emit('close')"
      />
      <UButton
        to="/trash"
        block
        color="neutral"
        variant="ghost"
        icon="i-lucide-trash-2"
        :label="$ts('sidebar.trash')"
        class="justify-start"
        @click="emit('close')"
      />
      <div class="mt-2 border-t border-default pt-2">
        <LanguageSelector />
      </div>
    </div>
  </aside>
</template>
