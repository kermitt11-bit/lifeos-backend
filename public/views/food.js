import { html } from "../lib/ui.js";
import { Hero } from "../lib/components.js";

export function FoodView() {
  return html`<section class="screen"><${Hero} eyebrow="Coming soon" title="food" sub="This room is being decorated." /></section>`;
}
