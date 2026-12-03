import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, LogIn } from 'lucide-react';
import { Button } from '../ui';

const NAV_LINKS = [
  { label: 'Home', href: '/#top' },
  { label: 'About', href: '/#about' },
  { label: 'Events', href: '/#events' },
  { label: 'Trainers', href: '/#trainers' },
  { label: 'Programs', href: '/#programs' },
  { label: 'Gallery', href: '/#gallery' },
  { label: 'Contact', href: '/#contact' },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const handleNavClick = () => {
    setMobileOpen(false);
  };

  return (
    <header className="navbar">
      <div className="container navbar__inner">
        <Link
          to="/"
          className="navbar__brand"
          onClick={handleNavClick}
          aria-label="TIE CLUB Home"
        >
          <img
            src="/tie-logo.jpg"
            alt="TIE — Think In English India"
            className="navbar__logo-img"
          />
          <span className="navbar__wordmark">
            TIE <span className="navbar__wordmark-accent">CLUB.</span>
          </span>
        </Link>

        <nav className="navbar__links" aria-label="Primary Navigation">
          {NAV_LINKS.map((item) =>
            location.pathname === '/' ? (
              <a
                key={item.label}
                href={item.href.replace('/', '')}
                className="navbar__link"
              >
                {item.label}
              </a>
            ) : (
              <Link key={item.label} to={item.href} className="navbar__link">
                {item.label}
              </Link>
            )
          )}
        </nav>

        <div className="navbar__actions">
          <Button to="/signin" variant="primary" size="sm">
            <LogIn size={15} />
            Sign In
          </Button>
        </div>

        <button
          type="button"
          className="navbar__menu-btn"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {mobileOpen && (
        <div className="navbar__mobile-drawer">
          <nav className="navbar__mobile-links" aria-label="Mobile Navigation">
            {NAV_LINKS.map((item) =>
              location.pathname === '/' ? (
                <a
                  key={item.label}
                  href={item.href.replace('/', '')}
                  className="navbar__link"
                  onClick={handleNavClick}
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.label}
                  to={item.href}
                  className="navbar__link"
                  onClick={handleNavClick}
                >
                  {item.label}
                </Link>
              )
            )}
          </nav>
          <Button
            to="/signin"
            variant="primary"
            size="md"
            onClick={handleNavClick}
          >
            <LogIn size={16} />
            Sign In
          </Button>
        </div>
      )}
    </header>
  );
}
