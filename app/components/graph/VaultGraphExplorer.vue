<script setup lang="ts">
import type { NoteSummary } from '#shared/contracts/notes'
import VaultGraphCanvas from './VaultGraphCanvas.vue'
import { buildNoteGraph } from '~/utils/note-graph'

const props = defineProps<{
  notes: readonly NoteSummary[]
  loading: boolean
  error?: string
}>()
const emit = defineEmits<{ retry: [] }>()

const query = shallowRef('')
const showIsolated = shallowRef(true)
const selectedId = shallowRef<string>()
const zoom = shallowRef(1)
const graph = computed(() => buildNoteGraph(props.notes))
const visibleNodes = computed(() => showIsolated.value ? graph.value.nodes : graph.value.nodes.filter(node => node.degree > 0))
const visibleIds = computed(() => new Set(visibleNodes.value.map(node => node.id)))
const visibleEdges = computed(() => graph.value.edges.filter(edge => visibleIds.value.has(edge.sourceId) && visibleIds.value.has(edge.targetId)))
const matchingIds = computed(() => {
  const term = query.value.trim().toLocaleLowerCase()
  if (!term) return new Set<string>()
  return new Set(visibleNodes.value.filter(node => [node.title, node.path, ...node.tags].some(value => value.toLocaleLowerCase().includes(term))).map(node => node.id))
})
const selectedNode = computed(() => graph.value.nodes.find(node => node.id === selectedId.value))

function selectFirstMatch() {
  selectedId.value = matchingIds.value.values().next().value
}

function openNote(noteId: string) {
  void navigateTo(`/notes/${noteId}`)
}

watch(matchingIds, (matches) => {
  if (query.value.trim() && !matches.has(selectedId.value ?? '')) selectFirstMatch()
})
</script>

