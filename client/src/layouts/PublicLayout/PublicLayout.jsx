import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLiveOccupancy } from '../../hooks/useLiveOccupancy.js';
import { LiveOccupancyPill } from '../../components/ui/LiveOccupancyPill/LiveOccupancyPill.jsx';
import { GYM_INFO } from '../../utils/formatters.js';
import './public-layout.css';

export function PublicLayout() {
  const { user, token } = useAuth();
  const { currentOccupancy } = useLiveOccupancy(token);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pastHero, setPastHero] = useState(false);
  const location = useLocation();
  const isHome = location.pathname === '/';

  useEffect(() => {
    if (!isHome) {
      setPastHero(true);
      return;
    }

    const updateHeaderSolid = () => {
      const hero = document.querySelector('.hero-banner');
      if (!hero) {
        setPastHero(window.scrollY > 80);
        return;
      }
      const rect = hero.getBoundingClientRect();
      // Switch to solid once the hero's bottom edge reaches the bottom of the sticky navbar
      setPastHero(rect.bottom <= 84);
    };

    updateHeaderSolid();
    window.addEventListener('scroll', updateHeaderSolid, { passive: true });
    window.addEventListener('resize', updateHeaderSolid, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateHeaderSolid);
      window.removeEventListener('resize', updateHeaderSolid);
    };
  }, [isHome]);

  const portalPath =
    user?.role === 'ADMIN'
      ? '/admin/dashboard'
      : user?.role === 'ATTENDANT'
        ? '/attendant'
        : '/portal';

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', width: '100%' }}>
      {/* Top Utility Strip — Flush Edge-to-Edge */}
      <div className="utility-bar">
        <div className="utility-bar-left">
          <span className="utility-tag">#BOMBAFITNESS</span>
          <span className="utility-sep">|</span>
          <span>{GYM_INFO.location.toUpperCase()}</span>
          <span className="utility-sep hide-sm">|</span>
          <span className="hide-sm">{GYM_INFO.hours.toUpperCase()}</span>
        </div>

        <div className="utility-bar-right">
          <div className="utility-occupancy hide-sm">
            <LiveOccupancyPill count={currentOccupancy} />
          </div>
          <Link to="/pricing" className="utility-cta utility-cta-gold">
            ₱{GYM_INFO.dayPassPhp} DAY PASS
          </Link>
          {user ? (
            <Link to={portalPath} className="utility-cta utility-cta-dark">
              {user.role === 'CLIENT' ? 'PORTAL' : `${user.role} DESK`}
            </Link>
          ) : (
            <Link to="/login" className="utility-cta utility-cta-dark">
              LOGIN
            </Link>
          )}
        </div>
      </div>

      {/* Main Navigation Bar — Sticky to top; transparent over Hero, solid past Hero */}
      <header
        className={`site-header ${
          isHome ? (pastHero || menuOpen ? 'site-header-overlay site-header-solid' : 'site-header-overlay') : ''
        }`}
      >
        <div className="navbar-inner">
          <Link to="/" className="brand-lockup" onClick={() => setMenuOpen(false)}>
            <img
              src="/assets/bomba-logo.png"
              alt="Bomba Fitness Gym Logo"
              className="brand-logo-clean"
            />
          </Link>

          <nav className={`nav-links ${menuOpen ? 'open' : ''}`} aria-label="Primary navigation">
            <NavLink to="/" end className="nav-link" onClick={() => setMenuOpen(false)}>
              Home
            </NavLink>
            <NavLink to="/pricing" className="nav-link" onClick={() => setMenuOpen(false)}>
              Pricing
            </NavLink>
            <NavLink to="/announcements" className="nav-link" onClick={() => setMenuOpen(false)}>
              Announcements
            </NavLink>
            <NavLink to="/equipment" className="nav-link" onClick={() => setMenuOpen(false)}>
              Equipment
            </NavLink>
            <NavLink to="/products" className="nav-link" onClick={() => setMenuOpen(false)}>
              Products
            </NavLink>
            <a
              href={GYM_INFO.facebookUrl}
              target="_blank"
              rel="noreferrer"
              className="nav-link nav-link-accent"
              onClick={() => setMenuOpen(false)}
            >
              Facebook ↗
            </a>
          </nav>

          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle navigation menu"
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>

      <main style={{ flex: 1, width: '100%' }}>
        <Outlet context={{ currentOccupancy }} />
      </main>

      <footer className="site-footer">
        <div className="full-wrap">
          <div className="footer-grid">
            <div>
              <div className="brand-lockup" style={{ marginBottom: '1rem' }}>
                <img
                  src="/assets/bomba-logo.png"
                  alt="Bomba Fitness Gym"
                  className="brand-logo-clean"
                  style={{ width: '3.25rem', height: '3.25rem' }}
                />
                <div>
                  <div className="brand-name">BOMBA FITNESS GYM</div>
                  <div className="brand-sub">EST. 2026 · TURO, BOCAUE, BULACAN</div>
                </div>
              </div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', maxWidth: '24rem' }}>
                Serious iron, disciplined coaching, and an ego-free local lifting floor in Turo,
                Bocaue, Bulacan.
              </p>
            </div>

            <div>
              <div className="footer-heading">Navigation</div>
              <div className="footer-links">
                <Link to="/">Home</Link>
                <Link to="/pricing">Pricing & Day Pass</Link>
                <Link to="/equipment">Equipment Floor</Link>
                <Link to="/products">Gym Products</Link>
                <Link to="/announcements">Announcements</Link>
                <Link to="/login">Member & Staff Login</Link>
              </div>
            </div>

            <div>
              <div className="footer-heading">Location & Hours</div>
              <div className="footer-links">
                <span>{GYM_INFO.location}</span>
                <span>{GYM_INFO.hours}</span>
                <span>Sunday: Closed</span>
                <span>Walk-In Day Pass: ₱{GYM_INFO.dayPassPhp}</span>
              </div>
            </div>

            <div>
              <div className="footer-heading">Contact</div>
              <div className="footer-links">
                <span>{GYM_INFO.phone}</span>
                <span>{GYM_INFO.email}</span>
                <a
                  href={GYM_INFO.facebookUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: 'var(--gold-primary)' }}
                >
                  Official Facebook Page ↗
                </a>
              </div>
            </div>
          </div>

          <div className="footer-bottom font-mono">
            <span>© {new Date().getFullYear()} BOMBA FITNESS GYM · TURO, BOCAUE, BULACAN</span>
            <span>NO ONLINE BILLING · WALK-IN & COUNTER OPERATIONS</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
