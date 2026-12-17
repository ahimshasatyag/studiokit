/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        base: "#000000",
        baseElevated: "#0A0A0A",
        surface: "#E0E0E0",
        accent: "#D4581C",
        accentSoft: "#FF935E",
        accentInk: "#000000",
        danger: "#E5484D",
        success: "#4ADE80",
      },
      borderRadius: {
        "2xl": "20px",
        "3xl": "28px",
      },
    },
  },
  plugins: [],
};
