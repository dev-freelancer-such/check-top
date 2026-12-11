/**
 * Tone — bảng màu semantic + category dùng chung cho chip, avatar, icon tile,
 * badge, progress (4-system/01-DesignSystem §01 · §05).
 */
export type ToneEnumType =
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral'
  | 'terracotta'
  | 'olive'
  | 'bark'

interface ToneClassesInterface {
  /** Nền tint + chữ đậm (chip, icon tile) */
  soft: string
  /** Chỉ màu chữ / icon */
  text: string
  /** Nền đặc (dot, progress fill, timeline bar) */
  solid: string
}

/** Màu CSS thuần cho chỗ không dùng được class (conic-gradient, SVG fill). */
export const TONE_CSS_COLORS: Record<ToneEnumType, string> = {
  primary: 'var(--color-primary)',
  success: 'var(--color-success)',
  warning: 'var(--color-warning)',
  danger: 'var(--color-danger)',
  info: 'var(--color-info)',
  neutral: 'var(--color-track)',
  terracotta: 'var(--color-terracotta)',
  olive: 'var(--color-olive)',
  bark: 'var(--color-bark)',
}

export const TONE_CLASSES: Record<ToneEnumType, ToneClassesInterface> = {
  primary: {
    soft: 'bg-primary-soft text-primary',
    text: 'text-primary',
    solid: 'bg-primary',
  },
  success: {
    soft: 'bg-success-soft text-success',
    text: 'text-success',
    solid: 'bg-success',
  },
  warning: {
    soft: 'bg-warning-soft text-warning',
    text: 'text-warning',
    solid: 'bg-warning',
  },
  danger: {
    soft: 'bg-danger-soft text-danger',
    text: 'text-danger',
    solid: 'bg-danger',
  },
  info: {
    soft: 'bg-info-soft text-info',
    text: 'text-info',
    solid: 'bg-info',
  },
  neutral: {
    soft: 'bg-surface-muted text-muted-foreground',
    text: 'text-muted-foreground',
    solid: 'bg-muted-foreground',
  },
  terracotta: {
    soft: 'bg-terracotta-soft text-terracotta',
    text: 'text-terracotta',
    solid: 'bg-terracotta',
  },
  olive: {
    soft: 'bg-olive-soft text-olive',
    text: 'text-olive',
    solid: 'bg-olive',
  },
  bark: {
    soft: 'bg-bark-soft text-bark',
    text: 'text-bark',
    solid: 'bg-bark',
  },
}
