import SmoothScroll from '@/components/SmoothScroll';
import Loader from '@/components/Loader';
import Nav from '@/components/Nav';
import MobileBar from '@/components/MobileBar';
import Cursor from '@/components/Cursor';
import Reveal from '@/components/Reveal';
import SiteBuild from '@/components/SiteBuild';
import InsideHome from '@/components/InsideHome';
import Amenities from '@/components/Amenities';
import Residences from '@/components/Residences';
import LayoutPlan from '@/components/LayoutPlan';
import EnquiryForm from '@/components/EnquiryForm';
import { Statement, Numbers, Nearby, Specs } from '@/components/Sections';
import { PROJECT, MAPS } from '@/lib/site';

export default function Home() {
  return (
    <>
      <Loader />
      <SmoothScroll />
      <Reveal />
      <Cursor />
      <Nav />
      <MobileBar />
      <div className="grain" aria-hidden="true" />

      <main>
        <SiteBuild />
        <InsideHome />
        <Nearby />
        <Statement />
        <Numbers />
        <Residences />
        <LayoutPlan />
        <Amenities />
        <Specs />

        <section id="contact" className="contact" data-tone="light">
          <div className="contact__copy" data-reveal>
            <p className="eyebrow">
              <i /> Let&rsquo;s talk
            </p>
            <h2 className="display">
              Begin your <em>golden</em> journey.
            </h2>
            <p className="muted">
              Site visits every day, 9:30 am to 6:30 pm. Call or WhatsApp us and we&rsquo;ll arrange free pick-up from
              Mulbagal or Kolar.
            </p>
            <dl className="contact__info">
              <div>
                <dt>Site address</dt>
                <dd>
                  {PROJECT.address} · Plus code {PROJECT.plusCode}
                </dd>
              </div>
              <div>
                <dt>Call / WhatsApp</dt>
                <dd>
                  <a href={`tel:${PROJECT.phone.replace(/\s/g, '')}`}>{PROJECT.phone}</a>
                </dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>
                  <a href={`mailto:${PROJECT.email}`}>{PROJECT.email}</a>
                </dd>
              </div>
            </dl>
          </div>
          <div className="contact__map" data-reveal>
            <iframe
              title="MR Golden City on Google Maps"
              src={MAPS.embed}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
            <div className="contact__map-actions">
              <a className="btn btn--gold" href={MAPS.directions} target="_blank" rel="noopener noreferrer">
                Get directions <span aria-hidden="true">→</span>
              </a>
              <a className="btn btn--glass" href={MAPS.open} target="_blank" rel="noopener noreferrer">
                Open in Google Maps
              </a>
            </div>
          </div>
          <div className="glass-card contact__form" data-reveal>
            <EnquiryForm />
          </div>
          <p className="contact__ghost" aria-hidden="true">
            MR
          </p>
        </section>
      </main>

      <footer className="footer" data-tone="light">
        <div className="marquee" aria-hidden="true">
          <div className="marquee__track">
            {[0, 1].map((k) => (
              <span key={k}>
                MR <em>Golden City</em> · {PROJECT.tagline} ·&nbsp;
              </span>
            ))}
          </div>
        </div>
        <div className="footer__row">
          <span>© 2026 {PROJECT.name}, {PROJECT.city}</span>
          <span>RERA: {PROJECT.rera}</span>
          <a href="#home" className="link">
            Back to top ↑
          </a>
        </div>
      </footer>
    </>
  );
}
