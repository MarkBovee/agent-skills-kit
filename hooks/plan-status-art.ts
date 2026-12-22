// SVG art for the plan status pane: line icons, the progress ring and the slim slice bars. Pure string builders.
// Colors are fixed mid-tones, because a drawn SVG cannot read the theme; each one stays legible on light and dark.

export const TONES = {
  accent: '#e07a53',
  accentEnd: '#f4b860',
  done: '#2fbf71',
  doneEnd: '#4fd1c5',
  muted: '#8f8d86',
  danger: '#e5534b',
  info: '#5b9dd9',
  warn: '#e0a030',
} as const

export type Tone = keyof typeof TONES

export type IconName = 'check' | 'progress' | 'todo' | 'next' | 'trash' | 'archive' | 'eye' | 'refresh' | 'file' | 'warning' | 'open' | 'closed'

// Path data on a 24x24 grid, drawn as round-capped strokes.
const ICON_PATHS: Record<IconName, string> = {
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/>',
  progress: '<circle cx="12" cy="12" r="9" opacity=".35"/><path d="M12 3a9 9 0 0 1 0 18"/><circle cx="12" cy="12" r="2.5"/>',
  todo: '<circle cx="12" cy="12" r="9" stroke-dasharray="3.5 3.5"/>',
  next: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8m-3.5-3.5L16 12l-3.5 3.5"/>',
  trash: '<path d="M4 7h16M10 11v6m4-6v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  archive: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8M10 12h4"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8m0-4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16m0 4v-4h-4"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5zm0 0v5h5M9 13h6m-6 4h6"/>',
  warning: '<path d="M12 4 2.5 20h19L12 4zm0 6v4m0 3h.01"/>',
  open: '<path d="m6 9 6 6 6-6"/>',
  closed: '<path d="m9 6 6 6-6 6"/>',
}

// One line icon in a tone, at the given pixel size.
export function iconSvg(name: IconName, tone: Tone, size = 16): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${TONES[tone]}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS[name]}</svg>`
}

// Share done of total as a fraction between 0 and 1; a plan without items counts as 0.
export function fractionOf(done: number, total: number): number {
  return total === 0 ? 0 : Math.min(1, done / total)
}

// The hero drawing: a gradient progress ring with the percentage, and the done, open and slice figures beside it.
export function heroSvg(done: number, total: number, slicesDone: number, slices: number): string {
  const fraction = fractionOf(done, total)
  const [from, to] = fraction === 1 ? [TONES.done, TONES.doneEnd] : [TONES.accent, TONES.accentEnd]
  const length = 2 * Math.PI * 46
  // One figure with its caption, stacked at a horizontal position.
  const figure = (x: number, value: string, caption: string, color: string) =>
    `<text x="${x}" y="58" font-size="28" font-weight="700" fill="${color}">${value}</text><text x="${x}" y="78" font-size="12" fill="${TONES.muted}">${caption}</text>`
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="340" height="112" viewBox="0 0 340 112" font-family="system-ui,sans-serif">` +
    `<defs><linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>` +
    `<circle cx="56" cy="56" r="46" fill="none" stroke="${TONES.muted}" stroke-opacity=".22" stroke-width="11"/>` +
    `<circle cx="56" cy="56" r="46" fill="none" stroke="url(#ring)" stroke-width="11" stroke-linecap="round" stroke-dasharray="${(fraction * length).toFixed(1)} ${length.toFixed(1)}" transform="rotate(-90 56 56)">` +
    `<animate attributeName="stroke-dasharray" from="0 ${length.toFixed(1)}" to="${(fraction * length).toFixed(1)} ${length.toFixed(1)}" dur=".7s" fill="freeze"/></circle>` +
    `<text x="56" y="63" text-anchor="middle" font-size="22" font-weight="700" fill="url(#ring)">${Math.round(fraction * 100)}%</text>` +
    figure(130, String(done), 'done', TONES.done) +
    figure(200, String(total - done), 'open', TONES.accent) +
    figure(270, `${slicesDone}/${slices}`, 'slices', TONES.info) +
    `</svg>`
  )
}

// A slim rounded progress bar for a slice or a plan row.
export function barSvg(done: number, total: number, width = 72): string {
  const fraction = fractionOf(done, total)
  const color = fraction === 1 ? TONES.done : TONES.accent
  const filled = fraction === 0 ? 0 : Math.max(6, fraction * width)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="6" viewBox="0 0 ${width} 6"><rect width="${width}" height="6" rx="3" fill="${TONES.muted}" fill-opacity=".22"/><rect width="${filled.toFixed(1)}" height="6" rx="3" fill="${color}"/></svg>`
}
