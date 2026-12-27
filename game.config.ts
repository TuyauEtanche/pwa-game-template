/** The one place for this game's identity. The manifest, page title, storage names and caches come from it. */
export interface GameConfig {
  /** Lower-case letters, digits and dashes. Unique among all games on the same GitHub Pages origin. */
  id: string
  name: string
  themeColor: string
  backgroundColor: string
  accentColor: string
  orientation: 'portrait' | 'landscape' | 'any'
  /** Where the game can be played. 'iphone' means touch screens, 'desktop' mouse and trackpad. */
  platforms: 'iphone' | 'desktop' | 'both'
}

const config: GameConfig = {
  id: 'pwa-game-template',
  name: 'Tap the Target',
  themeColor: '#101820',
  backgroundColor: '#101820',
  accentColor: '#ff6b4a',
  orientation: 'portrait',
  platforms: 'both',
}

export default config
