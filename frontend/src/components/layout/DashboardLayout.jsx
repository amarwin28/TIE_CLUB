import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import './DashboardLayout.css';

export function DashboardLayout({
  title,
  subtitle,
  navItems,
  activeKey,
  onSelect,
  headerRight,
  children,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const displayName =
    user?.profile?.full_name || user?.email?.split('@')[0] || 'User';
  const initials = displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = async () => {
    await logout();
    navigate('/signin');
  };

  return (
    <div className="dash">
      {sidebarOpen && (
        <div
          className="dash__backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`dash__sidebar ${sidebarOpen ? 'dash__sidebar--open' : ''}`}>
        <div className="dash__brand">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <img
              src="/tie-logo.jpg"
              alt="TIE — Think In English India"
              className="navbar__logo-img"
            />
            <span className="navbar__wordmark">
              TIE <span className="navbar__wordmark-accent">CLUB.</span>
            </span>
          </div>
          <button
            type="button"
            className="dash__menu-toggle"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        <div className="dash__user">
          <div className="dash__avatar">{initials}</div>
          <div>
            <div className="dash__user-name">{displayName}</div>
            <div className="dash__user-role">
              {user?.profile?.student_code || user?.profile?.designation || user?.role}
            </div>
          </div>
        </div>

        <nav className="dash__nav" aria-label="Dashboard Sidebar">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.key === activeKey;
            return (
              <button
                key={item.key}
                type="button"
                className={`dash__nav-btn ${isActive ? 'dash__nav-btn--active' : ''}`}
                onClick={() => {
                  onSelect(item.key);
                  setSidebarOpen(false);
                }}
              >
                {Icon && <Icon size={17} />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="dash__logout">
          <button
            type="button"
            className="dash__nav-btn"
            onClick={handleLogout}
          >
            <LogOut size={17} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="dash__main">
        <header className="dash__topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              type="button"
              className="dash__menu-toggle"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
            >
              <Menu size={18} />
            </button>
            <div>
              <h1 className="heading-md">{title}</h1>
              {subtitle && (
                <p style={{ fontSize: '0.825rem', color: 'var(--color-charcoal)' }}>
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          {headerRight && <div>{headerRight}</div>}
        </header>

        <div className="dash__content">{children}</div>
      </div>
    </div>
  );
}
