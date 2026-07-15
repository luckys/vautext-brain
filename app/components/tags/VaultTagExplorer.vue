<script setup lang="ts">
import type { NoteSummary } from '#shared/contracts/notes'
import { buildNoteTagIndex } from '~/utils/note-tags'

const props = defineProps<{
  notes: readonly NoteSummary[]
  selectedTag?: string
  loading: boolean
  error?: string
}>()
const emit = defineEmits<{ select: [tag?: string], retry: [] }>()

const query = shallowRef('')
const tagGroups = computed(() => buildNoteTagIndex(props.notes))
const filteredGroups = computed(() => {
  const term = query.value.trim().toLocaleLowerCase()
  if (!term) return tagGroups.value
  return tagGroups.value.filter(group => group.label.toLocaleLowerCase().includes(term))
})
const selectedGroup = computed(() => {
  const key = props.selectedTag?.trim().replace(/^#+/, '').toLocaleLowerCase()
  return key ? tagGroups.value.find(group => group.key === key) : undefined
})
const taggedNotes = computed(() => new Set(tagGroups.value.flatMap(group => group.notes.map(note => note.id))).size)
const popularGroups = computed(() => [...tagGroups.value].sort((left, right) => right.notes.length - left.notes.length || left.label.localeCompare(right.label)).slice(0, 8))
const dateFormatter = new Intl.DateTimeFormat('en', { dateStyle: 'medium' })

function formatDate(value: string) {
  return dateFormatter.format(new Date(value))
}
</script>

<template>
  <section class="flex min-h-full flex-col px-5 py-7 sm:px-8 sm:py-9">
    <header class="mb-7 flex flex-wrap items-end justify-between gap-5 pl-12 lg:pl-0">
      <div>
        <div class="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
          <span class="size-1.5 rounded-full bg-primary shadow-[0_0_12px_var(--ui-primary)]" />
          Living index
        </div>
        <h1 class="text-3xl font-semibold tracking-[-0.035em] text-highlighted sm:text-5xl">
          Tags
        </h1>
        <p class="mt-2 max-w-xl text-sm leading-6 text-muted">
          Trace recurring themes across your vault and return to the notes shaping each one.
        </p>
      </div>
      <div class="flex items-center gap-2 text-xs text-muted">
        <span class="rounded-full border border-default bg-elevated px-3 py-1.5"><strong class="text-highlighted">{{ tagGroups.length }}</strong> tags</span>
        <span class="rounded-full border border-default bg-elevated px-3 py-1.5"><strong class="text-highlighted">{{ taggedNotes }}</strong> tagged notes</span>
      </div>
    </header>

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      title="Could not load tags"
      :description="error"
    >
      <template #actions>
        <UButton
          size="xs"
          color="error"
          variant="soft"
          label="Retry"
          @click="emit('retry')"
        />
      </template>
    </UAlert>

    <div
      v-else-if="loading && !notes.length"
      class="grid min-h-[32rem] place-items-center rounded-2xl border border-default bg-elevated/30"
    >
      <div class="text-center">
        <UIcon
          name="i-lucide-loader-circle"
          class="mx-auto size-7 animate-spin text-primary"
        />
        <p class="mt-3 text-sm text-muted">
          Indexing themes…
        </p>
      </div>
    </div>

    <div
      v-else-if="!tagGroups.length"
      class="grid min-h-[32rem] place-items-center rounded-2xl border border-dashed border-default bg-elevated/20 px-6 text-center"
    >
      <div>
        <UIcon
          name="i-lucide-tags"
          class="mx-auto size-10 text-dimmed"
        />
        <h2 class="mt-4 text-lg font-semibold text-highlighted">
          No themes indexed yet
        </h2>
        <p class="mt-2 max-w-md text-sm text-muted">
          Add tags while editing a note. They will gather here automatically.
        </p>
        <UButton
          to="/notes/new"
          class="mt-5"
          icon="i-lucide-file-plus-2"
          label="Create a tagged note"
        />
      </div>
    </div>

    <div
      v-else
      class="grid min-h-[34rem] flex-1 gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]"
    >
      <aside class="flex min-h-0 flex-col rounded-2xl border border-default bg-elevated/45 p-3">
        <UInput
          v-model="query"
          icon="i-lucide-search"
          placeholder="Filter tags…"
          aria-label="Filter tags"
          class="w-full"
        />
        <div class="mt-3 min-h-0 space-y-1 overflow-y-auto">
          <button
            type="button"
            class="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-primary"
            :class="!selectedGroup ? 'bg-primary/10 text-primary' : 'text-toned hover:bg-muted'"
            @click="emit('select')"
          >
            <span class="font-medium">All tags</span>
            <span class="font-mono text-[11px] text-muted">{{ tagGroups.length }}</span>
          </button>
          <button
            v-for="group in filteredGroups"
            :key="group.key"
            type="button"
            class="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-primary"
            :class="selectedGroup?.key === group.key ? 'bg-primary/10 text-primary' : 'text-toned hover:bg-muted'"
            @click="emit('select', group.key)"
          >
            <span class="truncate font-medium">#{{ group.label }}</span>
            <span class="font-mono text-[11px] text-muted">{{ group.notes.length }}</span>
          </button>
          <p
            v-if="query && !filteredGroups.length"
            class="px-3 py-8 text-center text-xs text-muted"
          >
            No matching tags.
          </p>
        </div>
      </aside>

      <div class="rounded-2xl border border-default bg-elevated/25 p-5 sm:p-7">
        <template v-if="selectedGroup">
          <div class="flex flex-wrap items-start justify-between gap-4 border-b border-default pb-5">
            <div>
              <p class="text-xs font-semibold uppercase tracking-[0.15em] text-primary">
                Theme
              </p>
              <h2 class="mt-2 text-2xl font-semibold tracking-tight text-highlighted sm:text-3xl">
                #{{ selectedGroup.label }}
              </h2>
              <p class="mt-1 text-sm text-muted">
                {{ selectedGroup.notes.length }} {{ selectedGroup.notes.length === 1 ? 'note' : 'notes' }} in this thread
              </p>
            </div>
            <UButton
              color="neutral"
              variant="ghost"
              icon="i-lucide-x"
              label="Clear"
              @click="emit('select')"
            />
          </div>

          <div class="mt-5 grid gap-3 xl:grid-cols-2">
            <NuxtLink
              v-for="note in selectedGroup.notes"
              :key="note.id"
              :to="`/notes/${note.id}`"
              class="group rounded-xl border border-default bg-default/50 p-4 transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-primary"
            >
              <div class="flex items-start justify-between gap-3">
                <UIcon
                  name="i-lucide-file-text"
                  class="mt-0.5 size-4 shrink-0 text-primary"
                />
                <time
                  :datetime="note.updatedAt"
                  class="ml-auto text-[11px] text-muted"
                >{{ formatDate(note.updatedAt) }}</time>
              </div>
              <h3 class="mt-5 truncate text-sm font-semibold text-highlighted">
                {{ note.title }}
              </h3>
              <p class="mt-1 truncate font-mono text-[11px] text-muted">
                {{ note.path }}
              </p>
            </NuxtLink>
          </div>
        </template>

        <template v-else>
          <div class="border-b border-default pb-5">
            <p class="text-xs font-semibold uppercase tracking-[0.15em] text-primary">
              Overview
            </p>
            <h2 class="mt-2 text-2xl font-semibold tracking-tight text-highlighted sm:text-3xl">
              Most active themes
            </h2>
            <p class="mt-2 text-sm text-muted">
              Select a tag to focus the notes contributing to that line of thought.
            </p>
          </div>
          <div class="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <button
              v-for="(group, index) in popularGroups"
              :key="group.key"
              type="button"
              class="group min-h-32 rounded-xl border border-default bg-default/50 p-4 text-left transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-primary"
              @click="emit('select', group.key)"
            >
              <span class="flex items-center justify-between gap-3">
                <span class="font-mono text-[11px] text-dimmed">0{{ index + 1 }}</span>
                <span class="rounded-full bg-primary/10 px-2 py-1 text-[10px] font-semibold text-primary">{{ group.notes.length }} notes</span>
              </span>
              <span class="mt-7 block truncate text-base font-semibold text-highlighted">#{{ group.label }}</span>
            </button>
          </div>
        </template>
      </div>
    </div>
  </section>
</template>
