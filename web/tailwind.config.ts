import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Legacy aliases preserved + routed through Organic Expressive tokens
        background: "rgb(var(--oe-background) / <alpha-value>)",
        foreground: "rgb(var(--oe-on-background) / <alpha-value>)",
        surface: "rgb(var(--oe-surface-container-lowest) / <alpha-value>)",
        "surface-muted": "rgb(var(--oe-surface-container-low) / <alpha-value>)",
        border: "rgb(var(--oe-outline-variant) / <alpha-value>)",
        "border-subtle": "rgb(var(--oe-surface-container-high) / <alpha-value>)",
        muted: "rgb(var(--oe-text-secondary) / <alpha-value>)",
        accent: "rgb(var(--oe-primary) / <alpha-value>)",

        // Organic Expressive v2.0 full semantic token suite
        "on-background": "rgb(var(--oe-on-background) / <alpha-value>)",
        "surface-canvas": "rgb(var(--oe-surface) / <alpha-value>)",
        "surface-dim": "rgb(var(--oe-surface-dim) / <alpha-value>)",
        "surface-bright": "rgb(var(--oe-surface-bright) / <alpha-value>)",
        "surface-container-lowest": "rgb(var(--oe-surface-container-lowest) / <alpha-value>)",
        "surface-container-low": "rgb(var(--oe-surface-container-low) / <alpha-value>)",
        "surface-container": "rgb(var(--oe-surface-container) / <alpha-value>)",
        "surface-container-high": "rgb(var(--oe-surface-container-high) / <alpha-value>)",
        "surface-container-highest": "rgb(var(--oe-surface-container-highest) / <alpha-value>)",
        "on-surface": "rgb(var(--oe-on-surface) / <alpha-value>)",
        "surface-variant": "rgb(var(--oe-surface-variant) / <alpha-value>)",
        "on-surface-variant": "rgb(var(--oe-on-surface-variant) / <alpha-value>)",
        fg: "rgb(var(--oe-on-surface) / <alpha-value>)",
        "fg-muted": "rgb(var(--oe-text-secondary) / <alpha-value>)",

        primary: "rgb(var(--oe-primary) / <alpha-value>)",
        "on-primary": "rgb(var(--oe-on-primary) / <alpha-value>)",
        "primary-hover": "rgb(var(--oe-primary-hover) / <alpha-value>)",
        "primary-container": "rgb(var(--oe-primary-container) / <alpha-value>)",
        "on-primary-container": "rgb(var(--oe-on-primary-container) / <alpha-value>)",

        secondary: "rgb(var(--oe-secondary) / <alpha-value>)",
        "on-secondary": "rgb(var(--oe-on-secondary) / <alpha-value>)",
        "secondary-container": "rgb(var(--oe-secondary-container) / <alpha-value>)",
        "on-secondary-container": "rgb(var(--oe-on-secondary-container) / <alpha-value>)",

        tertiary: "rgb(var(--oe-tertiary) / <alpha-value>)",
        "on-tertiary": "rgb(var(--oe-on-tertiary) / <alpha-value>)",
        "tertiary-container": "rgb(var(--oe-tertiary-container) / <alpha-value>)",
        "on-tertiary-container": "rgb(var(--oe-on-tertiary-container) / <alpha-value>)",

        outline: "rgb(var(--oe-outline) / <alpha-value>)",
        "outline-variant": "rgb(var(--oe-outline-variant) / <alpha-value>)",
        "disabled-surface": "rgb(var(--oe-disabled-surface) / <alpha-value>)",
        "disabled-fg": "rgb(var(--oe-disabled-fg) / <alpha-value>)",
        "focus-ring": "rgb(var(--oe-focus-ring) / <alpha-value>)",

        success: "rgb(var(--oe-success) / <alpha-value>)",
        "on-success": "rgb(var(--oe-on-success) / <alpha-value>)",
        "success-container": "rgb(var(--oe-success-container) / <alpha-value>)",
        "on-success-container": "rgb(var(--oe-on-success-container) / <alpha-value>)",

        warning: "rgb(var(--oe-warning) / <alpha-value>)",
        "on-warning": "rgb(var(--oe-on-warning) / <alpha-value>)",
        "warning-container": "rgb(var(--oe-warning-container) / <alpha-value>)",
        "on-warning-container": "rgb(var(--oe-on-warning-container) / <alpha-value>)",

        danger: "rgb(var(--oe-danger) / <alpha-value>)",
        "on-danger": "rgb(var(--oe-on-danger) / <alpha-value>)",
        "danger-container": "rgb(var(--oe-danger-container) / <alpha-value>)",
        "on-danger-container": "rgb(var(--oe-on-danger-container) / <alpha-value>)",
        error: "rgb(var(--oe-danger) / <alpha-value>)",
        "on-error": "rgb(var(--oe-on-danger) / <alpha-value>)",
        "error-container": "rgb(var(--oe-danger-container) / <alpha-value>)",
        "on-error-container": "rgb(var(--oe-on-danger-container) / <alpha-value>)",

        bkash: "rgb(var(--oe-bkash) / <alpha-value>)",
        "on-bkash": "rgb(var(--oe-on-bkash) / <alpha-value>)",
        "bkash-hover": "rgb(var(--oe-bkash-hover) / <alpha-value>)",

        "inverse-surface": "rgb(var(--oe-inverse-surface) / <alpha-value>)",
        "inverse-on-surface": "rgb(var(--oe-inverse-on-surface) / <alpha-value>)",
        "inverse-primary": "rgb(var(--oe-inverse-primary) / <alpha-value>)",
      },
      fontFamily: {
        sans: [
          "var(--font-lato)",
          "var(--font-noto-sans-bengali)",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "sans-serif",
        ],
        headline: [
          "var(--font-hedvig-letters-sans)",
          "var(--font-noto-sans-bengali)",
          "var(--font-lato)",
          "sans-serif",
        ],
        display: [
          "var(--font-spline-sans-mono)",
          "var(--font-noto-sans-bengali)",
          "var(--font-lato)",
          "sans-serif",
        ],
        bengali: [
          "var(--font-noto-sans-bengali)",
          "var(--font-lato)",
          "sans-serif",
        ],
        mono: [
          "var(--font-spline-sans-mono)",
          "var(--font-noto-sans-bengali)",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "monospace",
        ],
      },
      borderRadius: {
        icon: "var(--oe-radius-icon)",
        button: "var(--oe-radius-button)",
        card: "var(--oe-radius-card)",
        feature: "var(--oe-radius-feature)",
        pill: "var(--oe-radius-pill)",
      },
      spacing: {
        "gutter-xs": "4px",
        "gutter-sm": "8px",
        "gutter-md": "16px",
        "gutter-lg": "20px",
        "gutter-xl": "24px",
        section: "24px",
        "page-margin": "20px",
      },
      minHeight: {
        touch: "var(--oe-touch-min)",
        "touch-primary": "var(--oe-touch-primary)",
        "touch-easy": "var(--oe-touch-easy)",
      },
      transitionDuration: {
        state: "140ms",
        surface: "240ms",
      },
      transitionTimingFunction: {
        state: "ease-out",
        surface: "cubic-bezier(0.2, 0, 0, 1)",
      },
    },
  },
  plugins: [],
};
export default config;
