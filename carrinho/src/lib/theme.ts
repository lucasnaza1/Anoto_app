/** Preferência de aparência do app. */
export type Theme = "light" | "dark" | "auto";

const KEY = "carrinho:theme";

/** Lê a preferência salva; "auto" segue o sistema. */
export function loadTheme(): Theme {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === "light" || raw === "dark" || raw === "auto") return raw;
  } catch {
    /* storage indisponível */
  }
  return "auto";
}

/** Aplica a preferência no <html> e persiste a escolha. */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  if (theme === "auto") delete root.dataset.theme;
  else root.dataset.theme = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* storage indisponível — segue sem persistir */
  }
}
