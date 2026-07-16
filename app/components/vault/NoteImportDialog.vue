<script setup lang="ts">
import { textImportFiles, toImportedNote } from '~/utils/text-note-import'

interface SelectedImport {
  file: File
  path: string
}

interface ImportResult {
  created: number
  skipped: number
  failed: string[]
}

const props = defineProps<{ existingPaths: readonly string[] }>()
const { createNote } = useNotes()
const open = defineModel<boolean>('open', { default: false })
const selected = shallowRef<SelectedImport[]>([])
const importing = shallowRef(false)
const processed = shallowRef(0)
const result = shallowRef<ImportResult>()
const fileInput = useTemplateRef<HTMLInputElement>('fileInput')
const folderInput = useTemplateRef<HTMLInputElement>('folderInput')
const duplicateCount = computed(() => {
  const existing = new Set(props.existingPaths)
  const seen = new Set<string>()
  let duplicates = 0
  for (const { path } of selected.value) {
    if (existing.has(path) || seen.has(path)) duplicates++
    seen.add(path)
  }
  return duplicates
})
const readyCount = computed(() => selected.value.length - duplicateCount.value)

function reset() {
  selected.value = []
  processed.value = 0
  result.value = undefined
  if (fileInput.value) fileInput.value.value = ''
  if (folderInput.value) folderInput.value.value = ''
}

function selectFiles(event: Event, fromFolder: boolean) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  selected.value = textImportFiles(files.map(file => ({
    name: file.name,
    relativePath: file.webkitRelativePath || file.name
  })), fromFolder).map(({ file: descriptor, path }) => ({
    file: files.find(candidate => candidate.name === descriptor.name && (candidate.webkitRelativePath || candidate.name) === descriptor.relativePath)!,
    path
  }))
  processed.value = 0
  result.value = undefined
}

async function importNotes() {
  importing.value = true
  processed.value = 0
  const existing = new Set(props.existingPaths)
  const handled = new Set<string>()
  const nextResult: ImportResult = { created: 0, skipped: 0, failed: [] }

  for (const item of selected.value) {
    if (existing.has(item.path) || handled.has(item.path)) {
      nextResult.skipped++
      processed.value++
      continue
    }

    try {
      if (item.file.size > 1_000_000) throw new Error('File exceeds the 1 MB note limit')
      const source = await item.file.text()
      if (source.length > 1_000_000) throw new Error('File exceeds the 1 MB note limit')
      await createNote(toImportedNote(item.path, source))
      handled.add(item.path)
      nextResult.created++
    } catch (error) {
      if ((error as { conflict?: boolean })?.conflict) {
        handled.add(item.path)
        nextResult.skipped++
      } else {
        const message = error instanceof Error ? error.message : (error as { message?: string })?.message || 'Import failed'
        nextResult.failed.push(`${item.path}: ${message}`)
      }
    } finally {
      processed.value++
    }
  }

  result.value = nextResult
  importing.value = false
}

watch(open, (value) => {
  if (!value && !importing.value) reset()
})
</script>

<template>
  <UModal
    v-model:open="open"
    title="Import text notes"
    description="Bring Markdown or plain-text files into your vault. Existing paths are left untouched."
    :dismissible="!importing"
    :ui="{ content: 'sm:max-w-2xl' }"
  >
    <template #body>
      <div class="space-y-5">
        <div class="grid gap-3 sm:grid-cols-2">
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-files"
            label="Choose files"
            class="h-20 justify-center"
            :disabled="importing"
            @click="fileInput?.click()"
          />
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-folder-open"
            label="Choose folder"
            class="h-20 justify-center"
            :disabled="importing"
            @click="folderInput?.click()"
          />
          <input
            ref="fileInput"
            class="hidden"
            type="file"
            multiple
            accept=".md,.markdown,.txt,text/markdown,text/plain"
            aria-label="Choose text files to import"
            @change="selectFiles($event, false)"
          >
          <input
            ref="folderInput"
            class="hidden"
            type="file"
            multiple
            webkitdirectory
            directory
            accept=".md,.markdown,.txt,text/markdown,text/plain"
            aria-label="Choose a folder of text files to import"
            @change="selectFiles($event, true)"
          >
        </div>

        <div
          v-if="selected.length"
          class="overflow-hidden rounded-xl border border-default bg-elevated/40"
        >
          <div class="flex items-center justify-between gap-3 border-b border-default px-4 py-3">
            <div>
              <p class="text-sm font-medium text-highlighted">
                {{ selected.length }} text {{ selected.length === 1 ? 'file' : 'files' }} selected
              </p>
              <p class="text-xs text-muted">
                {{ readyCount }} ready<span v-if="duplicateCount">, {{ duplicateCount }} existing or duplicate</span>
              </p>
            </div>
            <UButton
              color="neutral"
              variant="ghost"
              size="xs"
              icon="i-lucide-x"
              label="Clear"
              :disabled="importing"
              @click="reset"
            />
          </div>
          <ul class="max-h-52 divide-y divide-default overflow-y-auto">
            <li
              v-for="item in selected"
              :key="`${item.file.name}:${item.path}`"
              class="flex items-center gap-3 px-4 py-2.5"
            >
              <UIcon
                name="i-lucide-file-text"
                class="size-4 shrink-0 text-primary"
              />
              <span class="min-w-0 flex-1 truncate font-mono text-xs text-toned">{{ item.path }}</span>
              <span class="shrink-0 text-[11px] text-muted">{{ Math.ceil(item.file.size / 1024) }} KB</span>
            </li>
          </ul>
        </div>

        <div
          v-else
          class="rounded-xl border border-dashed border-default px-5 py-8 text-center"
        >
          <UIcon
            name="i-lucide-file-up"
            class="mx-auto size-7 text-dimmed"
          />
          <p class="mt-3 text-sm font-medium text-toned">
            Select .md, .markdown, or .txt files
          </p>
          <p class="mt-1 text-xs text-muted">
            Folder imports preserve nested paths. The selected root folder is not added.
          </p>
        </div>

        <UProgress
          v-if="importing"
          :model-value="processed"
          :max="selected.length"
          aria-label="Import progress"
        />

        <UAlert
          v-if="result"
          :color="result.failed.length ? 'warning' : 'success'"
          variant="subtle"
          :title="`Imported ${result.created}; skipped ${result.skipped}`"
          :description="result.failed.length ? `${result.failed.length} file(s) failed. ${result.failed[0]}` : 'Your imported notes are now available in the vault.'"
        />
      </div>
    </template>

    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          color="neutral"
          variant="ghost"
          label="Close"
          :disabled="importing"
          @click="open = false"
        />
        <UButton
          icon="i-lucide-file-up"
          :label="readyCount ? `Import ${readyCount}` : 'Import'"
          :loading="importing"
          :disabled="!readyCount || Boolean(result)"
          @click="importNotes"
        />
      </div>
    </template>
  </UModal>
</template>
