import { html } from "../lib/ui.js";
import { Hero } from "../lib/components.js";

export function MoveView() {
  return html`<section class="screen"><${Hero} eyebrow="Coming soon" title="move" sub="This room is being decorated." /></section>`;
}
