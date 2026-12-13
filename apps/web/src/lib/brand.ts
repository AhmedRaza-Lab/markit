// Brand colours as plain hex, for places that cannot read CSS variables: the ID card canvas and print windows.
// Same values as the tokens in index.css (Design System v3, from the logo). Change both together.
export const BRAND = {
  primary: '#3a2fa0', // logo indigo
  green: '#23c55e', // logo check
  ink: '#15123a',
  muted: '#55527a',
  faint: '#8986a6',
  line: '#d2cfea',
  soft: '#efeef9',
} as const

// Fonts for print windows; they fall back to system fonts when the page font is not installed.
export const PRINT_FONT = "'Inter Variable', Inter, system-ui, sans-serif"
export const PRINT_DISPLAY_FONT = "'Lexend Variable', Lexend, 'Inter Variable', system-ui, sans-serif"
