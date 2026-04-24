import { ref, onUnmounted } from 'vue'
import type { AudioManagerState } from '@/types'

export function useAudioManager() {
  const audioContext = ref<AudioContext | null>(null)
  const analyser = ref<AnalyserNode | null>(null)
  const audioBuffer = ref<AudioBuffer | null>(null)
  const sourceNode = ref<AudioBufferSourceNode | null>(null)
  const isPlaying = ref(false)
  const currentTime = ref(0)
  const duration = ref(0)
  const startTime = ref(0)
  const pausedAt = ref(0)

  let animationFrameId: number = 0

  const initAudioContext = () => {
    if (!audioContext.value) {
      audioContext.value = new (window.AudioContext || (window as any).webkitAudioContext)()
      analyser.value = audioContext.value.createAnalyser()
      analyser.value.fftSize = 2048
      analyser.value.connect(audioContext.value.destination)
    }
    return audioContext.value
  }

  const loadAudioFromFile = async (file: File): Promise<void> => {
    const context = initAudioContext()
    const arrayBuffer = await file.arrayBuffer()
    audioBuffer.value = await context.decodeAudioData(arrayBuffer)
    duration.value = audioBuffer.value.duration
    currentTime.value = 0
    pausedAt.value = 0
  }

  const play = (): void => {
    if (!audioContext.value || !analyser.value || !audioBuffer.value) return

    if (audioContext.value.state === 'suspended') {
      audioContext.value.resume()
    }

    stop()

    sourceNode.value = audioContext.value.createBufferSource()
    sourceNode.value.buffer = audioBuffer.value
    sourceNode.value.connect(analyser.value)
    sourceNode.value.start(0, pausedAt.value)
    startTime.value = audioContext.value.currentTime - pausedAt.value
    isPlaying.value = true

    updateCurrentTime()
  }

  const pause = (): void => {
    if (sourceNode.value && isPlaying.value) {
      sourceNode.value.stop()
      sourceNode.value = null
      isPlaying.value = false
      pausedAt.value = currentTime.value
    }
  }

  const stop = (): void => {
    if (sourceNode.value) {
      try {
        sourceNode.value.stop()
      } catch (e) {}
      sourceNode.value = null
    }
    isPlaying.value = false
  }

  const updateCurrentTime = (): void => {
    if (!isPlaying.value || !audioContext.value) return

    currentTime.value = audioContext.value.currentTime - startTime.value

    if (currentTime.value >= duration.value) {
      isPlaying.value = false
      currentTime.value = duration.value
      pausedAt.value = 0
      return
    }

    animationFrameId = requestAnimationFrame(updateCurrentTime)
  }

  const getTimeDomainData = (): Uint8Array => {
    if (!analyser.value) return new Uint8Array()
    const data = new Uint8Array(analyser.value.frequencyBinCount)
    analyser.value.getByteTimeDomainData(data)
    return data
  }

  const getFrequencyData = (): Uint8Array => {
    if (!analyser.value) return new Uint8Array()
    const data = new Uint8Array(analyser.value.frequencyBinCount)
    analyser.value.getByteFrequencyData(data)
    return data
  }

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const cleanup = (): void => {
    if (animationFrameId) {
      cancelAnimationFrame(animationFrameId)
    }
    stop()
    if (audioContext.value) {
      audioContext.value.close()
      audioContext.value = null
    }
    analyser.value = null
    audioBuffer.value = null
  }

  onUnmounted(() => {
    cleanup()
  })

  return {
    isPlaying,
    currentTime,
    duration,
    audioContext,
    analyser,
    audioBuffer,
    initAudioContext,
    loadAudioFromFile,
    play,
    pause,
    stop,
    getTimeDomainData,
    getFrequencyData,
    formatTime,
    cleanup
  }
}
