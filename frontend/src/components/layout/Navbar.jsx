import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, LogIn } from 'lucide-react';
import { Button } from '../ui';
import { THINKATHON_LAUNCH_MODE } from '../../config/launchConfig';

const LAUNCH_NAV_LINKS = [
  { label: 'Home', href: '/' , isRoute: true },
  { label: 'Thinkathon', href: '/thinkathon', isRoute: true },
  { label: 'About', href: '/#about-thinkathon' },
  { label: 'Categories', href: '/#categories' },
  { label: 'Q&A', href: '/#faq' },
  { label: 'Contact', href: '/#contact' },
];

const STANDARD_NAV_LINKS = [
  { label: 'Home', href: '/#top' },
  { label: 'Thinkathon', href: '/thinkathon', isRoute: true },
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
  const navLinks = THINKATHON_LAUNCH_MODE ? LAUNCH_NAV_LINKS : STANDARD_NAV_LINKS;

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
          aria-label="TIE Home"
        >
          <span className="navbar__wordmark">
            TIE<span className="navbar__wordmark-accent">.</span>
          </span>
        </Link>

        <nav className="navbar__links" aria-label="Primary Navigation">
          {navLinks.map((item) =>
            !item.isRoute && location.pathname === '/' ? (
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
            {navLinks.map((item) =>
              !item.isRoute && location.pathname === '/' ? (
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
