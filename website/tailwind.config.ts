import type { Config } from "tailwindcss";

// HoPetSit brand palette — same accents as the mobile app.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  // Brand role colours are sometimes built dynamically (e.g. `bg-${role}`) so
  // we whitelist them — Tailwind would otherwise purge them at build time.
  safelist: [
    "bg-owner", "bg-owner-light", "bg-owner-dark",
    "bg-sitter", "bg-sitter-light", "bg-sitter-dark",
    "bg-walker", "bg-walker-light", "bg-walker-dark",
    "text-owner", "text-sitter", "text-walker",
    "text-owner-dark", "text-sitter-dark", "text-walker-dark",
    "border-owner", "border-sitter", "border-walker",
    "ring-owner", "ring-sitter", "ring-walker",
    // v23.1 part 146 — variantes avec opacité utilisées dynamiquement dans
    // les pages portées (profile / pets / bookings / sitter-setup / book).
    "bg-owner/5", "bg-sitter/5", "bg-walker/5",
    "bg-owner/20", "bg-sitter/20", "bg-walker/20",
    "focus:border-owner", "focus:border-sitter", "focus:border-walker",
    "focus:ring-owner/20", "focus:ring-sitter/20", "focus:ring-walker/20",
    "ring-owner/20", "ring-sitter/20", "ring-walker/20",
  ],
  theme: {
    extend: {
      colors: {
// 14/12/2026 — IDENTITÉ OFFICIELLE (pack de Daniel) : orange #FD6D1C → #F5551A → #E53715, brun #210702,
        // crème #FDF6EE, rose framboise #FC4076, rouge #E63131, bleu #2B6AFD, vert #09B950. Aucun gris, aucun violet.
        // Les FONDS prennent la couleur officielle ; les TEXTES (textColor plus bas) une nuance plus foncée de la même
        // teinte, pour rester lisibles sur le crème (≥ 4,5:1). `bright` = la couleur officielle pleine.
        owner:  { DEFAULT: "#E53715", light: "#FFE9DC", dark: "#A82E06", bright: "#FD6D1C" },
        sitter: { DEFAULT: "#2B6AFD", light: "#E6EEFF", dark: "#1B50CC", bright: "#2B6AFD" },
        walker: { DEFAULT: "#078A3C", light: "#DEF9E9", dark: "#066B32", bright: "#09B950" },
        pink:   { 50: "#FFF3F6", 100: "#FFE4EC", 200: "#FFC9D8", 300: "#FE9AB6", 400: "#FD6A94", 500: "#FC4076", 600: "#E02F68", 700: "#B91D50", 800: "#A01A49", 900: "#7A1237", DEFAULT: "#FC4076" },
        ink:    { DEFAULT: "#210702", muted: "#6A3825", soft: "#8B553F",
                  deep: "#210702", line: "var(--z-line, #FFDFCB)" },
        bg:     { DEFAULT: "#FDF6EE", soft: "var(--z-tint-soft, #FFF5EC)", panel: "var(--z-tint, #FFE9DC)" },
        line:   { DEFAULT: "var(--z-line, #FFDFCB)", strong: "var(--z-line-strong, #FFC29D)",
                  bold: "var(--z-line-bold, #FEA06A)" },
        tint:   { soft: "var(--z-tint-soft, #FFF5EC)", DEFAULT: "var(--z-tint, #FFE9DC)",
                  strong: "var(--z-tint-strong, #FFD6BD)" },
        // Surface des cartes et voile chaud des modales.
        cream:  "rgb(var(--z-surface-rgb, 255 250 241) / <alpha-value>)",
        veil:   "rgb(33 7 2 / <alpha-value>)",
        // Familles Tailwind par défaut ramenées à la palette (elles servaient encore par endroits).
        red:     { 50: "#FFF6F4", 100: "#FFE0DC", 200: "#FFC9C4", 300: "#F79089", 400: "#EE5A55", 500: "#E63131", 600: "#D62A2A", 700: "#B21F1F", 800: "#8E1717", 900: "#7E1414" },
        orange:  { 50: "#FFF5EC", 100: "#FFE8D9", 200: "#FFD2B6", 300: "#FFA873", 400: "#FE8A48", 500: "#FD6D1C", 600: "#F5551A", 700: "#CF3A0B", 800: "#A82E06", 900: "#7C2204" },
        amber:   { 50: "#FFF9EC", 100: "#FFEBC6", 200: "#FFDFA3", 300: "#FFCB70", 400: "#FFB83F", 500: "#F09300", 600: "#D07A00", 700: "#A35A00", 800: "#854700", 900: "#703A00" },
        yellow:  { 50: "#FFF9EC", 100: "#FFEBC6", 200: "#FFDFA3", 300: "#FFCB70", 400: "#FFB83F", 500: "#F09300", 600: "#D07A00", 700: "#A35A00", 800: "#854700", 900: "#703A00" },
        green:   { 50: "#F2FDF6", 100: "#DEF9E9", 200: "#CFF5DF", 300: "#A9ECC6", 400: "#3FCB78", 500: "#09B950", 600: "#078A3C", 700: "#077A38", 800: "#06602F", 900: "#04371B" },
        emerald: { 50: "#F2FDF6", 100: "#DEF9E9", 200: "#CFF5DF", 300: "#A9ECC6", 400: "#3FCB78", 500: "#09B950", 600: "#078A3C", 700: "#077A38", 800: "#06602F", 900: "#04371B" },
        blue:    { 50: "#F2F6FF", 100: "#DFE9FF", 200: "#C9DAFF", 300: "#9CBBFF", 400: "#4A80FE", 500: "#2B6AFD", 600: "#215DEB", 700: "#1B50CC", 800: "#143FA6", 900: "#0E2E7E" },
        violet:  { 50: "#FFF3F6", 100: "#FFE4EC", 200: "#FFC9D8", 300: "#FE9AB6", 400: "#FD6A94", 500: "#FC4076", 600: "#E02F68", 700: "#B91D50", 800: "#A01A49", 900: "#7A1237" },
        purple:  { 50: "#FFF3F6", 100: "#FFE4EC", 200: "#FFC9D8", 300: "#FE9AB6", 400: "#FD6A94", 500: "#FC4076", 600: "#E02F68", 700: "#B91D50", 800: "#A01A49", 900: "#7A1237" },
      },
      textColor: {
        owner:  { DEFAULT: "#CF3A0B", dark: "#A82E06", light: "#FFE9DC", bright: "#FD6D1C" },
        sitter: { DEFAULT: "#215DEB", dark: "#1B50CC", light: "#E6EEFF", bright: "#2B6AFD" },
        walker: { DEFAULT: "#077A38", dark: "#066B32", light: "#DEF9E9", bright: "#09B950" },
      },
      backgroundImage: {
        brand: "linear-gradient(135deg, #FD6D1C 0%, #F5551A 50%, #E53715 100%)",
      },
      // v577 — le preflight Tailwind pose #E5E7EB (gris froid) sur toutes les
      // bordures. On le remplace par la ligne chaude de la palette.
      borderColor: {
        DEFAULT: "var(--z-line, #FFDFCB)",
      },
      fontFamily: {
        sans: ["Nunito", "system-ui", "Segoe UI", "Helvetica", "Arial", "sans-serif"],
        // Poppins Bold : titres et boutons (charte officielle). Coréen / japonais : police du système.
        display: ["var(--font-poppins)", "Poppins", "system-ui", "Apple SD Gothic Neo", "Hiragino Sans", "sans-serif"],
      },
      // 17/12/2026 — tailles du pack (guide/tokens.json : 13, 15, 18, 20, 24) ; Nunito paraît plus petite qu'Inter.
      fontSize: {
        xs: ["13px", { lineHeight: "18px" }],
        sm: ["15px", { lineHeight: "22px" }],
      },
      // 25/09/2026 — LOT D (NORME_DESIGN.md) : « ombres douces teintées du
      // rôle, jamais grises ». Les ombres Tailwind par défaut sont du noir
      // translucide (= gris sur fond clair) : toute l'échelle est reprise en
      // ombre TEINTÉE (rouge de marque à faible opacité), y compris `card`.
      boxShadow: {
        sm:  "0 1px 2px 0 rgba(124, 34, 4, 0.08)",
        DEFAULT: "0 1px 3px 0 rgba(124, 34, 4, 0.12), 0 1px 2px -1px rgba(124, 34, 4, 0.10)",
        md:  "0 4px 6px -1px rgba(124, 34, 4, 0.12), 0 2px 4px -2px rgba(124, 34, 4, 0.10)",
        lg:  "0 10px 15px -3px rgba(124, 34, 4, 0.14), 0 4px 6px -4px rgba(124, 34, 4, 0.10)",
        xl:  "0 20px 25px -5px rgba(124, 34, 4, 0.16), 0 8px 10px -6px rgba(124, 34, 4, 0.10)",
        "2xl": "0 25px 50px -12px rgba(124, 34, 4, 0.28)",
        card: "0 4px 16px -4px rgba(124, 34, 4, 0.10)",
        cta:  "0 8px 24px -8px rgba(229, 55, 21, 0.45)",
      },
      borderRadius: {
        xl: "16px",
        "2xl": "24px",
        "3xl": "32px",
      },
    },
  },
  plugins: [],
};

export default config;
