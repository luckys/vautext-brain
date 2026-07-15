<script setup lang="ts">
const { notes, isLoading } = useNotes()
const toast = useToast()
const { opening: dailyNoteOpening, openDailyNote } = useDailyNote()
const recent = computed(() => notes.value.slice(0, 5))

async function openToday() {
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
</script>

<template>
  <div class="mx-auto flex min-h-full max-w-5xl flex-col justify-center px-6 py-24 sm:px-10">
    <div class="max-w-2xl">
      <div class="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
        <span class="size-1.5 rounded-full bg-primary" />
        Your thinking space
      </div>
      <h1 class="text-4xl font-semibold tracking-[-0.04em] text-highlighted sm:text-6xl">
        Ideas, connected.<br><span class="text-muted">Everything in reach.</span>
      </h1>
      <p class="mt-6 max-w-xl text-base leading-7 text-toned sm:text-lg">
        Capture fragments, develop thoughts, and keep your personal knowledge in a calm markdown workspace.
      </p>
      <div class="mt-8 flex flex-wrap gap-3">
        <UButton
          to="/notes/new"
          size="lg"
          icon="i-lucide-pen-line"
          label="Write a note"
        />
        <UButton
          size="lg"
          color="neutral"
          variant="outline"
          icon="i-lucide-calendar-days"
          label="Today's note"
          :loading="dailyNoteOpening"
          @click="openToday"
        />
        <UButton
          to="/tags"
          size="lg"
          color="neutral"
          variant="outline"
          icon="i-lucide-tags"
          label="Browse tags"
        />
        <UButton
          to="/graph"
          size="lg"
          color="neutral"
          variant="outline"
          icon="i-lucide-orbit"
          label="Explore graph"
        />
        <UButton
          v-if="recent[0]"
          :to="`/notes/${recent[0].id}`"
          size="lg"
          color="neutral"
          variant="outline"
          trailing-icon="i-lucide-arrow-right"
          label="Continue writing"
        />
      </div>
    </div>

    <section
      class="mt-16 border-t border-default pt-6"
      aria-labelledby="recent-heading"
    >
      <div class="flex items-center justify-between">
        <h2
          id="recent-heading"
          class="text-sm font-semibold text-highlighted"
        >
          Recently touched
        </h2>
        <span class="text-xs text-muted">{{ notes.length }} {{ notes.length === 1 ? 'note' : 'notes' }}</span>
      </div>
      <div
        v-if="isLoading"
        class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        <USkeleton
          v-for="i in 3"
          :key="i"
          class="h-24 rounded-xl"
        />
      </div>
      <div
        v-else-if="recent.length"
        class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        <NuxtLink
          v-for="note in recent"
          :key="note.id"
          :to="`/notes/${note.id}`"
          class="group rounded-xl border border-default bg-elevated/40 p-4 transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-primary"
        >
          <UIcon
            name="i-lucide-file-text"
            class="mb-5 size-5 text-primary"
          />
          <p class="truncate text-sm font-medium text-highlighted">{{ note.title }}</p>
          <p class="mt-1 truncate font-mono text-xs text-muted">{{ note.path }}</p>
        </NuxtLink>
      </div>
      <div
        v-else
        class="mt-4 rounded-xl border border-dashed border-default p-8 text-center text-sm text-muted"
      >
        No notes yet. Your first idea has a blank page waiting.
      </div>
    </section>
  </div>
</template>
