<script setup lang="ts">
type FolderSyncStatus = 'unsupported' | 'insecure-context' | 'not-linked' | 'permission-needed' | 'syncing' | 'synced' | 'error'

const props = defineProps<{
  status: FolderSyncStatus
  rootName: string
  lastSyncedAt?: string
  conflicts: number
  error?: string
}>()
const emit = defineEmits<{ link: [], permission: [], sync: [], unlink: [] }>()
const open = defineModel<boolean>('open', { required: true })
const { $ts } = useI18n()
const syncedLabel = computed(() => props.lastSyncedAt ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(props.lastSyncedAt)) : '')
</script>

<template>
  <UModal
    v-model:open="open"
    :title="$ts('folderSync.title')"
    :description="$ts('folderSync.description')"
  >
    <template #body>
      <div class="space-y-4">
        <UAlert
          :color="status === 'error' || status === 'unsupported' || status === 'insecure-context' ? 'error' : status === 'permission-needed' ? 'warning' : 'neutral'"
          variant="subtle"
          :icon="status === 'syncing' ? 'i-lucide-loader-circle' : 'i-lucide-folder-sync'"
          :title="$ts(`folderSync.status.${status}`)"
          :description="error || (rootName ? $ts('folderSync.linkedRoot', { root: rootName }) : $ts('folderSync.notLinkedHint'))"
        />
        <dl
          v-if="lastSyncedAt || conflicts"
          class="grid grid-cols-2 gap-3 rounded-lg border border-default bg-elevated/40 p-3 text-sm"
        >
          <div>
            <dt class="text-muted">
              {{ $ts('folderSync.lastSync') }}
            </dt>
            <dd class="mt-1 font-medium">
              {{ syncedLabel }}
            </dd>
          </div>
          <div>
            <dt class="text-muted">
              {{ $ts('folderSync.conflicts') }}
            </dt>
            <dd class="mt-1 font-medium">
              {{ conflicts }}
            </dd>
          </div>
        </dl>
        <p class="text-xs leading-5 text-muted">
          {{ $ts('folderSync.security') }}
        </p>
      </div>
    </template>
    <template #footer>
      <div class="flex w-full flex-wrap justify-end gap-2">
        <UButton
          v-if="rootName"
          color="error"
          variant="ghost"
          :label="$ts('folderSync.unlink')"
          :disabled="status === 'syncing'"
          @click="emit('unlink')"
        />
        <UButton
          v-if="status === 'permission-needed'"
          icon="i-lucide-shield-check"
          :label="$ts('folderSync.grant')"
          @click="emit('permission')"
        />
        <UButton
          v-else-if="!rootName && status !== 'unsupported' && status !== 'insecure-context'"
          icon="i-lucide-folder-plus"
          :label="$ts('folderSync.link')"
          @click="emit('link')"
        />
        <UButton
          v-else-if="rootName"
          icon="i-lucide-refresh-cw"
          :loading="status === 'syncing'"
          :label="$ts('folderSync.syncNow')"
          @click="emit('sync')"
        />
      </div>
    </template>
  </UModal>
</template>
