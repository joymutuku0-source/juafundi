import { useState } from 'react';
import carpentryWorkshop from './assets/carpentry-workshop.jpg';

export function AboutPage({ onNavigate }) {
  return (
    <div className="fade-in">
      <div className="hero about-hero">
        <div className="about-hero-copy">
          <span className="hero-kicker">Trusted hands. Quality work.</span>
        <h2>Building Trust in Nairobi's Jua Kali Sector</h2>
        <p>
          JuaFundi connects homeowners and businesses across Nairobi estates with ID-verified, caretaker-endorsed technicians—eliminating guesswork and surprise charges.
        </p>
        </div>
        <img className="about-hero-image" src={carpentryWorkshop} alt="Carpenter working in a wood workshop" />
      </div>

      <div className="grid">
        <div className="card fundi-card">
          <span className="badge badge-verified">01 • Safety First</span>
          <h3 style={{ margin: '10px 0' }}>Verified Local Artisans</h3>
          <p style={{ color: '#475569', lineHeight: '1.6' }}>
            Every fundi on our platform undergoes National ID verification and local estate endorsement so you know exactly who is entering your home.
          </p>
        </div>

        <div className="card fundi-card">
          <span className="badge badge-avail">02 • Fair Pricing</span>
          <h3 style={{ margin: '10px 0' }}>Transparent M-Pesa Escrow</h3>
          <p style={{ color: '#475569', lineHeight: '1.6' }}>
            Standardized inspection fees paid via M-Pesa protect both clients from sudden price hikes and artisans from non-payment.
          </p>
        </div>

        <div className="card fundi-card">
          <span className="badge badge-unverified">03 • Smart Guidance</span>
          <h3 style={{ margin: '10px 0' }}>AI Hardware &amp; DIY Check</h3>
          <p style={{ color: '#475569', lineHeight: '1.6' }}>
            Our Smart Fundi Assistant tells you if a minor leak is a quick DIY fix and lists the exact parts to buy at your local hardware shop.
          </p>
        </div>
      </div>

      <div className="craftsmanship-feature card">
        <div>
          <span className="badge badge-avail">Crafted with skill</span>
          <h3>Local expertise you can see</h3>
          <p>
            From careful repairs to detailed custom work, JuaFundi helps you find skilled artisans who take pride in every job.
          </p>
          <button className="btn btn-primary" onClick={() => onNavigate('DIRECTORY')}>
            Find a Fundi Near You
          </button>
        </div>
      </div>

      <div className="card" style={{ textAlign: 'center', padding: '36px' }}>
        <h3>Browse verified artisans in Nairobi</h3>
        <p style={{ color: '#475569', margin: '10px 0 20px' }}>
          Browse verified plumbers, electricians, painters, welders and carpenters in all of Nairobi.
        </p>
        <button className="btn btn-primary" onClick={() => onNavigate('DIRECTORY')}>
          Explore Verified Fundis
        </button>
      </div>
    </div>
  );
}

export function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', estate: 'Westlands', message: '' });

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div className="fade-in">
      <div className="hero">
        <h2>Get in Touch With JuaFundi</h2>
        <p>
          Have a question about fundi verification, estate partnerships, or an ongoing booking? Reach out to our Nairobi support team.
        </p>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1fr' }}>
        <div className="card" style={{ order: 2 }}>
          <h3>Nairobi Support Desk</h3>
          <p style={{ color: '#475569', margin: '12px 0', lineHeight: '1.7' }}>
            <strong>Office Location:</strong> Jogoo Road / Makadara Hub, Nairobi, Kenya<br />
            <strong>Phone / WhatsApp:</strong> +254 700 123 456<br />
            <strong>Email:</strong> support@juafundi.co.ke<br />
            <strong>Hours:</strong> Mon – Sat, 7:30 AM – 7:00 PM EAT
          </p>
          <div style={{ background: '#f0fdfa', padding: '14px', borderRadius: '8px', borderLeft: '4px solid #0f766e' }}>
            <strong>Are you an Apartment Caretaker or Hardware Owner?</strong>
            <p style={{ fontSize: '14px', color: '#334155', marginTop: '4px' }}>
              Partner with us to endorse reliable technicians in your court or supply materials for local jobs.
            </p>
          </div>
        </div>

        <div className="card" style={{ order: 1 }}>
          <h3>Send Us a Message</h3>
          {submitted ? (
            <div style={{ textAlign: 'center', padding: '30px 10px' }}>
              <h3 style={{ color: '#16a34a', marginBottom: '8px' }}>✓ Message Received!</h3>
              <p style={{ color: '#475569', marginBottom: '16px' }}>
                Asante, <strong>{form.name}</strong>. Our Nairobi support team will reply via email or WhatsApp shortly.
              </p>
              <button className="btn btn-primary" onClick={() => { setSubmitted(false); setForm({ name: '', email: '', estate: 'Westlands', message: '' }); }}>
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <label>Your Name</label>
              <input required placeholder="e.g. Wanjiku Mwangi" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <label>Email Address</label>
              <input type="email" required placeholder="you@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              <label>Your Estate</label>
              <select value={form.estate} onChange={(e) => setForm({ ...form, estate: e.target.value })}>
                <option value="Westlands">Westlands</option>
                <option value="Dagoretti North">Dagoretti North</option>
                <option value="Dagoretti South">Dagoretti South</option>
                <option value="Lang'ata">Lang'ata</option>
                <option value="Kibra">Kibra</option>
                <option value="Roysambu">Roysambu</option>
                <option value="Kasarani">Kasarani</option>
                <option value="Ruaraka">Ruaraka</option>
                <option value="Embakasi South">Embakasi South</option>
                <option value="Embakasi North">Embakasi North</option>
                <option value="Embakasi Central">Embakasi Central</option>
                <option value="Embakasi East">Embakasi East</option>
                <option value="Embakasi West">Embakasi West</option>
                <option value="Makadara">Makadara</option>
                <option value="Kamukunji">Kamukunji</option>
                <option value="Starehe">Starehe</option>
                <option value="Mathare">Mathare</option>
              </select>
              <label>How can we help?</label>
              <textarea rows="4" required placeholder="Tell us about your inquiry..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                Send Message
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
