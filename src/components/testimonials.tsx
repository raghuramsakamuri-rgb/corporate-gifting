import { testimonials } from "@/lib/testimonials";

export function Testimonials() {
  if (testimonials.length === 0) return null;
  const hasSamples = testimonials.some((t) => t.sample);
  return (
    <section className="section section--paper" aria-labelledby="testimonials-heading">
      <div className="container">
        <div className="section-head section-head--center">
          <p className="eyebrow">Kind words</p>
          <h2 id="testimonials-heading">What gifting with us feels like</h2>
          {hasSamples && <p className="tiny muted mb-0">Sample testimonials for preview — real client reviews coming soon.</p>}
        </div>
        <div className="testimonials swipe">
          {testimonials.map((t) => (
            <figure key={t.name} className="card testimonial">
              <span className="testimonial__mark" aria-hidden="true">&ldquo;</span>
              <blockquote>{t.quote}</blockquote>
              <figcaption>
                <strong>{t.name}</strong>
                <span className="small muted">{t.role}</span>
                <span className="badge badge--muted">{t.occasion}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
