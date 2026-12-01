'use client';

import { useState, type FormEvent } from 'react';

const INTERESTS = ['20 × 30', '30 × 40', '30 × 50', '40 × 60', 'Site visit', 'Loan help', 'Investment'];

export default function EnquiryForm() {
  const [sent, setSent] = useState(false);
  const [picked, setPicked] = useState<string[]>(['Site visit']);

  const toggle = (v: string) => setPicked((p) => (p.includes(v) ? p.filter((x) => x !== v) : [...p, v]));

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // Connect to your CRM / WhatsApp / email API here (e.g. a Next.js route handler).
    setSent(true);
  };

  if (sent) {
    return (
      <div className="form form--sent" role="status">
        <p className="serif">
          Dhanyavaadagalu! <em>Our team will call you</em> within one working day.
        </p>
      </div>
    );
  }

  return (
    <form className="form" onSubmit={onSubmit}>
      <div className="form__row">
        <label>
          <span>Full name</span>
          <input name="name" required autoComplete="name" placeholder="Your name" />
        </label>
        <label>
          <span>Mobile</span>
          <input name="phone" type="tel" required autoComplete="tel" placeholder="+91" inputMode="tel" />
        </label>
      </div>
      <label>
        <span>Email</span>
        <input name="email" type="email" autoComplete="email" placeholder="you@example.com" />
      </label>
      <fieldset>
        <legend>I’m interested in</legend>
        <div className="chips">
          {INTERESTS.map((i) => (
            <button
              type="button"
              key={i}
              aria-pressed={picked.includes(i)}
              className={picked.includes(i) ? 'is-on' : ''}
              onClick={() => toggle(i)}
            >
              {i}
            </button>
          ))}
        </div>
      </fieldset>
      <label>
        <span>Message</span>
        <textarea name="message" rows={3} placeholder="Preferred visit date, questions…" />
      </label>
      <button type="submit" className="btn btn--gold form__submit" data-cursor="Send">
        Book my site visit <span aria-hidden="true">→</span>
      </button>
    </form>
  );
}
