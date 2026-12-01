import { html } from "../lib/ui.js";
import { Hero } from "../lib/components.js";

export function HomeView() {
  return html`<section class="screen"><${Hero} eyebrow="Coming soon" title="home" sub="This room is being decorated." /></section>`;
}
