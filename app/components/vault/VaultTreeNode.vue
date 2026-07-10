<script setup lang="ts">
import type { NoteTreeNode } from '~/utils/note-tree'

const props = defineProps<{ node: NoteTreeNode, activeId?: string, expandedPaths: readonly string[] }>()
const emit = defineEmits<{ toggle: [path: string], select: [] }>()
const expanded = computed(() => props.node.type === 'folder' && props.expandedPaths.includes(props.node.path))
</script>

<template>
  <li>
    <template v-if="node.type === 'folder'">
      <div class="group/folder flex items-center rounded-md hover:bg-muted">
        <button
          type="button"
          class="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left text-sm text-toned focus-visible:outline-2 focus-visible:outline-primary"
          :aria-expanded="expanded"
          @click="emit('toggle', node.path)"
        >
          <UIcon
            :name="expanded ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
            class="size-3.5 shrink-0 text-dimmed"
          />
          <UIcon
            :name="expanded ? 'i-lucide-folder-open' : 'i-lucide-folder'"
            class="size-4 shrink-0 text-muted"
          />
          <span class="truncate">{{ node.name }}</span>
        </button>
        <UButton
          :to="{ path: '/notes/new', query: { folder: node.path } }"
          icon="i-lucide-file-plus-2"
          size="xs"
          color="neutral"
          variant="ghost"
          class="mr-1 opacity-60 group-hover/folder:opacity-100"
          :aria-label="`Create note in ${node.path}`"
          @click="emit('select')"
        />
      </div>
      <ul
        v-if="expanded"
        class="ml-3 border-l border-default pl-2"
      >
        <VaultTreeNode
          v-for="child in node.children"
          :key="child.type === 'folder' ? child.path : child.note.id"
          :node="child"
          :active-id="activeId"
          :expanded-paths="expandedPaths"
          @toggle="emit('toggle', $event)"
          @select="emit('select')"
        />
      </ul>
    </template>
    <NuxtLink
      v-else
      :to="`/notes/${node.note.id}`"
      class="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-primary"
      :class="node.note.id === activeId ? 'bg-primary/10 font-medium text-primary' : 'text-toned hover:bg-muted'"
      @click="emit('select')"
    >
      <UIcon
        name="i-lucide-file-text"
        class="size-4 shrink-0"
      />
      <span class="truncate">{{ node.name }}</span>
    </NuxtLink>
  </li>
</template>
