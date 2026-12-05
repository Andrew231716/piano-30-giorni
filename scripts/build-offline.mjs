import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'

const dist = new URL('../dist/', import.meta.url)
const template = await readFile(new URL('./offline-worker.js', import.meta.url), 'utf8')
const files = ['index.html', 'site.webmanifest', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'favicon.svg', 'favicon-32.png', 'pulz-logo.webp', 'pulz-integrated.webp', 'pulz-green-apple-touch-icon.png', 'pulz-green-icon-192.png', 'pulz-green-icon-512.png', 'pulz-green-favicon.svg', 'pulz-green-favicon-32.png']
for (const name of (await readdir(new URL('assets/', dist))).sort()) {
  files.push('assets/' + name)
}
const hash = createHash('sha256').update(template)
for (const file of files) hash.update(file).update(await readFile(new URL(file, dist)))
await writeFile(new URL('sw.js', dist), template
  .replace('__VERSION__', hash.digest('hex').slice(0, 20))
  .replace('/* FILES */ []', JSON.stringify(files)))
