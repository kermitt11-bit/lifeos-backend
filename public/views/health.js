import { html } from "../lib/ui.js";
import { Hero } from "../lib/components.js";

export function HealthView() {
  return html`<section class="screen"><${Hero} eyebrow="Coming soon" title="health" /></section>`;
}
