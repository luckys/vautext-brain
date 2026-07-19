<script setup lang="ts">
const props = defineProps<{
  uploading: boolean
}>()
const { $ts } = useI18n()
const emit = defineEmits<{
  select: [files: File[]]
}>()

const input = useTemplateRef<HTMLInputElement>('input')

function chooseFiles() {
  input.value?.click()
}

function onChange(event: Event) {
  const target = event.target as HTMLInputElement
  const files = [...(target.files ?? [])]
  target.value = ''
  if (files.length) emit('select', files)
}
</script>

<template>
  <div>
    <input
      ref="input"
      class="sr-only"
      type="file"
      multiple
      tabindex="-1"
      @change="onChange"
    >
    <UButton
      type="button"
      color="neutral"
      variant="ghost"
      size="sm"
      icon="i-lucide-paperclip"
      :loading="props.uploading"
      :disabled="props.uploading"
      :aria-label="$ts('note.attach')"
      :title="$ts('note.attach')"
      @click="chooseFiles"
    />
  </div>
</template>
