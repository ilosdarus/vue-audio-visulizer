<template>
  <canvas
    ref="canvasRef"
    :width="computedWidth"
    :height="computedHeight"
    class="waveform-visualizer"
  ></canvas>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, computed } from 'vue'

interface Props {
  analyser?: AnalyserNode | null
  audioContext?: AudioContext | null
  width?: number
  height?: number
  backgroundColor?: string
  color?: string
}

const props = withDefaults(defineProps<Props>(), {
  width: 800,
  height: 300,
  backgroundColor: '#1a1a2e',
  color: '#00ff88'
})

const canvasRef = ref<HTMLCanvasElement | null>(null)
const animationFrameId = ref<number>(0)
const smoothedData = ref<Float32Array | null>(null)

const computedWidth = computed(() => props.width)
const computedHeight = computed(() => props.height)

const SMOOTHING_FACTOR = 0.15
const DISPLAY_POINTS = 256

const initSmoothedData = () => {
  smoothedData.value = new Float32Array(DISPLAY_POINTS).fill(128)
}

const getAverageValue = (dataArray: Uint8Array, startIndex: number, endIndex: number): number => {
  if (startIndex >= endIndex) return dataArray[Math.min(startIndex, dataArray.length - 1)] || 128
  
  let sum = 0
  let count = 0
  for (let i = startIndex; i < endIndex && i < dataArray.length; i++) {
    sum += dataArray[i]
    count++
  }
  return count > 0 ? sum / count : 128
}

const lerp = (current: number, target: number, t: number): number => {
  return current + (target - current) * t
}

const draw = () => {
  const canvas = canvasRef.value
  const analyser = props.analyser
  const audioContext = props.audioContext

  if (!canvas || !analyser || !audioContext) {
    animationFrameId.value = requestAnimationFrame(draw)
    return
  }

  if (!smoothedData.value) {
    initSmoothedData()
  }

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const bufferLength = analyser.frequencyBinCount
  const dataArray = new Uint8Array(bufferLength)
  analyser.getByteTimeDomainData(dataArray)

  ctx.fillStyle = props.backgroundColor
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  const step = bufferLength / DISPLAY_POINTS

  ctx.lineWidth = 3
  ctx.strokeStyle = props.color
  ctx.shadowBlur = 15
  ctx.shadowColor = props.color

  ctx.beginPath()

  const sliceWidth = canvas.width * 1.0 / DISPLAY_POINTS
  let x = 0

  for (let i = 0; i < DISPLAY_POINTS; i++) {
    const startIndex = Math.floor(i * step)
    const endIndex = Math.floor((i + 1) * step)
    const targetValue = getAverageValue(dataArray, startIndex, endIndex)
    
    if (smoothedData.value) {
      smoothedData.value[i] = lerp(smoothedData.value[i], targetValue, SMOOTHING_FACTOR)
    }

    const v = (smoothedData.value?.[i] || 128) / 128.0
    const y = v * canvas.height / 2

    if (i === 0) {
      ctx.moveTo(x, y)
    } else {
      ctx.lineTo(x, y)
    }

    x += sliceWidth
  }

  ctx.lineTo(canvas.width, canvas.height / 2)
  ctx.stroke()

  animationFrameId.value = requestAnimationFrame(draw)
}

const stopAnimation = () => {
  if (animationFrameId.value) {
    cancelAnimationFrame(animationFrameId.value)
    animationFrameId.value = 0
  }
}

watch(() => props.analyser, (newAnalyser) => {
  stopAnimation()
  if (newAnalyser) {
    initSmoothedData()
    draw()
  }
})

onMounted(() => {
  initSmoothedData()
  draw()
})

onUnmounted(() => {
  stopAnimation()
})
</script>

<style scoped>
.waveform-visualizer {
  display: block;
  border-radius: 8px;
  box-shadow: 0 4px 20px rgba(0, 255, 136, 0.1);
}
</style>
