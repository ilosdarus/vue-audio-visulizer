export interface AudioVisualizerProps {
  audioSource?: AudioBufferSourceNode | MediaElementAudioSourceNode
  audioContext?: AudioContext
  width?: number
  height?: number
  backgroundColor?: string
  color?: string
}

export interface AudioManagerState {
  isPlaying: boolean
  currentTime: number
  duration: number
  audioContext: AudioContext | null
  analyser: AnalyserNode | null
  audioBuffer: AudioBuffer | null
}
