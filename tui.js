// The terminal entry of the package. OpenCode 1.18 compiles the .tsx of a plugin only outside node_modules and loses a file whose path
// has a # in it (OpenTUI 0.4.5; the first is mended there since 2026-11, the second since 2026-12). An installed package has both. So
// the two sources are put beside OpenCode's folder of packages, in its cache, and loaded from there; from any other place as they are.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const FILES = ['bus.ts', 'tui.tsx']
const read = (path) => { try { return readFileSync(path, 'utf8') } catch { return null } }

function place() {
  const cache = /^(.*?)[\\/]packages[\\/].*[\\/]node_modules[\\/]/.exec(HERE)?.[1]
  if (!cache) return HERE
  const dir = join(cache, 'agent-services-tui', JSON.parse(read(join(HERE, 'package.json'))).version)
  mkdirSync(dir, { recursive: true })
  for (const name of FILES) {
    const text = read(join(HERE, name))
    if (read(join(dir, name)) === text) continue
    const part = join(dir, `${name}.${process.pid}`) // another terminal may be reading the file
    writeFileSync(part, text)
    renameSync(part, join(dir, name))
  }
  return dir
}

const tui = async (...args) => (await import(pathToFileURL(join(place(), 'tui.tsx')).href)).default.tui(...args)
export default { id: 'agent-services', tui }
