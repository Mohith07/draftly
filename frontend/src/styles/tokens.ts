export const themeTokens = {
  colors: {
    background: "var(--background)",
    foreground: "var(--foreground)",
    card: "var(--card)",
    cardForeground: "var(--card-foreground)",
    textInverse: "var(--text-inverse)",
    primary: "var(--primary)",
    primaryForeground: "var(--primary-foreground)",
    secondary: "var(--secondary)",
    secondaryForeground: "var(--secondary-foreground)",
    accent: "var(--accent)",
    accentForeground: "var(--accent-foreground)",
    destructive: "var(--destructive)",
    destructiveForeground: "var(--destructive-foreground)",
    status: {
      success: "var(--status-success)",
      warning: "var(--status-warning)",
      info: "var(--status-info)",
      critical: "var(--status-critical)",
      neutral: "var(--status-neutral)",
    },
    chart: {
      accent: "var(--chart-accent)",
      one: "var(--chart-1)",
      two: "var(--chart-2)",
      three: "var(--chart-3)",
      four: "var(--chart-4)",
      five: "var(--chart-5)",
    },
    gradients: {
      accentFrom: "var(--gradient-accent-from)",
      accentTo: "var(--gradient-accent-to)",
    },
  },
  spacing: {
    xs: "var(--space-xs)",
    sm: "var(--space-sm)",
    md: "var(--space-md)",
    lg: "var(--space-lg)",
    xl: "var(--space-xl)",
  },
  radius: {
    base: "var(--radius)",
  },
  shadows: {
    card: "var(--shadow-card)",
  },
} as const;

export type ThemeTokens = typeof themeTokens;
