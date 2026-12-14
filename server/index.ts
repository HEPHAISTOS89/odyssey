import { createReadStream } from 'node:fs'
import { realpath, stat } from 'node:fs/promises'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createBridgeHandler, type BridgeOptions } from './bridge.ts'

/**
 * Serves the built app from dist/ and the Claude Code bridge, on a loopback address only.
 * Run: node server/index.ts [--port 4312] [--host 127.0.0.1] [--root dist]
 */

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.ktx2': 'image/ktx2',
  '.hdr': 'application/octet-stream',
  '.wasm': 'application/wasm',
  '.pbf': 'application/x-protobuf',
}

const LOOPBACK_BIND = new Set(['127.0.0.1', 'localhost', '::1'])

export interface ServeOptions {
  root?: string
  host?: string
  port?: number
  bridge?: BridgeOptions
  log?: (line: string) => void
}

const defaultRoot = () => resolve(fileURLToPath(new URL('../dist', import.meta.url)))

function headers(res: ServerResponse, extra: Record<string, string>) {
  res.setHeader('x-content-type-options', 'nosniff')
  res.setHeader('referrer-policy', 'no-referrer')
  res.setHeader('x-frame-options', 'DENY')
  for (const [k, v] of Object.entries(extra)) res.setHeader(k, v)
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

async function serveStatic(root: string, req: IncomingMessage, res: ServerResponse) {
  let host = ''
  try {
    host = new URL(`http://${req.headers.host ?? ''}`).hostname
  } catch {
    // unparsable host
  }
  if (!LOOPBACK_HOSTS.has(host)) {
    res.statusCode = 403
    return res.end('forbidden')
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    headers(res, { allow: 'GET, HEAD', 'content-type': 'text/plain; charset=utf-8' })
    res.statusCode = 405
    return res.end('method not allowed')
  }
  let pathname: string
  try {
    pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://static.invalid').pathname)
  } catch {
    res.statusCode = 400
    return res.end('bad request')
  }
  if (pathname.includes('\0')) {
    res.statusCode = 400
    return res.end('bad request')
  }
  let file = resolve(join(root, pathname))
  if (file !== root && !file.startsWith(root + sep)) {
    res.statusCode = 403
    return res.end('forbidden')
  }
  let info = await stat(file).catch(() => null)
  if (info?.isDirectory()) {
    file = join(file, 'index.html')
    info = await stat(file).catch(() => null)
  }
  if (!info?.isFile()) {
    const wantsPage = !extname(pathname) && String(req.headers.accept ?? '').includes('text/html')
    const index = join(root, 'index.html')
    const indexInfo = wantsPage ? await stat(index).catch(() => null) : null
    if (!indexInfo?.isFile()) {
      const missingBuild = !(await stat(index).catch(() => null))
      headers(res, { 'content-type': 'text/plain; charset=utf-8' })
      res.statusCode = missingBuild ? 503 : 404
      return res.end(missingBuild ? 'no build found: run the build first' : 'not found')
    }
    file = index
    info = indexInfo
  }
  // Symlinks may not lead outside the build directory.
  const real = await realpath(file).catch(() => null)
  const realRoot = await realpath(root).catch(() => root)
  if (!real || (real !== realRoot && !real.startsWith(realRoot + sep))) {
    res.statusCode = 403
    return res.end('forbidden')
  }
  const type = MIME[extname(file).toLowerCase()] ?? 'application/octet-stream'
  const immutable = file.startsWith(join(root, 'assets') + sep)
  headers(res, {
    'content-type': type,
    'content-length': String(info.size),
    'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
  })
  res.statusCode = 200
  if (req.method === 'HEAD') return res.end()
  createReadStream(file)
    .on('error', () => res.destroy())
    .pipe(res)
}

export function createAppServer(o: ServeOptions = {}): Server {
  const root = resolve(o.root ?? defaultRoot())
  const bridge = createBridgeHandler({ log: o.log, ...o.bridge })
  return createServer((req, res) => {
    bridge(req, res, () => {
      serveStatic(root, req, res).catch(() => {
        if (!res.headersSent) res.statusCode = 500
        res.end()
      })
    })
  })
}

export function startServer(o: ServeOptions = {}): Promise<{ server: Server; url: string; close: () => Promise<void> }> {
  const host = o.host ?? '127.0.0.1'
  if (!LOOPBACK_BIND.has(host)) return Promise.reject(new Error(`refusing to bind ${host}: the bridge is loopback-only`))
  const server = createAppServer(o)
  return new Promise((resolveStart, reject) => {
    server.once('error', reject)
    server.listen(o.port ?? 4312, host, () => {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : o.port
      const shown = host === '::1' ? '[::1]' : host
      resolveStart({
        server,
        url: `http://${shown}:${port}`,
        close: () => new Promise((done) => server.close(() => done())),
      })
    })
  })
}

function argValue(args: string[], name: string) {
  const i = args.indexOf(name)
  if (i >= 0) return args[i + 1]
  return args.find((a) => a.startsWith(`${name}=`))?.slice(name.length + 1)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2)
  const port = Number(argValue(args, '--port') ?? process.env.PORT ?? 4312)
  const host = argValue(args, '--host') ?? '127.0.0.1'
  const root = argValue(args, '--root')
  startServer({ port, host, ...(root ? { root: resolve(root) } : {}), log: (line) => console.info(line) }).then(
    ({ url }) => console.info(`Odyssey on ${url} (Claude Code bridge at ${url}/api/agents)`),
    (err) => {
      console.error(err instanceof Error ? err.message : err)
      process.exit(1)
    },
  )
}
