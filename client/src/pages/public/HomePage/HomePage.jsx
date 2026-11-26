import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ArrowRight, Dumbbell, Shield } from 'lucide-react';
import { Skeleton } from '../../../components/ui/Skeleton/Skeleton.jsx';
import { formatDateTime, formatPhp, GYM_INFO } from '../../../utils/formatters.js';
import './home-page.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export function HomePage() {
  const { currentOccupancy } = useOutletContext();
  const [coaches, setCoaches] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [products, setProducts] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch(`${API_BASE}/coaches`).then((r) => r.json()).catch(() => ({ coaches: [] })),
      fetch(`${API_BASE}/equipment`).then((r) => r.json()).catch(() => ({ equipment: [] })),
      fetch(`${API_BASE}/inventory`).then((r) => r.json()).catch(() => ({ products: [] })),
      fetch(`${API_BASE}/announcements`).then((r) => r.json()).catch(() => ({ announcements: [] }))
    ])
      .then(([c, e, p, a]) => {
        setCoaches(c.coaches || []);
        setEquipment(e.equipment || []);
        setProducts(p.products || []);
        setAnnouncements(a.announcements || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const pillars = [
    {
      num: '01',
      title: 'Serious Iron & Maintained Racks',
      body: 'Competition racks, plate-loaded presses, full dumbbell runs, and daily inspected cables built for real progression.'
    },
    {
      num: '02',
      title: 'Zero-Ego Local Floor Culture',
      body: 'A disciplined training room in Turo, Bocaue where first-time lifters and seasoned athletes train side by side.'
    },
    {
      num: '03',
      title: 'Live Floor Transparency',
      body: 'Check current gym occupancy and live equipment availability online before you ever pack your gym bag.'
    },
    {
      num: '04',
      title: 'Straightforward ₱80 Day Pass',
      body: 'No hidden contracts, no predatory auto-billing. Walk in, scan at the desk, put the work in.'
    }
  ];

  return (
    <div className="landing-page">
      {/* 1. FULL-BLEED CINEMATIC HERO WITH GRADUAL FADE TO BLACK */}
      <section className="hero-banner">
        <img
          src="/assets/bomba-hero.jpg"
          alt="Athlete flexing inside Bomba Fitness Gym"
          className="hero-banner-img"
        />
        <div className="hero-banner-gradient" aria-hidden="true" />

        <div className="hero-banner-content">
          <h1 className="hero-banner-title">
            BUILD YOUR STRENGTH. <span>OWN YOUR PROGRESS.</span>
          </h1>
          <p className="hero-banner-subtitle">
            TURO, BOCAUE, BULACAN · MONDAY – SATURDAY · {currentOccupancy}{' '}
            {currentOccupancy === 1 ? 'MEMBER' : 'MEMBERS'} TRAINING NOW
          </p>
          <div className="hero-banner-actions">
            <Link to="/pricing" className="hero-cta-primary">
              VIEW PRICING
            </Link>
            <a href="#why-bomba" className="hero-cta-secondary">
              EXPLORE THE GYM
            </a>
          </div>
        </div>
      </section>

      {/* 2. MEET THE COACHES — BORDERLESS EDITORIAL PORTRAITS */}
      <section className="landing-section">
        <div className="full-wrap">
          <div className="landing-section-head">
            <h2 className="landing-heading">Meet The Coaches</h2>
            <p className="landing-lead">
              Practical strength, hypertrophy, and foundational movement guidance directly on the
              floor.
            </p>
          </div>

          {loading ? (
            <Skeleton type="card" count={3} columns={3} imageHeight="22rem" label="Loading coaches..." />
          ) : (
            <div className="coaches-editorial-grid">
              {coaches.slice(0, 3).map((coach) => (
                <article key={coach.id} className="coach-editorial-item">
                  <div className="coach-portrait-frame">
                    {coach.imageUrl ? (
                      <img
                        src={coach.imageUrl}
                        alt={coach.fullName}
                        loading="lazy"
                      />
                    ) : (
                      <div className="media-fallback">
                        <Shield size={44} strokeWidth={1.2} />
                      </div>
                    )}
                  </div>
                  <div className="coach-editorial-meta">
                    <div className="meta-line-gold">{coach.title}</div>
                    <h3 className="item-heading">{coach.fullName}</h3>
                    <p className="item-copy">{coach.bio}</p>
                    {coach.specialties?.length > 0 && (
                      <div className="meta-line-muted">
                        {coach.specialties.join('  /  ')}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. WHY TRAIN AT BOMBA FITNESS — ARCHITECTURAL NUMBERED STRIP */}
      <section id="why-bomba" className="landing-section landing-section-alt">
        <div className="full-wrap">
          <div className="landing-section-head">
            <h2 className="landing-heading">Why Train At Bomba Fitness</h2>
          </div>

          <div className="pillars-editorial">
            {pillars.map((p) => (
              <div key={p.num} className="pillar-editorial-col">
                <div className="pillar-editorial-num">{p.num}</div>
                <h3 className="item-heading">{p.title}</h3>
                <p className="item-copy">{p.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. EQUIPMENT FLOOR — FULL-WIDTH EDITORIAL GRID */}
      <section className="landing-section">
        <div className="full-wrap">
          <div className="landing-section-head">
            <h2 className="landing-heading">Gym Equipment</h2>
            <Link to="/equipment" className="text-cta-link">
              View All Equipment <ArrowRight size={17} />
            </Link>
          </div>

          {loading ? (
            <Skeleton type="card" count={6} columns={3} imageHeight="14rem" label="Loading gym equipment..." />
          ) : (
            <div className="equipment-editorial-grid">
              {equipment.slice(0, 6).map((item) => (
                <article key={item.id} className="equipment-editorial-item">
                  <div className="equipment-img-frame">
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt={item.name} loading="lazy" />
                    ) : (
                      <div className="media-fallback">
                        <Dumbbell size={40} strokeWidth={1.2} />
                      </div>
                    )}
                  </div>
                  <div className="equipment-editorial-body">
                    <div className="equipment-meta-row">
                      <span className="meta-line-muted">{item.category}</span>
                      <span
                        className={`status-text ${item.status === 'UNDER_MAINTENANCE'
                            ? 'status-text-warn'
                            : 'status-text-ok'
                          }`}
                      >
                        {item.status === 'UNDER_MAINTENANCE' ? 'UNDER MAINTENANCE' : 'AVAILABLE'}
                      </span>
                    </div>
                    <h3 className="item-heading">{item.name}</h3>
                    <p className="item-copy">{item.description}</p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. PRODUCTS & FUEL — ARCHITECTURAL TWO-COLUMN COUNTER LEDGER */}
      <section className="landing-section landing-section-alt">
        <div className="full-wrap">
          <div className="landing-section-head">
            <h2 className="landing-heading">Counter Fuel & Gear</h2>
            <Link to="/products" className="text-cta-link">
              View All Products <ArrowRight size={17} />
            </Link>
          </div>

          {loading ? (
            <Skeleton type="list" rows={4} label="Loading counter products..." />
          ) : (
            <div className="product-ledger-grid">
              {products.slice(0, 6).map((prod) => (
                <div key={prod.id} className="product-ledger-row">
                  <div className="product-ledger-info">
                    <div className="meta-line-gold">{prod.category}</div>
                    <h3 className="item-heading">{prod.name}</h3>
                    <p className="item-copy">{prod.description}</p>
                  </div>
                  <div className="product-ledger-price">
                    <div className="price-figure">{formatPhp(prod.pricePhp)}</div>
                    <div
                      className={`status-text ${prod.currentStock > 0 ? 'status-text-ok' : 'status-text-danger'
                        }`}
                    >
                      {prod.currentStock > 0 ? `${prod.currentStock} IN STOCK` : 'OUT OF STOCK'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6. ANNOUNCEMENTS & EVENTS — EDITORIAL NEWSPAPER LIST */}
      <section className="landing-section">
        <div className="full-wrap">
          <div className="landing-section-head">
            <h2 className="landing-heading">Announcements & Events</h2>
            <Link to="/announcements" className="text-cta-link">
              All Announcements <ArrowRight size={17} />
            </Link>
          </div>

          {loading ? (
            <Skeleton type="list" rows={3} label="Loading announcements..." />
          ) : (
            <div className="announcements-editorial-list">
              {announcements.slice(0, 3).map((ann) => (
                <Link
                  key={ann.id}
                  to={`/announcements/${ann.id}`}
                  className="announcement-editorial-row announcement-editorial-link"
                >
                  <div className="announcement-col-meta">
                    <div className="meta-line-gold">{ann.category}</div>
                    <div className="meta-line-muted">
                      {formatDateTime(ann.publishedAt || ann.createdAt)}
                    </div>
                  </div>
                  <div className="announcement-col-main">
                    <h3 className="item-heading announcement-row-title">
                      {ann.title}
                    </h3>
                    <p className="item-copy">{ann.summary}</p>
                  </div>
                  <div className="announcement-col-event">
                    {ann.eventDate ? (
                      <>
                        <div className="meta-line-muted">EVENT DATE</div>
                        <div className="font-mono" style={{ fontSize: '0.85rem', color: 'var(--text-primary)' }}>
                          {formatDateTime(ann.eventDate)}
                        </div>
                      </>
                    ) : null}
                    <span className="text-cta-link" style={{ justifyContent: 'flex-end', marginTop: '0.35rem' }}>
                      Read Details <ArrowRight size={14} />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 7. PRICING — FULL-WIDTH HIGH-CONTRAST SPLIT */}
      <section className="landing-section landing-section-alt">
        <div className="full-wrap">
          <div className="landing-section-head">
            <h2 className="landing-heading">Straightforward Pricing</h2>
            <Link to="/pricing" className="text-cta-link">
              Full Pricing Details <ArrowRight size={17} />
            </Link>
          </div>

          <div className="pricing-split">
            <div className="pricing-slab pricing-slab-featured">
              <div className="meta-line-gold">WALK-IN SESSION</div>
              <h3 className="pricing-slab-title">Day Pass</h3>
              <div className="pricing-slab-amount">
                ₱{GYM_INFO.dayPassPhp}
                <span>/ DAY</span>
              </div>
              <p className="item-copy">
                Full single-day floor access to free weights, power racks, strength machines, and
                cardio equipment. Settle directly at the front desk—no online subscriptions.
              </p>
            </div>

            <div className="pricing-slab">
              <div className="meta-line-muted">REGULAR TRAINING</div>
              <h3 className="pricing-slab-title">Monthly Pass</h3>
              <div className="pricing-slab-amount" style={{ color: 'var(--text-primary)' }}>
                PLACEHOLDER
                <span>/ MONTH</span>
              </div>
              <p className="item-copy">
                Placeholder Monthly rate—ask our Turo, Bocaue front desk attendant for current
                monthly promos and 30-minute QR onboarding.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 8. FINAL LOCATION & CTA STATEMENT */}
      <section className="landing-cta-band">
        <div className="full-wrap landing-cta-inner">
          <div>
            <h2 className="landing-heading" style={{ fontSize: 'clamp(2.5rem, 5vw, 4.25rem)' }}>
              Ready To Train In Bocaue?
            </h2>
            <p className="landing-lead" style={{ marginTop: '0.6rem' }}>
              {GYM_INFO.location} · Open {GYM_INFO.hours}. Register at the front desk via QR code or
              offline walk-in onboarding.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
            <a
              href={GYM_INFO.facebookUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary"
            >
              Message On Facebook ↗
            </a>
            <Link to="/login" className="btn btn-primary">
              Member Login
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
