<script setup lang="ts">
const props = defineProps<{ markdown: string }>()
const { locale } = useI18nLocale()
const { $ts } = useI18n()
const interfaceLocale = computed(() => locale.value ?? 'en')
const speechText = computed(() => markdownToSpeechText(props.markdown))
const truncated = computed(() => props.markdown.length > MAX_SPEECH_CHARACTERS)
const language = computed(() => detectNoteLanguage(props.markdown, interfaceLocale.value === 'es' ? 'es-ES' : 'en-US'))
const languageName = computed(() => {
  try {
    return new Intl.DisplayNames([interfaceLocale.value], { type: 'language' }).of(language.value) ?? language.value
  } catch {
    return language.value
  }
})
const { supported, voiceAvailable, status, play, pause, stop } = useNoteSpeech({ text: speechText, language })
const headingId = useId()
</script>

<template>
  <section
    class="flex items-center gap-1"
    :aria-labelledby="headingId"
  >
    <h2
      :id="headingId"
      class="sr-only"
    >
      {{ $ts('speech.title') }}
    </h2>
    <template v-if="supported === true && voiceAvailable">
      <UButton
        v-if="status !== 'playing'"
        :icon="status === 'paused' ? 'i-lucide-play' : 'i-lucide-volume-2'"
        color="primary"
        variant="ghost"
        size="sm"
        :aria-label="$ts(status === 'paused' ? 'speech.resume' : 'speech.listen')"
        :title="$ts('speech.language', { language: languageName })"
        :disabled="!speechText"
        @click="play"
      />
      <UButton
        v-else
        icon="i-lucide-pause"
        color="primary"
        variant="ghost"
        size="sm"
        :aria-label="$ts('speech.pause')"
        @click="pause"
      />
      <UButton
        v-if="status !== 'idle'"
        icon="i-lucide-square"
        color="neutral"
        variant="ghost"
        size="sm"
        :aria-label="$ts('speech.stop')"
        @click="stop"
      />
      <span class="hidden text-[11px] text-dimmed sm:inline">{{ languageName }}</span>
      <span
        v-if="truncated"
        class="sr-only"
      >{{ $ts('speech.truncated') }}</span>
    </template>
    <UIcon
      v-else-if="supported === true"
      name="i-lucide-volume-x"
      class="size-5 text-dimmed"
      aria-hidden="true"
      :title="$ts('speech.noLocalVoice', { language: languageName })"
    />
    <span
      v-if="supported === true && !voiceAvailable"
      class="sr-only"
      role="status"
    >{{ $ts('speech.noLocalVoice', { language: languageName }) }}</span>
    <UIcon
      v-if="supported === false"
      name="i-lucide-volume-x"
      class="size-5 text-dimmed"
      aria-hidden="true"
      :title="$ts('speech.unsupported')"
    />
    <span
      v-if="supported === false"
      class="sr-only"
      role="status"
    >{{ $ts('speech.unsupported') }}</span>
  </section>
</template>
