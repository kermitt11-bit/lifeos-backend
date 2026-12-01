// Gentle toasts: toast("Saved"), toast("+15 XP · recovery win", { tone: "bloom" })
import { signal } from "./signal.js";

export const toasts = signal([]);

export function toast(text, { tone = "default", ms = 2600, icon = "" } = {}) {
  const id = Math.random().toString(36).slice(2);
  toasts.value = [...toasts.value, { id, text, tone, icon }].slice(-3);
  setTimeout(() => { toasts.value = toasts.value.filter((t) => t.id !== id); }, ms);
}
