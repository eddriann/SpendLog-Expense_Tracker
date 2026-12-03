// Palette used by SVG drawing code. Values come from the @theme tokens in app/globals.css,
// so there is one source of truth.
export const C = {
  paper: "var(--color-paper)", // page background
  rule: "var(--color-rule)", // row rules and chart gridlines
  ink: "var(--color-ink)", // text, spent line, buttons
  slate: "var(--color-slate)", // secondary text, budget line
  amber: "var(--color-amber)", // projected to go over (graphics only, not text)
  crimson: "var(--color-crimson)", // already over budget
} as const;
