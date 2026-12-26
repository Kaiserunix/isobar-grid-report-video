import { preview, createServer } from 'vite'
import { fileURLToPath } from 'node:url'

export async function startServer(dev=false) {
  const root = fileURLToPath(new URL('../03_reference_solution', import.meta.url))
  const local = { host: '127.0.0.1', port: 0, strictPort: false, open: false }
  const config = { root, configLoader: 'native', logLevel: 'error', preview: local,
    server: { ...local, hmr: false, watch: null } }
  const server = dev ? await createServer(config) : await preview(config)
  if(dev) await server.listen()
  return { server, url: 'http://127.0.0.1:' + server.httpServer.address().port + '/' }
}
