<script setup lang="ts">
const { $ts } = useI18n()
</script>

<template>
  <NuxtLink
    to="/"
    class="group flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
  >
    <span class="grid size-9 place-items-center rounded-xl bg-primary text-inverted shadow-sm shadow-primary/20">
      <UIcon
        name="i-lucide-vault"
        class="size-5"
      />
    </span>
    <span>
      <span class="block text-sm font-semibold tracking-tight text-highlighted">Vautext Brain</span>
      <span class="block text-xs text-muted">{{ $ts('brand.subtitle') }}</span>
    </span>
  </NuxtLink>
</template>
