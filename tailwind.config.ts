import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { 50: "#fff1f2", 100: "#ffe4e6", 500: "#ff2e4d", 600: "#e11d3a", 700: "#be123c" },
        ink:   { 900: "#0a0a0a", 800: "#171717", 700: "#262626", 500: "#737373", 300: "#d4d4d4" }
      },
      fontFamily: { sans: ["Inter", "PingFang SC", "system-ui", "sans-serif"] },
      boxShadow: {
        glow: "0 0 60px -10px rgba(255,46,77,0.35)",
        soft: "0 1px 2px rgba(0,0,0,0.04), 0 8px 32px rgba(0,0,0,0.06)"
      }
    }
  },
  plugins: []
};
export default config;
