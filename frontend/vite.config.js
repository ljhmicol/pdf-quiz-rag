import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { branding } from './src/branding.config.js'

/** index.html은 정적 파일이라 JS에서 branding.config.js를 import할 수 없다.
 *  그래서 빌드 시점에 __TOKEN__ 플레이스홀더를 치환해, 결국 branding.config.js
 *  하나만 고쳐도 탭 타이틀/OG 공유 카드까지 반영되게 한다. */
function brandingHtmlPlugin() {
  const siteUrl = branding.SITE_URL.replace(/\/$/, '')
  const ogDescription =
    branding.OG_DESCRIPTION ||
    `${branding.ACADEMY_NAME}에서 교재 PDF로 시험지와 정답·해설지를 바로 만들어 드립니다.`

  const replacements = {
    __ACADEMY_NAME__: branding.ACADEMY_NAME,
    __OG_DESCRIPTION__: ogDescription,
    __SITE_URL__: siteUrl,
  }

  return {
    name: 'branding-html',
    transformIndexHtml(html) {
      return Object.entries(replacements).reduce(
        (out, [token, value]) => out.split(token).join(value),
        html,
      )
    },
  }
}

export default defineConfig({
  plugins: [react(), brandingHtmlPlugin()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/health': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})
