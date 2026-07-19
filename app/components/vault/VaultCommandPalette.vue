<script setup lang="ts">
import type { CommandPaletteGroup } from '@nuxt/ui'
import { createNoteTemplates } from '~/utils/note-templates'

const open = defineModel<boolean>('open', { default: false })
const { $ts } = useI18n()
const noteTemplates = computed(() => createNoteTemplates(key => $ts(key)))
const emit = defineEmits<{ quickSwitch: [] }>()
const colorMode = useColorMode()
const toast = useToast()
const auth = useAuth()
const { opening: dailyNoteOpening, openDailyNote } = useDailyNote()
const searchTerm = shallowRef('')

const groups = computed<CommandPaletteGroup[]>(() => [
  {
    id: 'notes',
    label: $ts('palette.notes'),
    items: [
      {
        label: $ts('palette.openNote'),
        description: $ts('palette.searchNotes'),
        icon: 'i-lucide-search',
        kbds: ['meta', 'O'],
        onSelect: openQuickSwitcher
      },
      {
        label: $ts('palette.create'),
        description: $ts('palette.createDescription'),
        icon: 'i-lucide-file-plus-2',
        onSelect: () => openRoute('/notes/new')
      },
      {
        label: $ts('palette.daily'),
        description: $ts('palette.dailyDescription'),
        icon: 'i-lucide-calendar-days',
        loading: dailyNoteOpening.value,
        onSelect: openToday
      }
    ]
  },
  {
    id: 'templates',
    label: $ts('palette.templates'),
    items: noteTemplates.value.map(template => ({
      label: template.label,
      description: template.description,
      icon: template.icon,
      onSelect: () => openRoute(`/notes/new?template=${encodeURIComponent(template.id)}`)
    }))
  },
  {
    id: 'navigation',
    label: $ts('palette.navigation'),
    items: [
      {
        label: $ts('palette.home'),
        description: $ts('palette.homeDescription'),
        icon: 'i-lucide-house',
        onSelect: () => openRoute('/')
      },
      {
        label: $ts('palette.tags'),
        description: $ts('palette.tagsDescription'),
        icon: 'i-lucide-tags',
        onSelect: () => openRoute('/tags')
      },
      {
        label: $ts('palette.graph'),
        description: $ts('palette.graphDescription'),
        icon: 'i-lucide-orbit',
        onSelect: () => openRoute('/graph')
      },
      {
        label: $ts('palette.trash'),
        description: $ts('palette.trashDescription'),
        icon: 'i-lucide-trash-2',
        onSelect: () => openRoute('/trash')
      }
    ]
  },
  {
    id: 'appearance',
    label: $ts('palette.appearance'),
    items: [
      {
        label: $ts(colorMode.value === 'dark' ? 'sidebar.useLight' : 'sidebar.useDark'),
        description: $ts('palette.scheme'),
        icon: colorMode.value === 'dark' ? 'i-lucide-sun' : 'i-lucide-moon',
        onSelect: toggleColorMode
      }
    ]
  },
  {
    id: 'account',
    label: $ts('palette.account'),
    items: [{
      label: $ts('palette.signOut'),
      description: $ts('palette.signOutDescription'),
      icon: 'i-lucide-log-out',
      onSelect: signOut
    }]
  }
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
      title: $ts('home.dailyError'),
      description: (error as { message?: string }).message || $ts('common.tryAgain'),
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
      title: $ts('palette.signOutError'),
      description: auth.error.value?.message || $ts('common.tryAgain'),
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
        :placeholder="$ts('palette.placeholder')"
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
            <p>{{ $ts('palette.empty') }}</p>
          </div>
        </template>
        <template #footer>
          <div class="flex items-center justify-between gap-4 px-2 py-1 text-xs text-muted">
            <span class="flex items-center gap-1.5">
              <UKbd value="arrowup" />
              <UKbd value="arrowdown" />
              {{ $ts('common.navigate') }}
            </span>
            <span class="flex items-center gap-1.5">
              <UKbd value="enter" /> {{ $ts('palette.run') }}
              <UKbd value="escape" /> {{ $ts('common.close') }}
            </span>
          </div>
        </template>
      </UCommandPalette>
    </template>
  </UModal>
</template>
