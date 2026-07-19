<script setup lang="ts">
defineProps<{ title: string, description: string, icon: string, loading?: boolean }>()
defineEmits<{ retry: [] }>()
const { $ts } = useI18n()
</script>

<template>
  <div class="grid min-h-full place-items-center px-6 py-24">
    <div class="max-w-sm text-center">
      <USkeleton
        v-if="loading"
        class="mx-auto mb-5 size-12 rounded-xl"
      />
      <span
        v-else
        class="mx-auto mb-5 grid size-12 place-items-center rounded-xl bg-elevated"
      ><UIcon
        :name="icon"
        class="size-6 text-muted"
      /></span>
      <h1 class="text-xl font-semibold text-highlighted">
        {{ title }}
      </h1>
      <p class="mt-2 text-sm leading-6 text-muted">
        {{ description }}
      </p>
      <UButton
        v-if="!loading"
        class="mt-5"
        :label="$ts('note.tryAgain')"
        color="neutral"
        variant="outline"
        @click="$emit('retry')"
      />
    </div>
  </div>
</template>
