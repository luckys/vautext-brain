<script setup lang="ts">
const { locale, setLocale } = useI18nLocale()
const { $ts, $getLocales } = useI18n()

const items = computed(() => $getLocales().map(item => ({ label: item.displayName, value: item.code })))

async function selectLanguage(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  if (!value || value === locale.value) return
  setLocale(value)
  await nextTick()
  window.location.reload()
}
</script>

<template>
  <label class="relative inline-flex w-32 items-center">
    <UIcon
      name="i-lucide-languages"
      class="pointer-events-none absolute left-2.5 size-4 text-muted"
    />
    <select
      :value="locale ?? undefined"
      class="h-8 w-full appearance-none rounded-md bg-transparent py-1 pl-8 pr-7 text-xs font-medium text-highlighted outline-none transition hover:bg-elevated focus-visible:ring-2 focus-visible:ring-primary"
      :aria-label="$ts('language.label')"
      @change="selectLanguage"
    >
      <option
        v-for="item in items"
        :key="item.value"
        :value="item.value"
        class="bg-default text-default"
      >
        {{ item.label }}
      </option>
    </select>
    <UIcon
      name="i-lucide-chevron-down"
      class="pointer-events-none absolute right-2 size-3.5 text-muted"
    />
  </label>
</template>
