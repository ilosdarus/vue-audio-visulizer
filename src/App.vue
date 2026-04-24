<template>
  <div class="app">
    <header class="header">
      <h1>Vue Audio Visualizer</h1>
      <p class="subtitle">音频可视化组件库 Demo</p>
    </header>

    <div
      class="drop-zone"
      :class="{ 'is-dragging': isDragging, 'has-file': audioBuffer }"
      @dragover.prevent="handleDragOver"
      @dragenter.prevent="handleDragEnter"
      @dragleave.prevent="handleDragLeave"
      @drop.prevent="handleDrop"
    >
      <input
        ref="fileInput"
        type="file"
        accept="audio/*"
        class="file-input"
        @change="handleFileSelect"
      />
      <div class="drop-content">
        <svg v-if="!audioBuffer" class="upload-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
          <polyline points="17 8 12 3 7 8"/>
          <line x1="12" y1="3" x2="12" y2="15"/>
        </svg>
        <svg v-else class="music-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="9" cy="18" r="3"/>
          <circle cx="18" cy="16" r="3"/>
          <path d="M9 18V5l12-2v13"/>
        </svg>
        <p class="drop-text">
          {{ audioBuffer ? fileName : '拖拽音频文件到此处，或点击选择文件' }}
        </p>
        <p v-if="audioBuffer" class="drop-hint">点击此处可更换音频文件</p>
      </div>
    </div>

    <div v-if="audioBuffer" class="controls">
      <button class="control-btn play-btn" @click="togglePlay">
        <svg v-if="!isPlaying" viewBox="0 0 24 24" fill="currentColor">
          <polygon points="5,3 19,12 5,21"/>
        </svg>
        <svg v-else viewBox="0 0 24 24" fill="currentColor">
          <rect x="6" y="4" width="4" height="16"/>
          <rect x="14" y="4" width="4" height="16"/>
        </svg>
      </button>
      <button class="control-btn stop-btn" @click="handleStop">
        <svg viewBox="0 0 24 24" fill="currentColor">
          <rect x="4" y="4" width="16" height="16"/>
        </svg>
      </button>
      <div class="time-display">
        <span class="current-time">{{ formatTime(currentTime) }}</span>
        <span class="time-separator">/</span>
        <span class="total-time">{{ formatTime(duration) }}</span>
      </div>
    </div>

    <div v-if="audioBuffer" class="visualizers">
      <div class="visualizer-card">
        <h3 class="visualizer-title">波形可视化</h3>
        <WaveformVisualizer
          :analyser="analyser"
          :audio-context="audioContext"
          :width="800"
          :height="200"
        />
      </div>

      <div class="visualizer-card">
        <h3 class="visualizer-title">频谱柱状图</h3>
        <SpectrumBars
          :analyser="analyser"
          :audio-context="audioContext"
          :width="800"
          :height="250"
          :bar-count="80"
        />
      </div>

      <div class="visualizer-card ring-card">
        <h3 class="visualizer-title">环形频谱</h3>
        <RingSpectrum
          :analyser="analyser"
          :audio-context="audioContext"
          :size="350"
          :time-display="formatTime(currentTime)"
        />
      </div>
    </div>

    <div v-if="!audioBuffer" class="placeholder">
      <div class="placeholder-cards">
        <div class="placeholder-card">
          <h3 class="visualizer-title">波形可视化</h3>
          <div class="placeholder-visualizer">
            <svg class="placeholder-wave" viewBox="0 0 800 200" preserveAspectRatio="none">
              <path d="M0,100 Q100,50 200,100 T400,100 T600,100 T800,100" stroke="#00ff8880" stroke-width="3" fill="none"/>
            </svg>
          </div>
        </div>
        <div class="placeholder-card">
          <h3 class="visualizer-title">频谱柱状图</h3>
          <div class="placeholder-visualizer">
            <div class="placeholder-bars">
              <div v-for="i in 20" :key="i" class="placeholder-bar" :style="{ height: Math.random() * 80 + 20 + '%' }"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useAudioManager } from '@/composables/useAudioManager'
import WaveformVisualizer from '@/components/WaveformVisualizer.vue'
import SpectrumBars from '@/components/SpectrumBars.vue'
import RingSpectrum from '@/components/RingSpectrum.vue'

const fileInput = ref<HTMLInputElement | null>(null)
const isDragging = ref(false)
const fileName = ref('')

const {
  isPlaying,
  currentTime,
  duration,
  audioContext,
  analyser,
  audioBuffer,
  loadAudioFromFile,
  play,
  pause,
  stop,
  formatTime
} = useAudioManager()

const handleDragOver = () => {
  isDragging.value = true
}

const handleDragEnter = () => {
  isDragging.value = true
}

