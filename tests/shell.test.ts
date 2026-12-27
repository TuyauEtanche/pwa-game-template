/** Guards on the page, styles and project files; the e2e tests check behaviour. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import config from '../game.config'
import html from '../index.html?raw'
import css from '../src/style.css?raw'

const file = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url))

describe('iPhone page', () => {
  it('covers the screen so safe-area insets have values', () => {
    expect(html).toMatch(/name="viewport"[^>]*viewport-fit=cover/)
    expect(css).toContain('env(safe-area-inset-top)')
    expect(css).toContain('env(safe-area-inset-bottom)')
  })
  it('never scrolls or bounces', () => {
    expect(css).toMatch(/html,\s*body\s*{[^}]*overflow:\s*hidden;[^}]*overscroll-behavior:\s*none/)
    expect(css).toMatch(/height:\s*100vh;\s*height:\s*100dvh;/)
  })
  it('uses relative URLs only', () => {
    expect(html).not.toMatch(/(src|href)="\/|https?:\/\//)
  })
})

describe('project', () => {
  it('has a usable game ID', () => {
    expect(config.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })
  it('names the platforms it supports', () => {
    expect(['iphone', 'desktop', 'both']).toContain(config.platforms)
  })
  it.each([
    ['apple-touch-icon', 180],
    ['icon-192', 192],
    ['icon-512', 512],
    ['maskable-512', 512],
  ])('has %s at %i px', (name, size) => {
    const png = file(`public/icons/${name}.png`)
    expect(png.subarray(1, 4).toString()).toBe('PNG')
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size, size])
  })
  it('has a changelog entry for the current version', () => {
    const { version } = JSON.parse(file('package.json').toString()) as { version: string }
    expect(file('CHANGELOG.md').toString()).toContain(`## ${version}`)
  })
})
