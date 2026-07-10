<script setup lang="ts">
export type WorkspaceMode = 'read' | 'edit' | 'split'

const mode = defineModel<WorkspaceMode>({ required: true })
const items: { label: string, value: WorkspaceMode, icon: string }[] = [
  { label: 'Read', value: 'read', icon: 'i-lucide-book-open' },
  { label: 'Edit', value: 'edit', icon: 'i-lucide-pencil' },
  { label: 'Split', value: 'split', icon: 'i-lucide-columns-2' }
]
</script>

<template>
  <div
    class="flex rounded-lg bg-elevated p-1"
    role="group"
    aria-label="Workspace mode"
  >
    <UButton
      v-for="item in items"
      :key="item.value"
      size="xs"
      color="neutral"
      :variant="mode === item.value ? 'solid' : 'ghost'"
      :icon="item.icon"
      :label="item.label"
      @click="mode = item.value"
    />
  </div>
</template>
