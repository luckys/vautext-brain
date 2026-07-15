<script setup lang="ts">
import VaultGraphExplorer from '~/components/graph/VaultGraphExplorer.vue'

const { notes, isLoading, listError, fetchNotes } = useNotes()
</script>

<template>
  <VaultGraphExplorer
    :notes="notes"
    :loading="isLoading"
    :error="listError?.message"
    @retry="fetchNotes"
  />
</template>
