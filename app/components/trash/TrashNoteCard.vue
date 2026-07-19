<script setup lang="ts">
import type { TrashedNoteSummary } from '#shared/contracts/notes'

const props = defineProps<{ item: TrashedNoteSummary, action?: 'restore' | 'purge' }>()
defineEmits<{ restore: [], purge: [] }>()
const { $ts, $td } = useI18n()

const deletedLabel = computed(() => $td(new Date(props.item.deletedAt), {
  dateStyle: 'medium',
  timeStyle: 'short'
}))
</script>

<template>
  <article class="flex flex-col gap-5 rounded-xl border border-default bg-elevated/40 p-5 sm:flex-row sm:items-center">
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2">
        <UIcon
          name="i-lucide-file-clock"
          class="size-5 shrink-0 text-muted"
        />
        <h2 class="truncate font-medium text-highlighted">
          {{ item.title }}
        </h2>
      </div>
      <p class="mt-2 truncate font-mono text-xs text-muted">
        {{ item.path }}
      </p>
      <p class="mt-1 text-xs text-dimmed">
        {{ $ts('trash.deletedAt', { date: deletedLabel }) }}
      </p>
    </div>
    <div class="flex shrink-0 items-center gap-2">
      <UButton
        icon="i-lucide-rotate-ccw"
        color="neutral"
        variant="outline"
        :label="$ts('trash.restore')"
        :loading="action === 'restore'"
        :disabled="Boolean(action)"
        @click="$emit('restore')"
      />
      <UButton
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :aria-label="$ts('trash.delete')"
        :disabled="Boolean(action)"
        @click="$emit('purge')"
      />
    </div>
  </article>
</template>
