import { branding } from "./src/branding.config.js"

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Pretendard Variable",
          "Pretendard",
          "-apple-system",
          "BlinkMacSystemFont",
          "system-ui",
          "Roboto",
          "sans-serif",
        ],
      },
      colors: {
        ink: "#111827",
        line: "#E5E7EB",
        canvas: "#FAFAFA",
        // 포인트 컬러: branding.config.js 한 곳만 고치면 버튼/배지/활성 상태에
        // 전부 반영된다. 본문 텍스트 색(ink)과는 분리해 둬서 포인트 컬러를
        // 밝게 바꿔도 본문 가독성이 깨지지 않는다.
        brand: branding.PRIMARY_COLOR,
        "brand-hover": branding.PRIMARY_COLOR_HOVER,
        "brand-fg": branding.PRIMARY_COLOR_FG,
        correct: "#10B981",
        "correct-bg": "#ECFDF5",
        "correct-border": "#A7F3D0",
        wrong: "#F0453A",
        "wrong-bg": "#FEF2F1",
        "wrong-border": "#FBCFC9",
      },
    },
  },
  plugins: [],
}
