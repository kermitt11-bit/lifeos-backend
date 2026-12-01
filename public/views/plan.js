import { html } from "../lib/ui.js";
import { Hero } from "../lib/components.js";

export function PlanView() {
  return html`<section class="screen"><${Hero} eyebrow="Coming soon" title="plan" sub="This room is being decorated." /></section>`;
}
