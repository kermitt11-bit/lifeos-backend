import { html } from "../lib/ui.js";
import { Hero } from "../lib/components.js";

export function BloomView() {
  return html`<section class="screen"><${Hero} eyebrow="Coming soon" title="bloom" sub="This room is being decorated." /></section>`;
}
