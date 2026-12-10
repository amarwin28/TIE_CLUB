import { Link } from 'react-router-dom';
import { MapPin, Mail, Phone } from 'lucide-react';
import { THINKATHON_LAUNCH_MODE } from '../../config/launchConfig';

const CURRENT_YEAR = new Date().getFullYear();

export function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__grid">
          <div>
            <div style={{ marginBottom: '0.75rem' }}>
              <span className="navbar__wordmark">
                TIE<span className="navbar__wordmark-accent">.</span>
              </span>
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
                <Link to="/" className="footer__link">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/thinkathon" className="footer__link">
                  The Indian Thinkathon
                </Link>
              </li>
              <li>
                <Link to="/thinkathon/register" className="footer__link">
                  Thinkathon Registration
                </Link>
              </li>
              {!THINKATHON_LAUNCH_MODE && (
                <>
                  <li>
                    <a href="/#about" className="footer__link">
                      About TIE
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
                </>
              )}
              <li>
                <a href="/#contact" className="footer__link">
                  Contact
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
            <h3 className="footer__heading">Headquarters</h3>
            <ul className="footer__list">
              <li style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
                <MapPin size={16} style={{ color: 'var(--color-orange)', flexShrink: 0, marginTop: '3px' }} />
                <span>Guindy, Tamil Nadu</span>
              </li>
              <li style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <Mail size={16} style={{ color: 'var(--color-orange)', flexShrink: 0 }} />
                <a href="mailto:contact@tieglobal.in" className="footer__link">
                  contact@tieglobal.in
                </a>
              </li>
              <li style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <Phone size={16} style={{ color: 'var(--color-orange)', flexShrink: 0 }} />
                <span>8939333371</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer__bottom">
          <span>
            &copy; {CURRENT_YEAR} TIE. All rights reserved.
          </span>
          <span>TIE - A platform initiated by Lernen</span>
          <span>THE INDIAN THINKATHON • Chennai</span>
        </div>
      </div>
    </footer>
  );
}
