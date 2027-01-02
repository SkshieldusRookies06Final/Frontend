import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 화면과 API는 같은 주소로 나간다(게이트웨이가 /api가 아닌 요청을 web으로 보낸다 — G02a-T-004). CORS는 쓰지 않는다.
// `npm run dev`로 띄울 때는 /api를 게이트웨이로 넘긴다. 주소는 환경 변수 GATEWAY_URL로 준다(컴포즈의 게이트웨이 포트).
export default defineConfig({
  plugins: [react()],
  test: { environment: 'jsdom', globals: true },
  server: {
    proxy: process.env.GATEWAY_URL ? { '/api': process.env.GATEWAY_URL } : undefined,
  },
  // 단위 시험(npm test)은 브라우저 대신 jsdom에서 돈다
  test: {
    environment: 'jsdom',
  },
})
