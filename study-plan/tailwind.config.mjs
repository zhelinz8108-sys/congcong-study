// The older lesson templates share Tailwind's stock names, including in saved
// section keys. Resolve those names at build time so every state (hover, focus,
// disabled, gradients, etc.) uses the same warm scales as the new interfaces.
const parchment = {
  50: "#fff9f2", 100: "#f9eee4", 200: "#eed9c7", 300: "#d6b79e", 400: "#8b6d59",
  500: "#805f4d", 600: "#704d39", 700: "#603e2c", 800: "#523323", 900: "#492b20", 950: "#321c14",
};
const clay = {
  50: "#fff4e9", 100: "#ffe5cf", 200: "#ffcca5", 300: "#f9a46b", 400: "#ea763b",
  500: "#c14e1b", 600: "#b44719", 700: "#983a18", 800: "#7d321a", 900: "#662919", 950: "#461d11",
};
const honey = {
  50: "#fff9e6", 100: "#ffedbb", 200: "#ffda84", 300: "#fcb94c", 400: "#e59722",
  500: "#a85e07", 600: "#94500b", 700: "#7e430e", 800: "#68370f", 900: "#552b0e", 950: "#391c08",
};
const caramel = {
  50: "#fff6ea", 100: "#ffebcf", 200: "#f4d2a6", 300: "#e6ad71", 400: "#c68548",
  500: "#a7622d", 600: "#915025", 700: "#79421f", 800: "#69391e", 900: "#512a17", 950: "#3c1e0e",
};
const terracotta = {
  50: "#fff5f0", 100: "#ffe5da", 200: "#f7c6b6", 300: "#eaa48d", 400: "#d7785c",
  500: "#b5563e", 600: "#9e4532", 700: "#843622", 800: "#702c1c", 900: "#5f251a", 950: "#3c160e",
};
const berry = {
  50: "#fff3f1", 100: "#ffe1dc", 200: "#ffc4bc", 300: "#f79b94", 400: "#e86967",
  500: "#c03d45", 600: "#ac2c3c", 700: "#932333", 800: "#7d1f30", 900: "#641b29", 950: "#421015",
};
const rosewood = {
  50: "#fff4f2", 100: "#fce5df", 200: "#f5c7c0", 300: "#eaa19c", 400: "#d87578",
  500: "#b44e54", 600: "#9e3945", 700: "#882d39", 800: "#732833", 900: "#5f252d", 950: "#401519",
};

/** @type {import("tailwindcss").Config} */
const config = {
  theme: {
    extend: {
      colors: {
        parchment, clay, honey, caramel, terracotta, berry, rosewood,
        stone: parchment, gray: parchment, neutral: parchment, slate: parchment, zinc: parchment,
        blue: clay, sky: clay, orange: terracotta, cyan: caramel, indigo: terracotta,
        emerald: honey, green: honey, lime: honey, yellow: honey,
        teal: honey, amber: terracotta,
        violet: rosewood, purple: rosewood, fuchsia: rosewood, pink: rosewood,
        rose: berry, red: berry,
      },
    },
  },
};

export default config;
