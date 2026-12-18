module.exports = {
  plugins: {
    tailwindcss: {},
    // 18/12/2026 — mode sombre calculé à la construction (website/dark1812/).
    [require.resolve("./dark1812/postcss.js")]: {},
    autoprefixer: {},
  },
};
