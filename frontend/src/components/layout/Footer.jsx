import { Link } from 'react-router-dom';
import { MapPin, Mail, Phone } from 'lucide-react';

const CURRENT_YEAR = new Date().getFullYear();

export function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__grid">
          <div>
            <div style={{ marginBottom: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <img
                  src="/tie-logo.jpg"
                  alt="TIE — Think In English India"
                  className="navbar__logo-img"
                />
                <span className="navbar__wordmark">
                  TIE <span className="navbar__wordmark-accent">CLUB.</span>
                </span>
              </div>
              <div
                style={{
                  fontSize: '0.75rem',
                  color: 'var(--color-orange)',
                  fontWeight: 600,
                  marginTop: '0.25rem',
                }}
              >
                Empowering Skills. Building Futures.
              </div>
            </div>
            <p style={{ fontSize: '0.9rem', maxWidth: '320px', lineHeight: 1.65 }}>
              English communication, soft skills, personality development, and
              structured skill assessments across colleges through one
              centralized training management platform.
            </p>
          </div>

          <div>
            <h3 className="footer__heading">Navigation</h3>
            <ul className="footer__list">
              <li>
                <a href="/#top" className="footer__link">
                  Home
                </a>
              </li>
              <li>
                <a href="/#about" className="footer__link">
                  About TIE Club
                </a>
              </li>
              <li>
                <a href="/#events" className="footer__link">
                  Upcoming Events
                </a>
              </li>
              <li>
                <a href="/#trainers" className="footer__link">
                  Trainers
                </a>
              </li>
              <li>
                <a href="/#programs" className="footer__link">
                  Programs
                </a>
              </li>
              <li>
                <a href="/#gallery" className="footer__link">
                  Gallery
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="footer__heading">Portals</h3>
            <ul className="footer__list">
              <li>
                <Link to="/signin" className="footer__link">
                  Sign In
                </Link>
              </li>
              <li>
                <Link to="/signin" className="footer__link">
                  Admin Console
                </Link>
              </li>
              <li>
                <Link to="/signin" className="footer__link">
                  Trainer Portal
                </Link>
              </li>
              <li>
                <Link to="/signin" className="footer__link">
                  Student Portal
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="footer__heading">Campus Partner</h3>
            <ul className="footer__list">
              <li style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
                <MapPin size={16} style={{ color: 'var(--color-orange)', flexShrink: 0, marginTop: '3px' }} />
                <span>Dhaanish Chennai College of Engineering, Chennai</span>
              </li>
              <li style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <Mail size={16} style={{ color: 'var(--color-orange)', flexShrink: 0 }} />
                <a href="mailto:contact@tieclub.edu" className="footer__link">
                  contact@tieclub.edu
                </a>
              </li>
              <li style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <Phone size={16} style={{ color: 'var(--color-orange)', flexShrink: 0 }} />
                <span>+91 44 2715 6000</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer__bottom">
          <span>
            &copy; {CURRENT_YEAR} TIE CLUB. All rights reserved.
          </span>
          <span>Default Partner: Dhaanish Chennai College of Engineering</span>
        </div>
      </div>
    </footer>
  );
}
