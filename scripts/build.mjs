import tournament from '../src/roster.json' with { type: 'json' }
import figures from '../src/figures.json' with { type: 'json' }
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = (path) => readFileSync(new URL('../' + path, import.meta.url))
const { version } = JSON.parse(read('package.json'))

// Inline both entry points so the game also runs directly from a local file.
async function bundle(entry) {
  const result = await build({
    absWorkingDir: root,
    entryPoints: ['src/' + entry],
    bundle: true,
    minify: true,
    write: false,
    format: 'iife',
    target: 'es2021',
  })
  return result.outputFiles[0].text
}

const data = (path) => read(path).toString('base64')
const font = (name, weight) =>
  data(`node_modules/@fontsource/${name}/files/${name}-latin-${weight}-normal.woff2`)
const licenses =
  ['three', 'chess.js', '@fontsource-variable/archivo', '@fontsource/inter']
    .map((name) => name + '\n' + read('node_modules/' + name + '/LICENSE').toString('utf8'))
    .join('\n\n') +
  '\n' +
  read('assets/meshoptimizer-LICENSE.md')
const slots = {
  sheets: tournament.opponents
    .flatMap((o) => [o.sheet, ...o.alternate_sheets])
    .map((path) => {
      if (!/^sheets\/[a-z0-9-]+\.jpg$/.test(path)) throw Error('Invalid sheet path')
      return '<script type="image/jpeg" id="' + path + '">' + data('assets/' + path) + '</script>'
    })
    .join(''),
  portraits: figures
    .map(
      (f) =>
        '<img alt="" id="photo-' +
        f.key +
        '" src="data:image/jpeg;base64,' +
        data('assets/portraits/' + f.key + '.jpg') +
        '">',
    )
    .join(''),
  version,
  title: data(
    'node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2',
  ),
  normal: font('inter', 500),
  bold: font('inter', 700),
  ubik: data('assets/ubik-head.glb'),
  aixbt: data('assets/aixbt-head.glb'),
  atlas: data('assets/capital.glb'),
  quiet: data('assets/quiet.png'),
  lake: data('assets/lake.png'),
  ai: JSON.stringify(await bundle('ai.js')).replaceAll('<', '\\u003c'),
  main: await bundle('main.js'),
  licenses,
}

const html = read('src/game.html')
  .toString('utf8')
  .replace('@@styles', () => read('src/game.css').toString('utf8'))
  .replace(/@@(\w+)/g, (_, name) => {
    if (!Object.hasOwn(slots, name)) throw new Error('Unknown template slot ' + name)
    return slots[name]
  })
writeFileSync(new URL('../index.html', import.meta.url), html)
console.log(
  `Built UBIK CHESS v${version} · index.html · ${(Buffer.byteLength(html) / 1048576).toFixed(1)} MiB`,
)
