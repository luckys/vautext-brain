<script setup lang="ts">
import { textImportFiles, toImportedNote } from '~/utils/text-note-import'

interface SelectedImport {
  file: File
  path: string
}
const { $ts, $tc } = useI18n()

interface ImportResult {
  created: number
  skipped: number
  failed: string[]
}

type FolderSyncStatus = 'unsupported' | 'brave-unsupported' | 'insecure-context' | 'not-linked' | 'permission-needed' | 'syncing' | 'synced' | 'error'

const props = defineProps<{
  existingPaths: readonly string[]
  folderStatus: FolderSyncStatus
  folderRootName: string
  folderLastSyncedAt?: string
  folderConflicts: number
  folderSyncProcessed: number
  folderSyncTotal: number
  folderError?: string
}>()
const emit = defineEmits<{
  linkFolder: []
  grantFolderPermission: []
  syncFolder: []
  unlinkFolder: []
}>()
const { createNote } = useNotes()
const open = defineModel<boolean>('open', { default: false })
const selected = shallowRef<SelectedImport[]>([])
const importing = shallowRef(false)
const processed = shallowRef(0)
const result = shallowRef<ImportResult>()
const fileInput = useTemplateRef<HTMLInputElement>('fileInput')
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
const folderSyncedLabel = computed(() => props.folderLastSyncedAt
  ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(props.folderLastSyncedAt))
  : '')

function reset() {
  selected.value = []
  processed.value = 0
  result.value = undefined
  if (fileInput.value) fileInput.value.value = ''
}

function selectFiles(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  selected.value = textImportFiles(files.map(file => ({
    name: file.name,
    relativePath: file.webkitRelativePath || file.name
  }))).map(({ file: descriptor, path }) => ({
    file: files.find(candidate => candidate.name === descriptor.name && (candidate.webkitRelativePath || candidate.name) === descriptor.relativePath)!,
    path
  }))
  processed.value = 0
  result.value = undefined
}

async function importNotes() {
  if (importing.value) return
  importing.value = true
  processed.value = 0
  const existing = new Set(props.existingPaths)
  const handled = new Set<string>()
  const nextResult: ImportResult = { created: 0, skipped: 0, failed: [] }

  try {
    for (const item of selected.value) {
      if (existing.has(item.path) || handled.has(item.path)) {
        nextResult.skipped++
        processed.value++
        continue
      }

      try {
        if (item.file.size > 1_000_000) throw new Error($ts('import.tooLarge'))
        const source = await item.file.text()
        if (source.length > 1_000_000) throw new Error($ts('import.tooLarge'))
        await createNote(toImportedNote(item.path, source))
        handled.add(item.path)
        nextResult.created++
      } catch (error) {
        if ((error as { conflict?: boolean })?.conflict) {
          handled.add(item.path)
          nextResult.skipped++
        } else {
          const message = error instanceof Error ? error.message : (error as { message?: string })?.message || $ts('import.failedFallback')
          nextResult.failed.push(`${item.path}: ${message}`)
        }
      } finally {
        processed.value++
      }
    }
    result.value = nextResult
  } finally {
    importing.value = false
  }
}

watch(open, (value) => {
  if (!value && !importing.value) reset()
})
</script>

