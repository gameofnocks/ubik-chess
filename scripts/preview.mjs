import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
const port = Number(process.env.PORT ?? 4173)
const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  if (!['/', '/index.html'].includes(path)) {
    res.writeHead(404).end()
    return
  }
  try {
    const game = await readFile(new URL('../index.html', import.meta.url))
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(game)
  } catch {
    res.writeHead(500).end('Run npm run build to generate index.html.')
  }
})
server.listen(port, '127.0.0.1', () =>
  console.log('UBIK CHESS at http://127.0.0.1:' + server.address().port),
)
