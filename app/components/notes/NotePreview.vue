<script setup lang="ts">
import type { MDCParseOptions } from '@nuxtjs/mdc'
import type { AssetSummary } from '#shared/contracts/assets'
import type { NoteSummary } from '#shared/contracts/notes'
import { convertMarkdownForPreview } from '~/utils/note-preview'

const props = defineProps<{ markdown: string, notes: readonly NoteSummary[], assets: readonly AssetSummary[], sourcePath?: string }>()
const previewMarkdown = computed(() => convertMarkdownForPreview(props.markdown, props.notes, props.assets, props.sourcePath))
const parserOptions = {
  remark: {
    plugins: {
      'remark-mdc': false
    }
  },
  rehype: {
    options: {
      allowDangerousHtml: false
    },
    plugins: {
      'rehype-raw': false
    }
  }
} satisfies MDCParseOptions
</script>

<template>
  <MDC
    :value="previewMarkdown"
    tag="article"
    partial
    :parser-options="parserOptions"
    class="note-preview min-h-[50vh] min-w-0"
  />
</template>
