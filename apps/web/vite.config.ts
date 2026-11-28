import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { defineConfig } from 'vite'

// The proxy forwards /api/... to our Express server, so the browser sees one origin
// (no CORS setup needed and the login cookie just works).
//
// `npm run dev:phone` (mode "phone") also turns on HTTPS with a self-signed certificate and opens the
// server to the local network. Phone cameras only work on https pages (see ADR-008).
export default defineConfig(({ mode }) => {
  const phone = mode === 'phone'
  return {
    plugins: [react(), tailwindcss(), ...(phone ? [basicSsl()] : [])],
    server: {
      port: 5173,
      host: phone, // true = reachable from the phone at https://<laptop-ip>:5173
      proxy: { '/api': 'http://localhost:4000' },
    },
  }
})
