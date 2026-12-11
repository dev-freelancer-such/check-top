import tailwindcssAnimate from 'tailwindcss-animate'
import plugin from 'tailwindcss/plugin'

const fontSizePreset = {
  8: '8px', 10: '10px', 11: '11px', 12: '12px', 13: '13px', 14: '14px',
  9: '9px', 21: '21px', 10.5: '10.5px', 11.5: '11.5px', 12.5: '12.5px', 13.5: '13.5px', 14.5: '14.5px',
  15: '15px', 16: '16px', 18: '18px', 20: '20px', 22: '22px', 24: '24px',
  26: '26px', 28: '28px', 32: '32px', 34: '34px', 36: '36px', 40: '40px', 48: '48px',
  56: '56px', 64: '64px',
}

const fontWeightPreset = {
  100: '100', 200: '200', 300: '300', 400: '400', 500: '500',
  600: '600', 700: '700', 800: '800', 900: '900',
}

const lineHeightPreset = {
  1: '1', 1.2: '1.2', 1.25: '1.25', 1.4: '1.4', 1.5: '1.5', 1.6: '1.6', 1.75: '1.75', 2: '2',
  12: '12px', 14: '14px', 16: '16px', 18: '18px', 20: '20px', 22: '22px',
  24: '24px', 26: '26px', 28: '28px', 32: '32px', 36: '36px', 40: '40px',
  48: '48px', 56: '56px', 64: '64px',
}

const radiusPreset = {
  0: '0px', 2: '2px', 4: '4px', 6: '6px', 8: '8px', 10: '10px', 12: '12px',
  9: '9px', 13: '13px', 14: '14px', 16: '16px', 18: '18px', 20: '20px', 24: '24px', 28: '28px', 32: '32px',
  full: '9999px',
}

