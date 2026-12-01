import { INTERIORS, NEARBY, NUMBERS, PROJECT, QUOTE, QUOTE_BY, SPECS } from '@/lib/site';

/** Brand statement whose words light up one by one as you scroll. */
export function Statement() {
  const words = QUOTE.split(' ');
  return (
    <section className="statement" data-scroll="pin" data-tone="light" style={{ ['--n' as string]: words.length }}>
      <div className="statement__sticky">
        <p className="statement__ghost" aria-hidden="true">
          Golden City
        </p>
        <blockquote className="statement__quote">
          <span className="statement__mark" aria-hidden="true">
            “
          </span>
          {words.map((w, i) => (
            <span key={i} className="statement__w" style={{ ['--i' as string]: i }}>
              {w}{' '}
            </span>
          ))}
        </blockquote>
        <p className="statement__by">— {QUOTE_BY}</p>
      </div>
    </section>
  );
}

export function Numbers() {
  return (
    <section className="numbers" data-tone="light">
      <p className="numbers__ghost" aria-hidden="true" data-scroll="view">
        {PROJECT.short}
      </p>
      <div className="numbers__grid">
        {NUMBERS.map((n, i) => (
          <div key={n.label} className="numbers__item" data-reveal style={{ transitionDelay: `${i * 100}ms` }}>
            <strong data-count={n.value}>0</strong>
            <span>{n.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Arched windows that rise in and parallax: what you can build on your plot. */
export function Interiors() {
  return (
    <section id="homes" className="interiors" data-tone="light">
      <div className="interiors__head" data-reveal>
        <p className="eyebrow eyebrow--dark">
          <i /> Build your dream
        </p>
        <h2 className="display">
          The home you’ve <em>imagined.</em>
        </h2>
        <p className="muted-dark">
          A plot at MR Golden City is a blank page. Build a cosy starter home now, or a two-storey villa when the family
          grows. It’s your land, your design, your pace.
        </p>
      </div>
      <div className="arches">
        {INTERIORS.map((it, i) => (
          <figure
            key={it.title}
            className="arch"
            data-reveal
            data-scroll="view"
            data-cursor="View"
            style={{ transitionDelay: `${i * 110}ms` }}
          >
            <div className="arch__window">
              <div className="arch__img" style={{ backgroundImage: `url(${it.img})` }} />
            </div>
            <figcaption>
              <span className="serif">{it.title}</span>
              <small>{it.note}</small>
            </figcaption>
          </figure>
        ))}
      </div>
      <p className="interiors__note">Representative images of homes that can be built on these plot sizes.</p>
    </section>
  );
}

export function Nearby() {
  return (
    <section id="location" className="nearby" data-tone="light">
      <div data-reveal>
        <p className="eyebrow">
          <i /> Everything nearby
        </p>
        <h2 className="display display--sm">
          Close to town, <em>far from noise.</em>
        </h2>
        <p className="muted">{PROJECT.address}</p>
      </div>
      <ul className="nearby__list">
        {NEARBY.map((n, i) => (
          <li key={n.place} data-reveal style={{ transitionDelay: `${i * 60}ms` }}>
            <span>{n.place}</span>
            <b>{n.time}</b>
          </li>
        ))}
        <li className="nearby__foot">Approximate drive times. Verify before publishing.</li>
      </ul>
    </section>
  );
}

export function Specs() {
  return (
    <section className="specs" data-tone="light">
      <div className="specs__inner">
        <div data-reveal>
          <p className="eyebrow eyebrow--dark">
            <i /> Layout specifications
          </p>
          <h2 className="display display--sm">
            Everything in place, <em>before you build.</em>
          </h2>
        </div>
        <dl className="specs__list">
          {SPECS.map(([k, v], i) => (
            <div key={k} data-reveal style={{ transitionDelay: `${i * 70}ms` }}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
