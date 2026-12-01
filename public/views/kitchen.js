import { html } from "../lib/ui.js";
import { Hero } from "../lib/components.js";

export function KitchenView() {
  return html`<section class="screen"><${Hero} eyebrow="Coming soon" title="kitchen" sub="This room is being decorated." /></section>`;
}