const typographyPlugin = plugin(({ matchUtilities }) => {
  matchUtilities(
    { fs: (value) => ({ fontSize: value }) },
    { values: fontSizePreset }
  )
  matchUtilities(
    { fw: (value) => ({ fontWeight: value }) },
    { values: fontWeightPreset }
  )
  matchUtilities(
    { lh: (value) => ({ lineHeight: value }) },
    { values: lineHeightPreset }
  )
  matchUtilities(
    { r: (value) => ({ borderRadius: value }) },
    { values: radiusPreset }
  )
})

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],

  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      // Hiệu ứng trang trí (minh hoạ màn auth) — tắt khi người dùng bật "giảm chuyển động"
      keyframes: {
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-10px)" },
        },
        "fade-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "bar-grow": {
          from: { transform: "scaleX(0)" },
          to: { transform: "scaleX(1)" },
        },
        ring: {
          "0%, 70%, 100%": { transform: "rotate(0)" },
          "75%": { transform: "rotate(14deg)" },
          "80%": { transform: "rotate(-12deg)" },
          "85%": { transform: "rotate(8deg)" },
          "90%": { transform: "rotate(-4deg)" },
        },
      },
      animation: {
        float: "float 6s ease-in-out infinite",
        "float-slow": "float 8s ease-in-out infinite",
        "fade-up": "fade-up 0.6s cubic-bezier(0.22, 1, 0.36, 1) both",
        "bar-grow": "bar-grow 1.1s cubic-bezier(0.22, 1, 0.36, 1) both",
        ring: "ring 3.2s ease-in-out infinite",
      },
      colors: {
        // Backward-compat shadcn aliases — vẫn trỏ về token semantic mới trong index.css
        border: "var(--color-border)",
        "border-subtle": "var(--color-border-subtle)",
        // PeopleHub Forest — category / inverse tokens
        eyebrow: "var(--color-eyebrow)",
        track: "var(--color-track)",
        "text-secondary": "var(--color-text-secondary)",
        "text-subtle": "var(--color-text-subtle)",
        "text-disabled": "var(--color-text-disabled)",
        terracotta: {
          DEFAULT: "var(--color-terracotta)",
          soft: "var(--color-terracotta-soft)",
        },
        olive: {
          DEFAULT: "var(--color-olive)",
          soft: "var(--color-olive-soft)",
        },
        bark: {
          DEFAULT: "var(--color-bark)",
          soft: "var(--color-bark-soft)",
        },
        "dusty-rose": "var(--color-dusty-rose)",
        sage: "var(--color-focus-ring)",
        inverse: {
          DEFAULT: "var(--color-inverse)",
          foreground: "var(--color-inverse-foreground)",
          action: "var(--color-inverse-action)",
          success: "var(--color-inverse-success)",
          danger: "var(--color-inverse-danger)",
        },
        overlay: "var(--color-overlay)",
        "nav-badge": "var(--color-nav-badge)",
        "border-strong": "var(--color-border-strong)",
        input: "var(--color-input-border)",
        ring: "var(--color-primary)",
        background: "var(--color-background)",
        foreground: "var(--color-text-primary)",
        surface: {
          DEFAULT: "var(--color-surface)",
          elevated: "var(--color-surface-elevated)",
          muted: "var(--color-surface-muted)",
          subtle: "var(--color-surface-subtle)",
          hover: "var(--color-surface-hover)",
        },
        sidebar: "var(--color-sidebar)",
        primary: {
          DEFAULT: "var(--color-primary)",
          hover: "var(--color-primary-hover)",
          active: "var(--color-primary-active)",
          soft: "var(--color-primary-soft)",
          foreground: "var(--color-primary-foreground)",
        },
        secondary: {
          DEFAULT: "var(--color-secondary)",
          foreground: "var(--color-secondary-foreground)",
        },
        destructive: {
          DEFAULT: "var(--color-danger)",
          foreground: "var(--color-danger-foreground)",
        },
        // Status — alias semantic
        success: {
          DEFAULT: "var(--color-success)",
          foreground: "var(--color-success-foreground)",
          soft: "var(--color-success-soft)",
        },
        warning: {
          DEFAULT: "var(--color-warning)",
          foreground: "var(--color-warning-foreground)",
          soft: "var(--color-warning-soft)",
        },
        danger: {
          DEFAULT: "var(--color-danger)",
          foreground: "var(--color-danger-foreground)",
          soft: "var(--color-danger-soft)",
          hover: "var(--color-danger-hover)",
          active: "var(--color-danger-active)",
        },
        info: {
          DEFAULT: "var(--color-info)",
          foreground: "var(--color-info-foreground)",
          soft: "var(--color-info-soft)",
        },
        muted: {
          DEFAULT: "var(--color-surface-muted)",
          foreground: "var(--color-text-muted)",
        },
        accent: {
          DEFAULT: "var(--color-accent)",
          foreground: "var(--color-accent-foreground)",
        },
        popover: {
          DEFAULT: "var(--color-popover)",
          foreground: "var(--color-text-primary)",
        },
        card: {
          DEFAULT: "var(--color-card)",
          foreground: "var(--color-text-primary)",
        },
        tooltip: {
          DEFAULT: "var(--color-tooltip)",
          foreground: "var(--color-tooltip-foreground)",
        },
      },
      fontFamily: {
        sans: ["Inter", "Helvetica Neue", "Arial", "sans-serif"],
        serif: ["Fraunces", "Cormorant Garamond", "Georgia", "Times New Roman", "serif"],
      },
      // Type scale — 4-system/01-DesignSystem §02
      fontSize: {
        display: ["52px", { lineHeight: "56px", letterSpacing: "-0.01em" }],
        h1: ["32px", { lineHeight: "38px", letterSpacing: "-0.01em" }],
        "page-title": ["28px", { lineHeight: "1.1", letterSpacing: "-0.01em" }],
        h2: ["20px", { lineHeight: "26px", letterSpacing: "-0.01em" }],
        body: ["14px", { lineHeight: "22px" }],
        label: ["13.5px", { lineHeight: "20px", fontWeight: "600" }],
        caption: ["11px", { lineHeight: "16px", letterSpacing: "0.12em", fontWeight: "600" }],
      },
      boxShadow: {
        focus: "var(--focus-ring-shadow)",
        halo: "var(--focus-halo)",
        e1: "var(--elevation-1)",
        e2: "var(--elevation-2)",
        e3: "var(--elevation-3)",
        sidebar: "var(--elevation-sidebar)",
        modal: "var(--elevation-modal)",
        "btn-primary": "var(--elevation-button-primary)",
      },
      borderRadius: {
        chip: "var(--radius-chip)",
        input: "var(--radius-input)",
        card: "var(--radius-card)",
        sheet: "var(--radius-sheet)",
        sidebar: "var(--radius-sidebar)",
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [tailwindcssAnimate, typographyPlugin],
}
