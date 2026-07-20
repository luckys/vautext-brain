<script setup lang="ts">
import type { Note, NoteSummary } from '~/composables/useNotes'
import { resolveWikilink } from '#shared/utils/wikilinks'
import { extractNoteHeadings } from '~/utils/note-outline'

const props = defineProps<{ note: Note, notes: readonly NoteSummary[], markdown: string, showOutline: boolean }>()
const emit = defineEmits<{ navigate: [] }>()
const { $ts } = useI18n()

const outgoing = computed(() => [...new Set(props.note.links)].map((target) => {
  const resolution = resolveWikilink(target, [...props.notes], props.note.path)
  return { target, resolution }
}))

const backlinks = computed(() => props.notes.filter(candidate => candidate.id !== props.note.id && candidate.links.some((target) => {
  const resolution = resolveWikilink(target, [...props.notes], candidate.path)
  return resolution.status === 'resolved' && resolution.note.id === props.note.id
})).sort((left, right) => left.title.localeCompare(right.title)))
const partialIndex = computed(() => props.note.linksTruncated || props.notes.some(note => note.linksTruncated))
const headings = computed(() => extractNoteHeadings(props.markdown))
</script>

<template>
  <aside
    class="flex h-full flex-col overflow-y-auto bg-elevated/35 p-4"
    :aria-label="$ts('context.label')"
  >
    <UAlert
      v-if="partialIndex"
      class="mb-4"
      color="warning"
      variant="subtle"
      :title="$ts('context.partial')"
      :description="$ts('context.partialDescription')"
    />
    <section
      v-if="showOutline && headings.length"
      aria-labelledby="outline-heading"
    >
      <h2
        id="outline-heading"
        class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted"
      >
        <UIcon
          name="i-lucide-list-tree"
          class="size-4"
        /> {{ $ts('context.outline') }}
      </h2>
      <nav
        class="mt-3 space-y-0.5"
        :aria-label="$ts('context.outline')"
      >
        <a
          v-for="heading in headings"
          :key="heading.id"
          :href="`#${heading.id}`"
          class="block truncate rounded-md py-1.5 pr-2 text-sm text-toned hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
          :style="{ paddingInlineStart: `${0.5 + (heading.depth - 1) * 0.75}rem` }"
          @click="emit('navigate')"
        >
          {{ heading.text }}
        </a>
      </nav>
      <USeparator class="my-5" />
    </section>
    <section
      v-if="note.tags.length"
      aria-labelledby="tags-heading"
    >
      <h2
        id="tags-heading"
        class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted"
      >
        <UIcon
          name="i-lucide-tags"
          class="size-4"
        /> {{ $ts('context.tags') }}
      </h2>
      <div class="mt-3 flex flex-wrap gap-1.5">
        <NuxtLink
          v-for="tag in note.tags"
          :key="tag"
          :to="{ path: '/tags', query: { tag } }"
          class="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary transition hover:bg-primary/20 focus-visible:outline-2 focus-visible:outline-primary"
          @click="emit('navigate')"
        >
          #{{ tag }}
        </NuxtLink>
      </div>
      <USeparator class="my-5" />
    </section>
    <section aria-labelledby="outgoing-heading">
      <h2
        id="outgoing-heading"
        class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted"
      >
        <UIcon
          name="i-lucide-external-link"
          class="size-4"
        /> {{ $ts('context.outgoing') }}
      </h2>
      <ul
        v-if="outgoing.length"
        class="mt-3 space-y-1"
      >
        <li
          v-for="link in outgoing"
          :key="link.target"
        >
          <NuxtLink
            v-if="link.resolution.status === 'resolved'"
            :to="`/notes/${link.resolution.note.id}`"
            class="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-toned hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
            @click="emit('navigate')"
          >
            <UIcon
              name="i-lucide-file-text"
              class="size-4 shrink-0 text-primary"
            />
            <span class="truncate">{{ link.resolution.note.title }}</span>
          </NuxtLink>
          <div
            v-else
            class="flex items-center gap-2 px-2 py-1.5 text-sm text-warning"
          >
            <UIcon
              name="i-lucide-circle-alert"
              class="size-4 shrink-0"
            />
            <span class="truncate">{{ link.target }}</span>
            <span class="ml-auto text-[10px] uppercase">{{ $ts(`context.${link.resolution.status}`) }}</span>
          </div>
        </li>
      </ul>
      <p
        v-else
        class="mt-3 text-sm text-dimmed"
      >
        {{ $ts('context.noOutgoing') }}
      </p>
    </section>

    <USeparator class="my-5" />

    <section aria-labelledby="backlinks-heading">
      <h2
        id="backlinks-heading"
        class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted"
      >
        <UIcon
          name="i-lucide-corner-up-left"
          class="size-4"
        /> {{ $ts('context.backlinks') }}
        <UBadge
          color="neutral"
          variant="subtle"
          size="xs"
        >
          {{ backlinks.length }}
        </UBadge>
      </h2>
      <ul
        v-if="backlinks.length"
        class="mt-3 space-y-1"
      >
        <li
          v-for="backlink in backlinks"
          :key="backlink.id"
        >
          <NuxtLink
            :to="`/notes/${backlink.id}`"
            class="block rounded-md px-2 py-1.5 hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
            @click="emit('navigate')"
          >
            <span class="block truncate text-sm text-toned">{{ backlink.title }}</span>
            <span class="block truncate font-mono text-[10px] text-dimmed">{{ backlink.path }}</span>
          </NuxtLink>
        </li>
      </ul>
      <p
        v-else
        class="mt-3 text-sm text-dimmed"
      >
        {{ $ts('context.noBacklinks') }}
      </p>
    </section>
  </aside>
</template>
