<script setup lang="ts">
export type WorkspaceMode = 'read' | 'edit' | 'split'

const mode = defineModel<WorkspaceMode>({ required: true })
const { $ts } = useI18n()
const items = computed<{ label: string, value: WorkspaceMode, icon: string }[]>(() => [
  { label: $ts('note.read'), value: 'read', icon: 'i-lucide-book-open' },
  { label: $ts('note.edit'), value: 'edit', icon: 'i-lucide-pencil' },
  { label: $ts('note.split'), value: 'split', icon: 'i-lucide-columns-2' }
])
</script>

<template>
  <div
    class="flex rounded-lg bg-elevated p-1"
    role="group"
    :aria-label="$ts('note.workspaceMode')"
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
