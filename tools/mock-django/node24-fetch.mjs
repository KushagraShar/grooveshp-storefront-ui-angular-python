// Lets the original Nuxt build run on Node 24: `node --import <this file> .output/server/index.mjs`.
//
// The original hands agents of its own undici 8 to `fetch`. Node 26 ships undici 8 too; Node 24 ships undici 7, whose
// fetch those agents refuse ("invalid onRequestStart method"), and every call to Django then fails as a network error.
// So the globals come from the undici the build brings along. Nothing in the original is changed.
import { createRequire } from 'node:module'
import { join } from 'node:path'

const { install } = createRequire(join(process.cwd(), '.output/server/index.mjs'))('undici')
install()
