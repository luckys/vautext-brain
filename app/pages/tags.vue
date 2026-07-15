<script setup lang="ts">
import VaultTagExplorer from '~/components/tags/VaultTagExplorer.vue'

const route = useRoute()
const { notes, isLoading, listError, fetchNotes } = useNotes()
const selectedTag = computed(() => typeof route.query.tag === 'string' ? route.query.tag : undefined)

function selectTag(tag?: string) {
  void navigateTo({ path: '/tags', query: tag ? { tag } : {} }, { replace: true })
}
</script>

<template>
  <VaultTagExplorer
    :notes="notes"
    :selected-tag="selectedTag"
    :loading="isLoading"
    :error="listError?.message"
    @select="selectTag"
    @retry="fetchNotes"
  />
</template>
