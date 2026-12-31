import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Brauzer uchun localhost va 127.0.0.1 ikki xil sayt: cookie va CSRF ishlashi uchun
// dev serverga localhost orqali kirilsa, 127.0.0.1 ga yo'naltiramiz.
function redirectLocalhost(): Plugin {
  return {
    name: 'redirect-localhost',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const host = req.headers.host ?? ''
        if (host === 'localhost' || host.startsWith('localhost:')) {
          res.statusCode = 302
          res.setHeader('Location', `http://127.0.0.1${host.slice('localhost'.length)}${req.url ?? '/'}`)
          res.end()
          return
        }
        next()
      })
    },
  }
}

export default defineConfig({
  plugins: [redirectLocalhost(), react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
})
