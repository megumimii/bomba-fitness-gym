import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { GYM_INFO } from '../../../utils/formatters.js';
import './pricing-page.css';

export function PricingPage() {
  return (
    <section className="section-block pricing-section">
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

        <div className="grid-2 pricing-plans-grid">
          <div className="panel pricing-panel-featured">
            <span className="badge badge-gold">Most Popular</span>
            <h2 className="font-display pricing-plan-title">
              Day Pass
            </h2>
            <div className="font-display pricing-plan-price pricing-plan-price-gold">
              ₱{GYM_INFO.dayPassPhp}
              <span className="pricing-plan-unit">
                / DAY
              </span>
            </div>
            <ul className="pricing-feature-list">
              {[
                'Full access to free weights, power racks, and strength machines',
                'Cardio zone access included',
                'Personal QR attendance pass upon registration',
                'Valid Monday – Saturday during gym hours'
              ].map((line) => (
                <li key={line} className="pricing-feature-item">
                  <Check size={16} color="var(--gold-primary)" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="panel">
            <span className="badge">Regular Lifters</span>
            <h2 className="font-display pricing-plan-title">
              Monthly Pass (Placeholder)
            </h2>
            <div className="font-display pricing-plan-price pricing-plan-price-neutral">
              ₱—
              <span className="pricing-plan-unit">
                / MONTH (PLACEHOLDER)
              </span>
            </div>
            <ul className="pricing-feature-list">
              {[
                'Placeholder monthly rate — inquire at the front desk',
                'Unlimited check-ins Monday – Saturday',
                'Digital QR check-in & personal training history',
                'No automatic online credit card charges'
              ].map((line) => (
                <li key={line} className="pricing-feature-item">
                  <Check size={16} color="var(--gold-primary)" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="panel">
          <span className="eyebrow">How Registration Works</span>
          <h3 className="font-display pricing-onboarding-title">
            First-Time Member Onboarding
          </h3>
          <div className="grid-3">
            <div>
              <div className="font-mono pricing-step-label">
                STEP 01
              </div>
              <p className="pricing-step-copy">
                Visit Bomba Fitness Gym in Turo, Bocaue, Bulacan and ask the Admin or Desk Attendant
                to generate a 30-minute Registration QR Code.
              </p>
            </div>
            <div>
              <div className="font-mono pricing-step-label">
                STEP 02
              </div>
              <p className="pricing-step-copy">
                Scan the QR to create your profile, or let the attendant create your account offline
                if you have no mobile data (with a one-time temporary password).
              </p>
            </div>
            <div>
              <div className="font-mono pricing-step-label">
                STEP 03
              </div>
              <p className="pricing-step-copy">
                Log into the Member Portal to get your personal QR pass for fast floor check-ins and
                check-outs. <Link to="/login" className="pricing-login-link">Login here →</Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
