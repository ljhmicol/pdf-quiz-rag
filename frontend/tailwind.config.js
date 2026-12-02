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
