import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  ClipboardList,
  Dumbbell,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Package,
  QrCode,
  ShieldCheck,
  Users,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLiveOccupancy } from '../../hooks/useLiveOccupancy.js';
import { LiveOccupancyPill } from '../../components/ui/LiveOccupancyPill/LiveOccupancyPill.jsx';
import { LoadingButton } from '../../components/ui/LoadingButton/LoadingButton.jsx';
import './staff-layout.css';

export function StaffLayout({ mode = 'ADMIN' }) {
  const { user, token, logout } = useAuth();
  const { currentOccupancy } = useLiveOccupancy(token);
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login');
    } finally {
      setLoggingOut(false);
    }
  };

  const adminLinks = [
    { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/admin/attendance', label: 'Attendance Desk', icon: QrCode },
    { to: '/admin/clients', label: 'Clients', icon: Users },
    { to: '/admin/coaches', label: 'Coaches', icon: ShieldCheck },
    { to: '/admin/equipment', label: 'Equipment', icon: Dumbbell },
    { to: '/admin/items', label: 'Inventory / Items', icon: Package },
    { to: '/admin/announcements', label: 'Announcements', icon: Megaphone },
    { to: '/admin/staff', label: 'Staff Accounts', icon: Activity },
    { to: '/admin/reports', label: 'EOD Reports', icon: FileSpreadsheet },
    { to: '/admin/logs', label: 'History / Logs', icon: ClipboardList }
  ];

  const attendantLinks = [
    { to: '/attendant', label: 'Floor Check-In / Out', icon: QrCode }
  ];

  const links = mode === 'ADMIN' ? adminLinks : attendantLinks;

  return (
    <div className="staff-shell">
      <aside className="staff-sidebar">
        <div className="staff-sidebar-head">
          <Link to="/" className="brand-lockup" onClick={() => setMenuOpen(false)}>
            <img src="/assets/bomba-logo.png" alt="Bomba Fitness" className="brand-logo" />
            <div>
              <div className="brand-name" style={{ fontSize: '1.2rem' }}>
                BOMBA OPS
              </div>
              <div className="brand-sub">{mode} PANEL</div>
            </div>
          </Link>

          <button
            type="button"
            className="staff-sidebar-toggle"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <div className={`staff-sidebar-body ${menuOpen ? 'open' : ''}`}>
          <nav className="sidebar-nav" aria-label="Staff navigation">
            {links.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className="sidebar-link"
                  onClick={() => setMenuOpen(false)}
                >
                  <Icon size={17} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="staff-sidebar-footer">
            <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>{user?.fullName}</div>
            <div className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--gold-primary)', marginBottom: '0.75rem' }}>
              {user?.role} · @{user?.username}
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Link
                to="/"
                className="btn btn-secondary btn-sm"
                style={{ flex: 1 }}
                onClick={() => setMenuOpen(false)}
              >
                Public Site
              </Link>
              <LoadingButton
                type="button"
                className="btn btn-danger btn-sm"
                loading={loggingOut}
                loadingText=""
                onClick={handleLogout}
                aria-label="Logout"
              >
                <LogOut size={15} />
              </LoadingButton>
            </div>
          </div>
        </div>
      </aside>

      <div className="staff-main">
        <header className="staff-topbar">
          <div className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            BOMBA FITNESS GYM · TURO, BOCAUE, BULACAN
          </div>
          <LiveOccupancyPill count={currentOccupancy} />
        </header>
        <main className="staff-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
