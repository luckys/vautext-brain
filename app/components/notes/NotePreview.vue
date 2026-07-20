<script setup lang="ts">
import type { MDCParseOptions } from '@nuxtjs/mdc'
import type { AssetSummary } from '#shared/contracts/assets'
import type { NoteSummary } from '#shared/contracts/notes'
import MermaidCodeBlock from './MermaidCodeBlock.vue'
import { convertMarkdownForPreview } from '~/utils/note-preview'

const props = defineProps<{ markdown: string, notes: readonly NoteSummary[], assets: readonly AssetSummary[], sourcePath?: string }>()
const previewMarkdown = computed(() => convertMarkdownForPreview(props.markdown, props.notes, props.assets, props.sourcePath))
const previewComponents = { pre: MermaidCodeBlock }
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
    partial
    :parser-options="parserOptions"
  >
    <template #default="{ body, data }">
      <MDCRenderer
        v-if="body"
        :body="body"
        :data="data"
        :components="previewComponents"
        tag="article"
        class="note-preview min-h-[50vh] min-w-0"
      />
    </template>
  </MDC>
</template>
