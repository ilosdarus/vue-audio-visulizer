<template>
  <canvas
    ref="canvasRef"
    :width="computedWidth"
    :height="computedHeight"
    class="spectrum-bars"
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
  barColor?: string
  peakColor?: string
  barCount?: number
}

const props = withDefaults(defineProps<Props>(), {
  width: 800,
  height: 300,
  backgroundColor: '#1a1a2e',
  barColor: '#00ff88',
  peakColor: '#ffcc00',
  barCount: 64
})

const canvasRef = ref<HTMLCanvasElement | null>(null)
const animationFrameId = ref<number>(0)
const peakValues = ref<number[]>([])
const peakVelocities = ref<number[]>([])
const currentBarHeights = ref<number[]>([])

const computedWidth = computed(() => props.width)
const computedHeight = computed(() => props.height)

const SMOOTHING_FACTOR = 0.15

const initValues = () => {
  peakValues.value = new Array(props.barCount).fill(0)
  peakVelocities.value = new Array(props.barCount).fill(0)
  currentBarHeights.value = new Array(props.barCount).fill(0)
}

const getFrequencyBins = (barIndex: number, totalBars: number, binCount: number): { start: number, end: number } => {
  const logMin = Math.log(1)
  const logMax = Math.log(binCount)
  
  const startRatio = Math.log(barIndex + 1) / Math.log(totalBars + 1)
  const endRatio = Math.log(barIndex + 2) / Math.log(totalBars + 1)
  
  const start = Math.floor(startRatio * binCount)
  const end = Math.floor(endRatio * binCount)
  
  return { 
    start: Math.max(0, start), 
    end: Math.min(end, binCount) 
  }
}

const getAverageFrequency = (dataArray: Uint8Array, startIndex: number, endIndex: number): number => {
  if (startIndex >= endIndex) {
    const idx = Math.min(startIndex, dataArray.length - 1)
    return dataArray[idx] || 0
  }
  
  let sum = 0
  let count = 0
  for (let i = startIndex; i < endIndex && i < dataArray.length; i++) {
    sum += dataArray[i]
    count++
  }
  return count > 0 ? sum / count : 0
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

  if (peakValues.value.length === 0) {
    initValues()
  }

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const bufferLength = analyser.frequencyBinCount
  const dataArray = new Uint8Array(bufferLength)
  analyser.getByteFrequencyData(dataArray)

  ctx.fillStyle = props.backgroundColor
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  const barWidth = (canvas.width / props.barCount) * 0.85
  let x = 0

  const gravity = 1.5
  const peakDamping = 0.985
  const peakThreshold = 0.5

  for (let i = 0; i < props.barCount; i++) {
    const bins = getFrequencyBins(i, props.barCount, bufferLength)
    const value = getAverageFrequency(dataArray, bins.start, bins.end)
    
    const normalizedValue = value / 255
    const boostedValue = Math.pow(normalizedValue, 0.7)
    const targetBarHeight = boostedValue * canvas.height * 0.9

    if (currentBarHeights.value.length > i) {
      currentBarHeights.value[i] = lerp(
        currentBarHeights.value[i],
        targetBarHeight,
        SMOOTHING_FACTOR
      )
    }

    const barHeight = currentBarHeights.value[i] || 0

    if (barHeight > peakValues.value[i]) {
      peakValues.value[i] = barHeight
      peakVelocities.value[i] = 0
    } else {
      peakVelocities.value[i] += gravity
      peakValues.value[i] -= peakVelocities.value[i]
      peakValues.value[i] *= peakDamping

      if (peakValues.value[i] < peakThreshold) {
        peakValues.value[i] = 0
      }
    }

    const gradient = ctx.createLinearGradient(0, canvas.height, 0, canvas.height - barHeight)
    gradient.addColorStop(0, props.barColor)
    gradient.addColorStop(1, props.barColor + '60')

    ctx.fillStyle = gradient
    ctx.shadowBlur = 10
    ctx.shadowColor = props.barColor

    const roundedBarHeight = Math.max(barHeight, 2)
    const barX = x + (canvas.width / props.barCount - barWidth) / 2
    roundRect(ctx, barX, canvas.height - roundedBarHeight, barWidth, roundedBarHeight, 4)
    ctx.fill()

    if (peakValues.value[i] > 0) {
      ctx.fillStyle = props.peakColor
      ctx.shadowColor = props.peakColor
      ctx.shadowBlur = 8
      roundRect(ctx, barX, canvas.height - peakValues.value[i] - 6, barWidth, 6, 3)
      ctx.fill()
    }

    ctx.shadowBlur = 0
    x += canvas.width / props.barCount
  }

  animationFrameId.value = requestAnimationFrame(draw)
}

const roundRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) => {
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + width - radius, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius)
  ctx.lineTo(x + width, y + height - radius)
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height)
  ctx.lineTo(x + radius, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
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
    initValues()
    draw()
  }
})

watch(() => props.barCount, () => {
  initValues()
})

onMounted(() => {
  initValues()
  draw()
})

onUnmounted(() => {
  stopAnimation()
})
</script>

<style scoped>
.spectrum-bars {
  display: block;
  border-radius: 8px;
  box-shadow: 0 4px 20px rgba(0, 255, 136, 0.1);
}
</style>
