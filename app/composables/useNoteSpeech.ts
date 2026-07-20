import type { MaybeRefOrGetter } from 'vue'

type SpeechStatus = 'idle' | 'playing' | 'paused'

interface UseNoteSpeechOptions {
  text: MaybeRefOrGetter<string>
  language: MaybeRefOrGetter<string>
}

export function useNoteSpeech(options: UseNoteSpeechOptions) {
  const supported = shallowRef<boolean | null>(null)
  const status = shallowRef<SpeechStatus>('idle')
  const voices = shallowRef<readonly SpeechSynthesisVoice[]>([])
  const selectedVoice = computed(() => {
    const language = toValue(options.language).toLowerCase()
    const languageBase = language.split('-')[0]
    const localVoices = voices.value.filter(voice => voice.localService)
    return localVoices.find(voice => voice.lang.toLowerCase() === language)
      ?? localVoices.find(voice => voice.lang.toLowerCase().split('-')[0] === languageBase)
  })
  let session = 0
  function updateVoices() {
    voices.value = window.speechSynthesis.getVoices()
  }

  onMounted(() => {
    supported.value = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
    if (!supported.value) return
    updateVoices()
    window.speechSynthesis.addEventListener('voiceschanged', updateVoices)
  })

  function stop() {
    session += 1
    if (supported.value) window.speechSynthesis.cancel()
    status.value = 'idle'
  }

  function speakChunk(chunks: readonly string[], index: number, activeSession: number, language: string) {
    if (activeSession !== session || index >= chunks.length) {
      if (activeSession === session) status.value = 'idle'
      return
    }

    const utterance = new SpeechSynthesisUtterance(chunks[index])
    utterance.lang = language
    utterance.voice = selectedVoice.value ?? null
    utterance.onend = () => speakChunk(chunks, index + 1, activeSession, language)
    utterance.onerror = () => {
      if (activeSession === session) status.value = 'idle'
    }
    window.speechSynthesis.speak(utterance)
  }

  function play() {
    if (!supported.value || !selectedVoice.value) return
    if (status.value === 'paused') {
      window.speechSynthesis.resume()
      status.value = 'playing'
      return
    }

    stop()
    const chunks = splitSpeechText(toValue(options.text))
    if (!chunks.length) return
    const activeSession = ++session
    status.value = 'playing'
    speakChunk(chunks, 0, activeSession, toValue(options.language))
  }

  function pause() {
    if (!supported.value || status.value !== 'playing') return
    window.speechSynthesis.pause()
    status.value = 'paused'
  }

  watch([() => toValue(options.text), () => toValue(options.language)], () => {
    if (status.value !== 'idle') stop()
  })
  onBeforeUnmount(() => {
    if (supported.value) window.speechSynthesis.removeEventListener('voiceschanged', updateVoices)
    stop()
  })

  return {
    supported: readonly(supported),
    voiceAvailable: computed(() => Boolean(selectedVoice.value)),
    status: readonly(status),
    play,
    pause,
    stop
  }
}
