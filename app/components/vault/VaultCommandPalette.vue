<script setup lang="ts">
import type { CommandPaletteGroup } from '@nuxt/ui'
import { noteTemplates } from '~/utils/note-templates'

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ quickSwitch: [] }>()
const colorMode = useColorMode()
const toast = useToast()
const auth = useAuth()
const { opening: dailyNoteOpening, openDailyNote } = useDailyNote()
const searchTerm = shallowRef('')

const groups = computed<CommandPaletteGroup[]>(() => [
  {
    id: 'notes',
    label: 'Notes',
    items: [
      {
        label: 'Open a note',
        description: 'Search titles, paths, and tags',
        icon: 'i-lucide-search',
        kbds: ['meta', 'O'],
        onSelect: openQuickSwitcher
      },
      {
        label: 'Create new note',
        description: 'Start a blank Markdown note',
        icon: 'i-lucide-file-plus-2',
        onSelect: () => openRoute('/notes/new')
      },
      {
        label: 'Open today\'s daily note',
        description: 'Create or continue the journal entry for today',
        icon: 'i-lucide-calendar-days',
        loading: dailyNoteOpening.value,
        onSelect: openToday
      }
    ]
  },
  {
    id: 'templates',
    label: 'Templates',
    items: noteTemplates.map(template => ({
      label: template.label,
      description: template.description,
      icon: template.icon,
      onSelect: () => openRoute(`/notes/new?template=${encodeURIComponent(template.id)}`)
    }))
  },
  {
    id: 'navigation',
    label: 'Navigation',
    items: [
      {
        label: 'Go to home',
        description: 'Open the vault overview',
        icon: 'i-lucide-house',
        onSelect: () => openRoute('/')
      },
      {
        label: 'Browse tags',
        description: 'Explore themes across the vault',
        icon: 'i-lucide-tags',
        onSelect: () => openRoute('/tags')
      },
      {
        label: 'Open graph view',
        description: 'Explore connections across the vault',
        icon: 'i-lucide-orbit',
        onSelect: () => openRoute('/graph')
      },
      {
        label: 'Open Trash',
        description: 'Restore or permanently delete notes',
        icon: 'i-lucide-trash-2',
        onSelect: () => openRoute('/trash')
      }
    ]
  },
  {
    id: 'appearance',
    label: 'Appearance',
    items: [
      {
        label: `Use ${colorMode.value === 'dark' ? 'light' : 'dark'} mode`,
        description: 'Switch the vault color scheme',
        icon: colorMode.value === 'dark' ? 'i-lucide-sun' : 'i-lucide-moon',
        onSelect: toggleColorMode
      }
    ]
  },
  ...(auth.config.value?.mode === 'turso'
    ? [{
        id: 'account',
        label: 'Account',
        items: [{
          label: 'Sign out',
          description: 'End this browser session',
          icon: 'i-lucide-log-out',
          onSelect: signOut
        }]
      }]
    : [])
])

function close() {
  open.value = false
  searchTerm.value = ''
}

function openRoute(to: string) {
  close()
  void navigateTo(to)
}

function openQuickSwitcher() {
  close()
  nextTick(() => emit('quickSwitch'))
}

async function openToday() {
  close()
  try {
    await openDailyNote()
  } catch (error) {
    toast.add({
      title: 'Could not open daily note',
      description: (error as { message?: string }).message || 'Please try again.',
      color: 'error',
      icon: 'i-lucide-circle-alert'
    })
  }
}

function toggleColorMode() {
  colorMode.preference = colorMode.value === 'dark' ? 'light' : 'dark'
  close()
}

async function signOut() {
  close()
  try {
    await auth.logout()
  } catch {
    toast.add({
      title: 'Could not sign out',
      description: auth.error.value?.message || 'Please try again.',
      color: 'error',
      icon: 'i-lucide-circle-alert'
    })
  }
}

defineShortcuts({
  meta_p: {
    usingInput: true,
    handler: () => {
      open.value = true
    }
  }
})

watch(open, (value) => {
  if (!value) searchTerm.value = ''
})
</script>

<template>
  <UModal
    v-model:open="open"
    :ui="{ content: 'sm:max-w-xl overflow-hidden' }"
  >
    <template #content>
      <UCommandPalette
        v-model:search-term="searchTerm"
        :groups="groups"
        placeholder="Type a command…"
        close
        class="h-[min(28rem,68dvh)]"
        :fuse="{
          fuseOptions: {
            ignoreLocation: true,
            threshold: 0.2,
            keys: ['label', 'description']
          },
          resultLimit: 12,
          matchAllWhenSearchEmpty: true
        }"
        @update:open="open = $event"
      >
        <template #empty>
          <div class="flex flex-col items-center gap-2 py-10">
            <UIcon
              name="i-lucide-command"
              class="size-6 text-dimmed"
            />
            <p>No matching commands.</p>
          </div>
        </template>
        <template #footer>
          <div class="flex items-center justify-between gap-4 px-2 py-1 text-xs text-muted">
            <span class="flex items-center gap-1.5">
              <UKbd value="arrowup" />
              <UKbd value="arrowdown" />
              Navigate
            </span>
            <span class="flex items-center gap-1.5">
              <UKbd value="enter" /> Run
              <UKbd value="escape" /> Close
            </span>
          </div>
        </template>
      </UCommandPalette>
    </template>
  </UModal>
</template>
