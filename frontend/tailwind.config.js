/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        eggshell: "#fdfcfc",
        taupe: "#f5f3f1",
        stone: {
          DEFAULT: "#ebe8e4",
          dark: "#d9d4cd",
        },
        ink: "#000000",
        graphite: "#44403b",
        smoke: "#777169",
        ash: "#a59f97",
        olive: { DEFAULT: "#5b7045", soft: "#e5ecd9", deep: "#35452a" },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["Geist Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      fontWeight: {
        light: "300",
      },
      borderRadius: {
        card: "1.25rem",
        "card-lg": "1.5rem",
        input: "0.5rem",
      },
      maxWidth: {
        content: "80rem",
      },
      boxShadow: {
        none: "none",
        card: "0 1px 2px rgba(0,0,0,0.03)",
      },
    },
  },
  plugins: [],
};
