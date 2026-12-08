import type { Config } from "tailwindcss";
import tailwindAnimate from "tailwindcss-animate";

// Deep Petrol (#194350) dark anchor scale
const petrolScale = {
  50: "#F2F7F6",
  100: "#E1ECEA",
  200: "#C3DAD6",
  300: "#9DBEB8",
  400: "#6F9B97",
  500: "#306270",
  600: "#245361",
  700: "#285B6B",
  800: "#225362",
  900: "#194350",
  950: "#102D37",
};

// Sage Mist (#9DBEB8) + Soft Peach (#FFC2B4) surface & muted canvas scale
const sagePeachSurfaceScale = {
  50: "#F7FAFA",
  100: "#FFE5DF",
  200: "#9DBEB8",
  300: "#FFC2B4",
  400: "#7EA7A0",
  500: "#265360",
  600: "#1E4B58",
  700: "#194350",
  800: "#143742",
  900: "#194350",
  950: "#102D37",
};

// Coral (#FF8882) & Soft Peach (#FFC2B4) accent scale
const coralScale = {
  50: "#FFF1EE",
  100: "#FFC2B4",
  200: "#FFAFA8",
  300: "#FF9B95",
  400: "#FF8882",
  500: "#FF8882",
  600: "#E86F69",
  700: "#8F2D28",
  800: "#194350",
  900: "#194350",
  950: "#102D37",
};

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ["Georgia", "'Times New Roman'", "ui-serif", "serif"],
      },
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: { DEFAULT: "hsl(var(--card))", foreground: "hsl(var(--card-foreground))" },
        popover: { DEFAULT: "hsl(var(--popover))", foreground: "hsl(var(--popover-foreground))" },
        primary: { DEFAULT: "hsl(var(--primary))", foreground: "hsl(var(--primary-foreground))" },
        secondary: { DEFAULT: "hsl(var(--secondary))", foreground: "hsl(var(--secondary-foreground))" },
        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },
        accent: { DEFAULT: "hsl(var(--accent))", foreground: "hsl(var(--accent-foreground))" },
        destructive: { DEFAULT: "hsl(var(--destructive))", foreground: "hsl(var(--destructive-foreground))" },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",

        // 4-color palette: Deep Petrol (#194350), Coral (#FF8882), Soft Peach (#FFC2B4), Sage Mist (#9DBEB8)
        petrol: petrolScale,
        coral: coralScale,
        peach: {
          50: "#FFF5F2",
          100: "#FFE5DF",
          200: "#FFD5CC",
          300: "#FFC2B4",
          400: "#FFA896",
          500: "#FF8882",
          600: "#E86F69",
          700: "#8F2D28",
          800: "#194350",
          900: "#194350",
          950: "#102D37",
        },
        sage: sagePeachSurfaceScale,

        // Harmonized token scales used across the non-landing application
        graphite: petrolScale,
        bone: sagePeachSurfaceScale,
        ignition: coralScale,
        polar: petrolScale,
        frost: sagePeachSurfaceScale,
        aurora: coralScale,
        navy: petrolScale,
        slate: sagePeachSurfaceScale,
        blue: coralScale,
        teal: petrolScale,
        emerald: coralScale,
        green: coralScale,
        cyan: coralScale,
        indigo: petrolScale,
        purple: petrolScale,
        amber: sagePeachSurfaceScale,
        yellow: sagePeachSurfaceScale,
        orange: coralScale,
        red: {
          50: "#FFF1EE",
          100: "#FFC2B4",
          200: "#FF8882",
          300: "#FF8882",
          400: "#E86F69",
          500: "#C95650",
          600: "#9E3631",
          700: "#194350",
          800: "#194350",
          900: "#102D37",
          950: "#102D37",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [tailwindAnimate],
};

export default config;
