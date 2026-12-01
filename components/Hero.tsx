import { HERO_STATS, IMG, TICKER } from '@/lib/site';

export default function Hero() {
  return (
    <section id="home" className="hero" data-scroll="pin" data-tone="light">
      <div className="hero__sticky">
        <div className="hero__frame">
          <div className="hero__media" style={{ backgroundImage: `url(${IMG.hero})` }} />
          <div className="hero__shade" />
          <p className="hero__ghost" aria-hidden="true">
            GOLDEN
          </p>

          <div className="hero__content">
            <p className="eyebrow hero__eyebrow">
              <i /> Kadripura · Sonnavadi · Mulbagal: plots now open
            </p>
            <h1 className="hero__title">
              <span className="line">
                <span>Own a piece of</span>
              </span>
              <span className="line">
                <span>
                  the <em>golden</em>
                </span>
              </span>
              <span className="line">
                <span>
                  <em>land.</em>
                </span>
              </span>
            </h1>
            <p className="hero__sub">
              MR Golden City is a gated residential plotted layout beside VR Gold City, minutes from Mulbagal town on the
              Bengaluru–Chittoor highway.
            </p>
            <div className="hero__actions">
              <a href="#contact" className="btn btn--gold" data-cursor="Enquire">
                Book a free site visit <span aria-hidden="true">→</span>
              </a>
              <a href="#journey" className="btn btn--glass" data-cursor="Watch">
                Watch it take shape
              </a>
            </div>
          </div>

          <div className="hero__cards">
            {HERO_STATS.map((s) => (
              <div key={s.label} className="glass-card hero__card">
                <strong>
                  {s.value}
                  <sup>{s.unit}</sup>
                </strong>
                <span>{s.label}</span>
              </div>
            ))}
          </div>

          <form className="hero__search glass-card" action="#contact">
            <label>
              <span>Plot size</span>
              <select defaultValue="Any" aria-label="Plot size">
                <option>Any</option>
                <option>20 × 30</option>
                <option>30 × 40</option>
                <option>30 × 50</option>
                <option>40 × 60</option>
              </select>
            </label>
            <label>
              <span>Facing</span>
              <select defaultValue="Any" aria-label="Facing">
                <option>Any</option>
                <option>East</option>
                <option>North</option>
                <option>West</option>
                <option>South</option>
              </select>
            </label>
            <a href="#plans" className="btn btn--dark" data-cursor="Go">
              Find my plot →
            </a>
          </form>

          <div className="hero__scroll">
            <span>Scroll</span>
            <i />
          </div>
        </div>

        <div className="ticker" aria-hidden="true">
          <div className="ticker__track">
            {[0, 1].map((k) => (
              <span key={k}>
                {TICKER.map((t) => (
                  <b key={t}>
                    {t} <em>✦</em>
                  </b>
                ))}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