<template>
  <UModal
    v-model:open="open"
    :title="$ts('import.title')"
    :description="$ts('import.description')"
    :dismissible="!importing"
    :ui="{ content: 'sm:max-w-2xl' }"
  >
    <template #body>
      <div class="space-y-6">
        <div class="grid gap-3 sm:grid-cols-2">
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-files"
            :label="$ts('import.chooseFiles')"
            class="h-20 justify-center"
            :disabled="importing"
            @click="fileInput?.click()"
          />
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-folder-sync"
            :label="$ts('import.chooseFolder')"
            class="h-20 justify-center"
            :disabled="importing || folderStatus === 'syncing' || folderStatus === 'unsupported' || folderStatus === 'brave-unsupported' || folderStatus === 'insecure-context'"
            @click="emit('linkFolder')"
          />
          <input
            ref="fileInput"
            class="hidden"
            type="file"
            multiple
            accept=".md,.markdown,.txt,text/markdown,text/plain"
            :aria-label="$ts('import.filesLabel')"
            @change="selectFiles"
          >
        </div>

        <div class="grid gap-1 text-xs text-muted sm:grid-cols-2 sm:gap-3">
          <p>{{ $ts('import.filesExplanation') }}</p>
          <p>{{ $ts('import.folderExplanation') }}</p>
        </div>

        <div
          v-if="selected.length"
          class="overflow-hidden rounded-xl border border-default bg-elevated/40"
        >
          <div class="flex items-center justify-between gap-3 border-b border-default px-4 py-3">
            <div>
              <p class="text-sm font-medium text-highlighted">
                {{ $tc('import.selected', selected.length) }}
              </p>
              <p class="text-xs text-muted">
                {{ $ts('import.ready', { count: readyCount }) }}<span v-if="duplicateCount">, {{ $ts('import.duplicates', { count: duplicateCount }) }}</span>
              </p>
            </div>
            <UButton
              color="neutral"
              variant="ghost"
              size="xs"
              icon="i-lucide-x"
              :label="$ts('common.clear')"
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
            {{ $ts('import.select') }}
          </p>
          <p class="mt-1 text-xs text-muted">
            {{ $ts('import.folderHint') }}
          </p>
        </div>

        <div
          v-if="importing || result"
          class="space-y-2"
        >
          <div class="flex items-center justify-between text-xs text-muted">
            <span>{{ $ts('import.progress') }}</span>
            <span>{{ processed }} / {{ selected.length }}</span>
          </div>
          <UProgress
            :model-value="processed"
            :max="selected.length"
            :aria-label="$ts('import.progress')"
          />
        </div>

        <UAlert
          v-if="result"
          :color="result.failed.length ? 'warning' : 'success'"
          variant="subtle"
          :title="$ts('import.result', { created: result.created, skipped: result.skipped })"
          :description="result.failed.length ? $tc('import.failed', { count: result.failed.length, error: result.failed[0] ?? '' }) : $ts('import.success')"
        />

        <section
          class="space-y-4 border-t border-default pt-5"
          :aria-label="$ts('folderSync.title')"
        >
          <UAlert
            :color="folderStatus === 'error' || folderStatus === 'unsupported' || folderStatus === 'brave-unsupported' || folderStatus === 'insecure-context' ? 'error' : folderStatus === 'permission-needed' ? 'warning' : 'neutral'"
            variant="subtle"
            :icon="folderStatus === 'syncing' ? 'i-lucide-loader-circle' : 'i-lucide-folder-sync'"
            :title="$ts(`folderSync.status.${folderStatus}`)"
            :description="folderError || (folderRootName ? $ts('folderSync.linkedRoot', { root: folderRootName }) : $ts('folderSync.notLinkedHint'))"
          />
          <div
            v-if="folderStatus === 'syncing'"
            class="space-y-2"
          >
            <div class="flex items-center justify-between text-xs text-muted">
              <span>{{ $ts('import.progress') }}</span>
              <span v-if="folderSyncTotal">{{ folderSyncProcessed }} / {{ folderSyncTotal }}</span>
            </div>
            <UProgress
              v-if="folderSyncTotal"
              :model-value="folderSyncProcessed"
              :max="folderSyncTotal"
              :aria-label="$ts('import.progress')"
            />
            <UProgress
              v-else
              animation="carousel"
              :aria-label="$ts('import.progress')"
            />
          </div>
          <dl
            v-if="folderLastSyncedAt || folderConflicts"
            class="grid grid-cols-2 gap-3 rounded-lg border border-default bg-elevated/40 p-3 text-sm"
          >
            <div>
              <dt class="text-muted">
                {{ $ts('folderSync.lastSync') }}
              </dt>
              <dd class="mt-1 font-medium">
                {{ folderSyncedLabel }}
              </dd>
            </div>
            <div>
              <dt class="text-muted">
                {{ $ts('folderSync.conflicts') }}
              </dt>
              <dd class="mt-1 font-medium">
                {{ folderConflicts }}
              </dd>
            </div>
          </dl>
          <p class="text-xs leading-5 text-muted">
            {{ $ts('folderSync.security') }}
          </p>
          <div class="flex flex-wrap justify-end gap-2">
            <UButton
              v-if="folderRootName"
              color="error"
              variant="ghost"
              :label="$ts('folderSync.unlink')"
              :disabled="folderStatus === 'syncing'"
              @click="emit('unlinkFolder')"
            />
            <UButton
              v-if="folderStatus === 'permission-needed'"
              icon="i-lucide-shield-check"
              :label="$ts('folderSync.grant')"
              @click="emit('grantFolderPermission')"
            />
            <UButton
              v-else-if="folderRootName"
              icon="i-lucide-refresh-cw"
              :loading="folderStatus === 'syncing'"
              :label="$ts('folderSync.syncNow')"
              @click="emit('syncFolder')"
            />
          </div>
        </section>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          color="neutral"
          variant="ghost"
          :label="$ts('common.close')"
          :disabled="importing"
          @click="open = false"
        />
        <UButton
          icon="i-lucide-file-up"
          :label="readyCount ? $ts('import.importCount', { count: readyCount }) : $ts('import.import')"
          :loading="importing"
          :disabled="importing || !readyCount || Boolean(result)"
          @click="importNotes"
        />
      </div>
    </template>
  </UModal>
</template>
