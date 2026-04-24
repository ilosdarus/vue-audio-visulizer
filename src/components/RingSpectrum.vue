<template>
  <canvas
    ref="canvasRef"
    :width="computedSize"
    :height="computedSize"
    class="ring-spectrum"
  ></canvas>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, computed } from 'vue'

interface Props {
  analyser?: AnalyserNode | null
  audioContext?: AudioContext | null
  size?: number
  backgroundColor?: string
  barColor?: string
  timeDisplay?: string
}

const props = withDefaults(defineProps<Props>(), {
  size: 400,
  backgroundColor: '#1a1a2e',
  barColor: '#00ff88',
  timeDisplay: ''
})

const canvasRef = ref<HTMLCanvasElement | null>(null)
const animationFrameId = ref<number>(0)
const currentBarHeights = ref<number[]>([])

const computedSize = computed(() => props.size)

const BAR_COUNT = 128
const SMOOTHING_FACTOR = 0.15

const initValues = () => {
  currentBarHeights.value = new Array(BAR_COUNT).fill(0)
}

const getFrequencyBins = (barIndex: number, totalBars: number, binCount: number): { start: number, end: number } => {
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

  if (currentBarHeights.value.length === 0) {
    initValues()
  }

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const bufferLength = analyser.frequencyBinCount
  const dataArray = new Uint8Array(bufferLength)
  analyser.getByteFrequencyData(dataArray)

  ctx.fillStyle = props.backgroundColor
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  const centerX = canvas.width / 2
  const centerY = canvas.height / 2
  const radius = Math.min(centerX, centerY) * 0.6
  const innerRadius = radius * 0.6
  const maxBarHeight = (radius - innerRadius) * 1.8

  for (let i = 0; i < BAR_COUNT; i++) {
    const bins = getFrequencyBins(i, BAR_COUNT, bufferLength)
    const value = getAverageFrequency(dataArray, bins.start, bins.end)
    
    const normalizedValue = value / 255
    const boostedValue = Math.pow(normalizedValue, 0.7)
    const targetBarHeight = boostedValue * maxBarHeight

    if (currentBarHeights.value.length > i) {
      currentBarHeights.value[i] = lerp(
        currentBarHeights.value[i],
        targetBarHeight,
        SMOOTHING_FACTOR
      )
    }

    const barHeight = currentBarHeights.value[i] || 0

    const angle = (i / BAR_COUNT) * Math.PI * 2 - Math.PI / 2
    const nextAngle = ((i + 1) / BAR_COUNT) * Math.PI * 2 - Math.PI / 2

    const innerX1 = centerX + Math.cos(angle) * innerRadius
    const innerY1 = centerY + Math.sin(angle) * innerRadius
    const innerX2 = centerX + Math.cos(nextAngle) * innerRadius
    const innerY2 = centerY + Math.sin(nextAngle) * innerRadius

    const outerX1 = centerX + Math.cos(angle) * (innerRadius + barHeight)
    const outerY1 = centerY + Math.sin(angle) * (innerRadius + barHeight)
    const outerX2 = centerX + Math.cos(nextAngle) * (innerRadius + barHeight)
    const outerY2 = centerY + Math.sin(nextAngle) * (innerRadius + barHeight)

    const gradient = ctx.createLinearGradient(innerX1, innerY1, outerX1, outerY1)
    gradient.addColorStop(0, props.barColor + '40')
    gradient.addColorStop(0.5, props.barColor)
    gradient.addColorStop(1, props.barColor + 'ff')

    ctx.fillStyle = gradient
    ctx.shadowBlur = 8
    ctx.shadowColor = props.barColor

    ctx.beginPath()
    ctx.moveTo(innerX1, innerY1)
    ctx.lineTo(outerX1, outerY1)
    ctx.lineTo(outerX2, outerY2)
    ctx.lineTo(innerX2, innerY2)
    ctx.closePath()
    ctx.fill()
  }

  ctx.shadowBlur = 0

  ctx.save()
  ctx.beginPath()
  ctx.arc(centerX, centerY, innerRadius - 5, 0, Math.PI * 2)
  ctx.clip()

  ctx.fillStyle = props.backgroundColor
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  const displayTime = props.timeDisplay || '0:00'
  const fontSize = innerRadius * 0.4

  ctx.fillStyle = '#ffffff'
  ctx.font = `bold ${fontSize}px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowBlur = 20
  ctx.shadowColor = props.barColor
  ctx.fillText(displayTime, centerX, centerY)

  ctx.font = `${fontSize * 0.3}px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`
  ctx.shadowBlur = 0
  ctx.fillStyle = '#888'
  ctx.fillText('CURRENT TIME', centerX, centerY + fontSize * 0.6)

  ctx.restore()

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
    initValues()
    draw()
  }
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
.ring-spectrum {
  display: block;
  border-radius: 8px;
  box-shadow: 0 4px 20px rgba(0, 255, 136, 0.1);
}
</style>
