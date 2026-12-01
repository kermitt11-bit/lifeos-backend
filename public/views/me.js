import { html } from "../lib/ui.js";
import { Hero } from "../lib/components.js";

export function MeView() {
  return html`<section class="screen"><${Hero} eyebrow="Coming soon" title="me" sub="This room is being decorated." /></section>`;
}