<template>
  <section class="flex min-h-full flex-col px-5 py-7 sm:px-8 sm:py-9">
    <header class="mb-6 flex flex-wrap items-end justify-between gap-5 pl-12 lg:pl-0">
      <div>
        <div class="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
          <span class="size-1.5 rounded-full bg-primary shadow-[0_0_12px_var(--ui-primary)]" />
          Vault constellation
        </div>
        <h1 class="text-3xl font-semibold tracking-[-0.035em] text-highlighted sm:text-5xl">
          Knowledge graph
        </h1>
        <p class="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Follow the structure emerging between your notes. Larger nodes carry more connections.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2 text-xs text-muted">
        <span class="rounded-full border border-default bg-elevated px-3 py-1.5"><strong class="text-highlighted">{{ graph.nodes.length }}</strong> nodes</span>
        <span class="rounded-full border border-default bg-elevated px-3 py-1.5"><strong class="text-highlighted">{{ graph.edges.length }}</strong> links</span>
        <span
          v-if="graph.issues.length"
          class="rounded-full border border-warning/25 bg-warning/10 px-3 py-1.5 text-warning"
        ><strong>{{ graph.issues.length }}</strong> unresolved</span>
      </div>
    </header>

    <UAlert
      v-if="graph.partial"
      class="mb-4"
      color="warning"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      title="This graph may be incomplete"
      description="At least one note has more outgoing links than R2 metadata can index. Your Markdown remains intact."
    />

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      title="Could not load the graph"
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
          Mapping your vault…
        </p>
      </div>
    </div>

    <div
      v-else-if="!graph.nodes.length"
      class="grid min-h-[32rem] place-items-center rounded-2xl border border-dashed border-default bg-elevated/20 px-6 text-center"
    >
      <div>
        <UIcon
          name="i-lucide-orbit"
          class="mx-auto size-10 text-dimmed"
        />
        <h2 class="mt-4 text-lg font-semibold text-highlighted">
          No ideas to connect yet
        </h2>
        <p class="mt-2 text-sm text-muted">
          Create notes and link them with <code>[[wikilinks]]</code> to grow this graph.
        </p>
        <UButton
          to="/notes/new"
          class="mt-5"
          icon="i-lucide-file-plus-2"
          label="Create a note"
        />
      </div>
    </div>

    <template v-else>
      <div class="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-default bg-elevated/60 p-2.5">
        <UInput
          v-model="query"
          class="min-w-56 flex-1"
          icon="i-lucide-search"
          placeholder="Find a node…"
          aria-label="Find a graph node"
        />
        <USwitch
          v-model="showIsolated"
          label="Show isolated"
        />
        <div class="ml-auto flex items-center gap-1 border-l border-default pl-3">
          <UButton
            icon="i-lucide-minus"
            color="neutral"
            variant="ghost"
            size="sm"
            aria-label="Zoom out"
            :disabled="zoom <= 0.7"
            @click="zoom = Math.max(0.7, zoom - 0.15)"
          />
          <span class="w-10 text-center font-mono text-[11px] text-muted">{{ Math.round(zoom * 100) }}%</span>
          <UButton
            icon="i-lucide-plus"
            color="neutral"
            variant="ghost"
            size="sm"
            aria-label="Zoom in"
            :disabled="zoom >= 1.6"
            @click="zoom = Math.min(1.6, zoom + 0.15)"
          />
          <UButton
            icon="i-lucide-scan"
            color="neutral"
            variant="ghost"
            size="sm"
            aria-label="Reset graph view"
            @click="zoom = 1; selectedId = undefined"
          />
        </div>
      </div>

      <div class="grid flex-1 gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <VaultGraphCanvas
          :nodes="visibleNodes"
          :edges="visibleEdges"
          :selected-id="selectedId"
          :matching-ids="matchingIds"
          :zoom="zoom"
          @select="selectedId = $event"
          @open="openNote"
        />

        <aside class="rounded-2xl border border-default bg-elevated/40 p-5">
          <template v-if="selectedNode">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                  Selected node
                </p>
                <h2 class="mt-2 truncate text-lg font-semibold text-highlighted">
                  {{ selectedNode.title }}
                </h2>
              </div>
              <UButton
                icon="i-lucide-arrow-up-right"
                color="neutral"
                variant="ghost"
                size="sm"
                :aria-label="`Open ${selectedNode.title}`"
                @click="openNote(selectedNode.id)"
              />
            </div>
            <p class="mt-2 break-all font-mono text-xs leading-5 text-muted">
              {{ selectedNode.path }}
            </p>
            <dl class="mt-6 grid grid-cols-2 gap-3">
              <div class="rounded-xl bg-muted/50 p-3">
                <dt class="text-[10px] uppercase tracking-wider text-muted">
                  Incoming
                </dt>
                <dd class="mt-1 text-xl font-semibold text-highlighted">
                  {{ selectedNode.incoming }}
                </dd>
              </div>
              <div class="rounded-xl bg-muted/50 p-3">
                <dt class="text-[10px] uppercase tracking-wider text-muted">
                  Outgoing
                </dt>
                <dd class="mt-1 text-xl font-semibold text-highlighted">
                  {{ selectedNode.outgoing }}
                </dd>
              </div>
            </dl>
            <div
              v-if="selectedNode.tags.length"
              class="mt-5 flex flex-wrap gap-1.5"
            >
              <NuxtLink
                v-for="tag in selectedNode.tags"
                :key="tag"
                :to="{ path: '/tags', query: { tag } }"
                class="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-toned transition hover:bg-primary/15 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
              >
                #{{ tag }}
              </NuxtLink>
            </div>
          </template>
          <div
            v-else
            class="flex h-full min-h-36 flex-col items-center justify-center text-center"
          >
            <UIcon
              name="i-lucide-mouse-pointer-2"
              class="size-6 text-dimmed"
            />
            <p class="mt-3 text-sm font-medium text-toned">
              Select a node
            </p>
            <p class="mt-1 text-xs leading-5 text-muted">
              Inspect its links, then double-click or press Enter to open the note.
            </p>
          </div>
        </aside>
      </div>
    </template>
  </section>
</template>