const handleDragLeave = () => {
  isDragging.value = false
}

const handleDrop = async (event: DragEvent) => {
  isDragging.value = false
  const files = event.dataTransfer?.files
  if (files && files.length > 0) {
    await loadFile(files[0])
  }
}

const handleFileSelect = async (event: Event) => {
  const target = event.target as HTMLInputElement
  const files = target.files
  if (files && files.length > 0) {
    await loadFile(files[0])
  }
}

const loadFile = async (file: File) => {
  if (!file.type.startsWith('audio/')) {
    alert('请选择音频文件')
    return
  }

  fileName.value = file.name
  stop()
  await loadAudioFromFile(file)
  play()
}

const togglePlay = () => {
  if (isPlaying.value) {
    pause()
  } else {
    play()
  }
}

const handleStop = () => {
  stop()
}
</script>

<style scoped>
.app {
  min-height: 100vh;
  padding: 40px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.header {
  text-align: center;
  margin-bottom: 40px;
}

.header h1 {
  font-size: 2.5rem;
  font-weight: 700;
  background: linear-gradient(135deg, #00ff88 0%, #00ccff 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  margin-bottom: 10px;
}

.subtitle {
  color: #888;
  font-size: 1rem;
}

.drop-zone {
  width: 100%;
  max-width: 600px;
  height: 120px;
  border: 3px dashed #333;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.3s ease;
  position: relative;
  margin-bottom: 30px;
}

.drop-zone:hover {
  border-color: #00ff88;
  background: rgba(0, 255, 136, 0.05);
}

.drop-zone.is-dragging {
  border-color: #00ff88;
  background: rgba(0, 255, 136, 0.1);
  transform: scale(1.02);
}

.drop-zone.has-file {
  border-style: solid;
  border-color: #00ff88;
}

.file-input {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}

.drop-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.upload-icon, .music-icon {
  width: 40px;
  height: 40px;
  color: #00ff88;
}

.drop-text {
  color: #ccc;
  font-size: 1rem;
  text-align: center;
}

.drop-hint {
  color: #666;
  font-size: 0.85rem;
}

.controls {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-bottom: 30px;
}

.control-btn {
  width: 50px;
  height: 50px;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s ease;
}

.play-btn {
  width: 60px;
  height: 60px;
  background: linear-gradient(135deg, #00ff88 0%, #00ccff 100%);
  box-shadow: 0 4px 20px rgba(0, 255, 136, 0.4);
}

.play-btn:hover {
  transform: scale(1.1);
  box-shadow: 0 6px 30px rgba(0, 255, 136, 0.6);
}

.play-btn svg {
  width: 24px;
  height: 24px;
  color: #1a1a2e;
  margin-left: 4px;
}

.play-btn svg:last-child {
  margin-left: 0;
}

.stop-btn {
  background: #333;
}

.stop-btn:hover {
  background: #444;
  transform: scale(1.1);
}

.stop-btn svg {
  width: 16px;
  height: 16px;
  color: #fff;
}

.time-display {
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: 'SF Mono', 'Fira Code', monospace;
}

.current-time {
  color: #00ff88;
  font-size: 1.2rem;
  font-weight: 600;
}

.time-separator {
  color: #666;
}

.total-time {
  color: #888;
  font-size: 1.2rem;
}

.visualizers {
  display: flex;
  flex-direction: column;
  gap: 30px;
  width: 100%;
  max-width: 840px;
}

.visualizer-card {
  background: rgba(255, 255, 255, 0.02);
  border-radius: 16px;
  padding: 24px;
  border: 1px solid rgba(255, 255, 255, 0.05);
}

.visualizer-title {
  font-size: 1.1rem;
  font-weight: 600;
  color: #fff;
  margin-bottom: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.visualizer-title::before {
  content: '';
  width: 4px;
  height: 16px;
  background: linear-gradient(180deg, #00ff88 0%, #00ccff 100%);
  border-radius: 2px;
}

.ring-card {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.placeholder {
  width: 100%;
  max-width: 840px;
}

.placeholder-cards {
  display: flex;
  flex-direction: column;
  gap: 30px;
}

.placeholder-card {
  background: rgba(255, 255, 255, 0.02);
  border-radius: 16px;
  padding: 24px;
  border: 1px solid rgba(255, 255, 255, 0.05);
  opacity: 0.5;
}

.placeholder-visualizer {
  width: 800px;
  height: 200px;
  background: #1a1a2e;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.placeholder-wave {
  width: 100%;
  height: 100%;
}

.placeholder-bars {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: 100%;
  padding: 20px;
}

.placeholder-bar {
  width: 8px;
  background: #00ff8840;
  border-radius: 4px 4px 0 0;
  transition: height 0.3s ease;
}
</style>
