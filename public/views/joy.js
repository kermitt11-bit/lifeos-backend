import { html } from "../lib/ui.js";
import { Hero } from "../lib/components.js";

export function JoyView() {
  return html`<section class="screen"><${Hero} eyebrow="Coming soon" title="joy" sub="This room is being decorated." /></section>`;
}
