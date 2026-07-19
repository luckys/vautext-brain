<script setup lang="ts">
import { en, es } from '@nuxt/ui/locale'

const { locale } = useI18nLocale()
const { $ts, $getLocales } = useI18n()
const uiLocale = computed(() => locale.value === 'es' ? es : en)
const direction = computed(() => $getLocales().find(item => item.code === locale.value)?.dir ?? 'ltr')

useHead({
  meta: [
    { name: 'viewport', content: 'width=device-width, initial-scale=1' }
  ],
  link: [
    { rel: 'icon', href: '/icon.svg', type: 'image/svg+xml' }
  ],
  htmlAttrs: { lang: () => locale.value, dir: () => direction.value }
})

const title = 'Vautext Brain'
const description = computed(() => $ts('seo.description'))

useSeoMeta({
  title,
  description: () => description.value,
  ogTitle: title,
  ogDescription: () => description.value,
  twitterCard: 'summary'
})
</script>

<template>
  <UApp :locale="uiLocale">
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
