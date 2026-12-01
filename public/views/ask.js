import { html } from "../lib/ui.js";
import { Hero } from "../lib/components.js";

export function AskView() {
  return html`<section class="screen"><${Hero} eyebrow="Coming soon" title="ask" sub="This room is being decorated." /></section>`;
}
