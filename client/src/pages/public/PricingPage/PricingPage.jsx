import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { GYM_INFO } from '../../../utils/formatters.js';

export function PricingPage() {
  return (
    <section className="section-block" style={{ borderBottom: 'none' }}>
      <div className="container">
        <div className="section-header-row">
          <div>
            <span className="eyebrow">Rates & Entry</span>
            <h1 className="section-title">Gym Pricing</h1>
          </div>
          <p className="section-subtitle">
            Walk-in friendly pricing at Turo, Bocaue, Bulacan. All payments are settled at the front
            desk—no online subscriptions or surprise fees.
          </p>
        </div>

        <div className="grid-2" style={{ marginBottom: '2.5rem' }}>
          <div className="panel" style={{ borderColor: 'var(--gold-primary)' }}>
            <span className="badge badge-gold">Most Popular</span>
            <h2 className="font-display" style={{ fontSize: '2.4rem', marginTop: '0.8rem' }}>
              Day Pass
            </h2>
            <div className="font-display" style={{ fontSize: '4rem', color: 'var(--gold-primary)', marginBlock: '0.5rem' }}>
              ₱{GYM_INFO.dayPassPhp}
              <span style={{ fontSize: '1.15rem', color: 'var(--text-secondary)', marginLeft: '0.5rem' }}>
                / DAY
              </span>
            </div>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.65rem', color: 'var(--text-secondary)', marginTop: '1.25rem' }}>
              {[
                'Full access to free weights, power racks, and strength machines',
                'Cardio zone access included',
                'Personal QR attendance pass upon registration',
                'Valid Monday – Saturday during gym hours'
              ].map((line) => (
                <li key={line} style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                  <Check size={16} color="var(--gold-primary)" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="panel">
            <span className="badge">Regular Lifters</span>
            <h2 className="font-display" style={{ fontSize: '2.4rem', marginTop: '0.8rem' }}>
              Monthly Pass (Placeholder)
            </h2>
            <div className="font-display" style={{ fontSize: '4rem', color: 'var(--text-primary)', marginBlock: '0.5rem' }}>
              ₱—
              <span style={{ fontSize: '1.15rem', color: 'var(--text-secondary)', marginLeft: '0.5rem' }}>
                / MONTH (PLACEHOLDER)
              </span>
            </div>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.65rem', color: 'var(--text-secondary)', marginTop: '1.25rem' }}>
              {[
                'Placeholder monthly rate — inquire at the front desk',
                'Unlimited check-ins Monday – Saturday',
                'Digital QR check-in & personal training history',
                'No automatic online credit card charges'
              ].map((line) => (
                <li key={line} style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                  <Check size={16} color="var(--gold-primary)" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="panel">
          <span className="eyebrow">How Registration Works</span>
          <h3 className="font-display" style={{ fontSize: '1.85rem', marginTop: '0.4rem', marginBottom: '1rem' }}>
            First-Time Member Onboarding
          </h3>
          <div className="grid-3">
            <div>
              <div className="font-mono" style={{ color: 'var(--gold-primary)', fontSize: '0.8rem' }}>
                STEP 01
              </div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginTop: '0.35rem' }}>
                Visit Bomba Fitness Gym in Turo, Bocaue, Bulacan and ask the Admin or Desk Attendant
                to generate a 30-minute Registration QR Code.
              </p>
            </div>
            <div>
              <div className="font-mono" style={{ color: 'var(--gold-primary)', fontSize: '0.8rem' }}>
                STEP 02
              </div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginTop: '0.35rem' }}>
                Scan the QR to create your profile, or let the attendant create your account offline
                if you have no mobile data (with a one-time temporary password).
              </p>
            </div>
            <div>
              <div className="font-mono" style={{ color: 'var(--gold-primary)', fontSize: '0.8rem' }}>
                STEP 03
              </div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginTop: '0.35rem' }}>
                Log into the Member Portal to get your personal QR pass for fast floor check-ins and
                check-outs. <Link to="/login" style={{ color: 'var(--gold-primary)' }}>Login here →</Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
