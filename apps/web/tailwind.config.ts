import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        twiggy: {
          forest: "#14532D",
          "forest-hover": "#166534",
          fresh: "#15803D",
          "fresh-bright": "#16A34A",
          mint: "#DCFCE7",
          "mint-border": "#BBF7D0",
          cream: "#FAF8F5",
          "cream-subtle": "#F5F1EB",
          charcoal: "#0F172A",
          white: "#FFFFFF",
          citrus: "#D97706",
          "citrus-bright": "#F59E0B",
          "citrus-surface": "#FFFBEB",
          coral: "#DC2626",
          "coral-bright": "#EF4444",
          "coral-surface": "#FEF2F2",
          orange: "#EA580C",
          "orange-hover": "#C2410C",
          "orange-surface": "#FFF7ED",
          navy: "#111827",
          neutral: "#F7F5F2",
        },
      },
      fontFamily: {
        sans: [
          "var(--font-inter)",
          "Geist",
          "Inter",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        mono: [
          "var(--font-mono)",
          "Geist Mono",
          "ui-monospace",
          "SFMono-Regular",
          "monospace",
        ],
      },
      borderRadius: {
        "twiggy-sm": "12px",
        "twiggy-md": "14px",
        card: "16px",
        "twiggy-lg": "18px",
        "twiggy-xl": "20px",
      },
      boxShadow: {
        surface: "0 1px 2px 0 rgba(15, 23, 42, 0.04)",
        card: "0 2px 8px -2px rgba(15, 23, 42, 0.06), 0 1px 3px -1px rgba(15, 23, 42, 0.04)",
        elevated: "0 10px 24px -8px rgba(15, 23, 42, 0.10), 0 4px 10px -4px rgba(15, 23, 42, 0.05)",
        popover: "0 16px 36px -12px rgba(15, 23, 42, 0.14), 0 4px 12px -4px rgba(15, 23, 42, 0.06)",
      },
      keyframes: {
        "twiggy-fade-in": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "twiggy-pulse-subtle": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.65" },
        },
      },
      animation: {
        "twiggy-fade-in": "twiggy-fade-in 220ms cubic-bezier(0.2, 0.8, 0.2, 1) forwards",
        "twiggy-pulse-subtle": "twiggy-pulse-subtle 1.8s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
