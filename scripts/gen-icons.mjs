#!/usr/bin/env node
/** Redraws the placeholder icons from the colours in game.config.ts. */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { writeIcons } from './lib/icons.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const config = readFileSync(`${root}/game.config.ts`, 'utf8')
const color = key => config.match(new RegExp(`${key}: '(#[0-9a-fA-F]{6})'`))[1]
writeIcons(root, color('backgroundColor'), color('accentColor'))
console.log('Icons written to public/icons/')
