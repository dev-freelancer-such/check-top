/**
 * Chuông báo nhẹ kiểu app chat (2 nốt ngân, "ding–ding") — tự tổng hợp bằng
 * Web Audio, không cần file âm thanh.
 *
 * Trình duyệt chỉ cho phát tiếng sau khi người dùng đã tương tác với trang,
 * nên `initSound()` mở khoá AudioContext ở lần click/gõ phím đầu tiên — nhờ đó
 * chuông vẫn kêu khi lượt quét xong lúc người dùng đang ở tab khác.
 */

/** Nốt (Hz) và thời điểm bắt đầu (giây) của chuông. */
const CHIME_NOTES: readonly { frequency: number; startAt: number }[] = [
  { frequency: 987.77, startAt: 0 }, // B5
  { frequency: 1318.51, startAt: 0.11 }, // E6
]
const NOTE_DURATION_S = 0.9
const MASTER_VOLUME = 0.16

let audioContext: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null
  audioContext ??= new AudioContext()
  return audioContext
}

/** Gọi 1 lần lúc khởi động app. */
export function initSound(): void {
  function unlock(): void {
    void getAudioContext()?.resume()
    window.removeEventListener('pointerdown', unlock)
    window.removeEventListener('keydown', unlock)
  }
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('keydown', unlock)
}

function playNote(
  context: AudioContext,
  output: AudioNode,
  frequency: number,
  startTime: number,
): void {
  // Âm chính + bội âm nhẹ cho tiếng "chuông" trong hơn sine trơn
  for (const [ratio, level] of [
    [1, 1],
    [2.01, 0.18],
  ] as const) {
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.value = frequency * ratio
    gain.gain.setValueAtTime(0, startTime)
    gain.gain.linearRampToValueAtTime(level, startTime + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + NOTE_DURATION_S)
    oscillator.connect(gain).connect(output)
    oscillator.start(startTime)
    oscillator.stop(startTime + NOTE_DURATION_S)
  }
}

export function playChime(): void {
  const context = getAudioContext()
  if (!context) return
  try {
    void context.resume()
    const master = context.createGain()
    master.gain.value = MASTER_VOLUME
    master.connect(context.destination)
    const now = context.currentTime + 0.02
    for (const note of CHIME_NOTES) {
      playNote(context, master, note.frequency, now + note.startAt)
    }
  } catch (error) {
    console.warn('Cannot play chime', error)
  }
}
