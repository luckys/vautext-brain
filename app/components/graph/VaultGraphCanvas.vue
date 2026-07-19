<script setup lang="ts">
import type { NoteGraphEdge, NoteGraphNode } from '~/utils/note-graph'

const { $ts } = useI18n()

const props = defineProps<{
  nodes: readonly NoteGraphNode[]
  edges: readonly NoteGraphEdge[]
  selectedId?: string
  matchingIds: ReadonlySet<string>
  zoom: number
}>()
const emit = defineEmits<{
  select: [id: string]
  open: [id: string]
}>()

const hoveredId = shallowRef<string>()
const nodeById = computed(() => new Map(props.nodes.map(node => [node.id, node])))
const focusId = computed(() => hoveredId.value || props.selectedId)
const relatedIds = computed(() => {
  const ids = new Set<string>()
  if (!focusId.value) return ids
  ids.add(focusId.value)
  for (const edge of props.edges) {
    if (edge.sourceId === focusId.value) ids.add(edge.targetId)
    if (edge.targetId === focusId.value) ids.add(edge.sourceId)
  }
  return ids
})

function edgePath(edge: NoteGraphEdge) {
  const source = nodeById.value.get(edge.sourceId)
  const target = nodeById.value.get(edge.targetId)
  if (!source || !target) return ''
  if (source.id === target.id) return `M ${source.x} ${source.y - 9} a 15 15 0 1 1 1 0`
  return `M ${source.x} ${source.y} L ${target.x} ${target.y}`
}

function edgeActive(edge: NoteGraphEdge) {
  return focusId.value === edge.sourceId || focusId.value === edge.targetId
}

function nodeMuted(node: NoteGraphNode) {
  if (props.matchingIds.size && !props.matchingIds.has(node.id)) return true
  return relatedIds.value.size > 0 && !relatedIds.value.has(node.id)
}

function showLabel(node: NoteGraphNode) {
  return node.degree > 1 || props.matchingIds.has(node.id) || relatedIds.value.has(node.id)
}

function openNode(nodeId: string) {
  emit('select', nodeId)
  emit('open', nodeId)
}
</script>

<template>
  <div class="relative min-h-[32rem] overflow-hidden rounded-2xl border border-default bg-elevated/35 shadow-inner">
    <svg
      class="absolute inset-0 size-full"
      viewBox="0 0 1200 760"
      role="img"
      :aria-label="$ts('graph.canvas')"
    >
      <defs>
        <pattern
          id="graph-grid"
          width="32"
          height="32"
          patternUnits="userSpaceOnUse"
        >
          <circle
            cx="1"
            cy="1"
            r="1"
            fill="currentColor"
            class="text-default/50"
          />
        </pattern>
        <radialGradient id="graph-glow">
          <stop
            offset="0%"
            stop-color="var(--ui-primary)"
            stop-opacity="0.12"
          />
          <stop
            offset="70%"
            stop-color="var(--ui-primary)"
            stop-opacity="0"
          />
        </radialGradient>
      </defs>
      <rect
        width="1200"
        height="760"
        fill="url(#graph-grid)"
      />
      <circle
        cx="600"
        cy="380"
        r="360"
        fill="url(#graph-glow)"
      />

      <g :transform="`translate(600 380) scale(${props.zoom}) translate(-600 -380)`">
        <g aria-hidden="true">
          <path
            v-for="edge in props.edges"
            :key="edge.id"
            :d="edgePath(edge)"
            fill="none"
            :stroke="edgeActive(edge) ? 'var(--ui-primary)' : 'var(--ui-border)'"
            :stroke-width="edgeActive(edge) ? 2.5 : 1.2"
            :opacity="focusId && !edgeActive(edge) ? 0.18 : 0.75"
            class="transition-all duration-200"
          />
        </g>

        <g
          v-for="node in props.nodes"
          :key="node.id"
          role="link"
          tabindex="0"
          :aria-label="$ts('graph.openNode', { title: node.title })"
          class="cursor-pointer outline-none"
          :class="nodeMuted(node) ? 'opacity-20' : 'opacity-100'"
          @mouseenter="hoveredId = node.id"
          @mouseleave="hoveredId = undefined"
          @focus="hoveredId = node.id"
          @blur="hoveredId = undefined"
          @click="emit('select', node.id)"
          @dblclick="openNode(node.id)"
          @keydown.enter.prevent="openNode(node.id)"
          @keydown.space.prevent="emit('select', node.id)"
        >
          <circle
            :cx="node.x"
            :cy="node.y"
            :r="selectedId === node.id || hoveredId === node.id ? 12 : 7 + Math.min(node.degree, 4)"
            :fill="selectedId === node.id || hoveredId === node.id ? 'var(--ui-primary)' : node.degree ? 'var(--ui-text-highlighted)' : 'var(--ui-text-muted)'"
            stroke="var(--ui-bg)"
            stroke-width="3"
            class="transition-all duration-200"
          />
          <circle
            v-if="selectedId === node.id"
            :cx="node.x"
            :cy="node.y"
            r="20"
            fill="none"
            stroke="var(--ui-primary)"
            stroke-width="1.5"
            opacity="0.45"
          />
          <text
            v-if="showLabel(node)"
            :x="node.x"
            :y="node.y + 25"
            text-anchor="middle"
            fill="var(--ui-text-highlighted)"
            class="pointer-events-none select-none text-[13px] font-medium"
          >
            {{ node.title.length > 28 ? `${node.title.slice(0, 27)}…` : node.title }}
          </text>
        </g>
      </g>
    </svg>
  </div>
</template>
