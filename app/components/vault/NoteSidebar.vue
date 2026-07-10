<script setup lang="ts">
import type { NoteSummary } from '~/composables/useNotes'
import VaultBrand from './VaultBrand.vue'
import VaultTreeNode from './VaultTreeNode.vue'
import { buildNoteTree } from '~/utils/note-tree'

const props = defineProps<{ notes: readonly NoteSummary[], activeId?: string, loading: boolean, error?: string }>()
const emit = defineEmits<{ close: [], retry: [] }>()
const colorMode = useColorMode()
const { query, results, loading: searchLoading, error: searchError, search } = useVaultSearch()
const expandedPaths = useState<string[]>('vault-expanded-folders', () => [])
const tree = computed(() => buildNoteTree(props.notes))
const searching = computed(() => query.value.trim().length > 0)

function toggleFolder(path: string) {
  expandedPaths.value = expandedPaths.value.includes(path)
    ? expandedPaths.value.filter(item => item !== path)
    : [...expandedPaths.value, path]
}

function toggleColorMode() {
  colorMode.preference = colorMode.value === 'dark' ? 'light' : 'dark'
}
</script>

<template>
  <aside class="flex h-full min-h-0 flex-col bg-elevated/60">
    <div class="flex items-center justify-between px-5 py-5">
      <VaultBrand />
      <UButton
        color="neutral"
        variant="ghost"
        size="sm"
        :aria-label="`Use ${colorMode.value === 'dark' ? 'light' : 'dark'} mode`"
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

    <div class="px-4 pb-3">
      <UButton
        to="/notes/new"
        block
        icon="i-lucide-plus"
        label="New note"
        @click="emit('close')"
      />
      <UInput
        v-model="query"
        class="mt-3 w-full"
        icon="i-lucide-search"
        placeholder="Search notes…"
        aria-label="Search notes"
      />
    </div>

    <nav
      aria-label="Notes"
      class="min-h-0 flex-1 overflow-y-auto px-3 pb-5"
    >
      <p class="px-2 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
        {{ searching ? 'Search results' : 'Files' }}
      </p>
      <div
        v-if="loading"
        class="space-y-2 px-2"
        aria-label="Loading notes"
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
        title="Could not load notes"
        :description="error || searchError"
      >
        <template #actions>
          <UButton
            size="xs"
            color="error"
            variant="soft"
            label="Retry"
            @click="error ? emit('retry') : search()"
          />
        </template>
      </UAlert>
      <div
        v-else-if="searching && searchLoading"
        class="space-y-2 px-2"
        aria-label="Searching notes"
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
          No matching notes
        </p>
        <p class="mt-1 text-xs text-muted">
          Search titles, paths, tags, and note content.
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
              <span class="truncate text-sm font-medium text-highlighted">{{ result.title || 'Untitled' }}</span>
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
        Your vault is empty. Create a note to begin.
      </div>
      <ul
        v-else
        class="space-y-0.5"
      >
        <VaultTreeNode
          v-for="node in tree"
          :key="node.type === 'folder' ? node.path : node.note.id"
          :node="node"
          :active-id="activeId"
          :expanded-paths="expandedPaths"
          @toggle="toggleFolder"
          @select="emit('close')"
        />
      </ul>
    </nav>
  </aside>
</template>
