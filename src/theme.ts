export const THEME_OPTIONS = [
  { value: 'default', label: 'Default' },
  { value: 'cyberpunk', label: 'Cyberpunk' },
  { value: 'bloodmoon', label: 'Blood Moon' },
  { value: 'ocean', label: 'Ocean' },
  { value: 'sunset', label: 'Sunset' },
  { value: 'darkula', label: 'Darcula' },
  { value: 'intellij', label: 'IntelliJ' },
  { value: 'earth', label: 'Earth' },
  { value: 'frost', label: 'Frost' },
  { value: 'blossom', label: 'Blossom' },
  { value: 'retro-light', label: 'RETRO — Light' },
  { value: 'retro-dark', label: 'RETRO — Dark' },
] as const

const THEME_VALUES = new Set<string>(THEME_OPTIONS.map(theme => theme.value))

export function applyTheme(theme: string) {
  const selected = THEME_VALUES.has(theme) ? theme : 'default'
  localStorage.setItem('theme', selected)

  if (selected === 'default') {
    document.documentElement.removeAttribute('data-theme')
  } else {
    document.documentElement.setAttribute('data-theme', selected)
  }
  return selected
}

export function initializeTheme() {
  const savedTheme = localStorage.getItem('theme') ?? 'default'
  const selected = THEME_VALUES.has(savedTheme) ? savedTheme : 'default'
  if (selected !== 'default') document.documentElement.setAttribute('data-theme', selected)
  return selected
}
