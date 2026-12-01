import { html } from "../lib/ui.js";
import { Hero } from "../lib/components.js";

export function ReviewsView() {
  return html`<section class="screen"><${Hero} eyebrow="Coming soon" title="reviews" sub="This room is being decorated." /></section>`;
}
