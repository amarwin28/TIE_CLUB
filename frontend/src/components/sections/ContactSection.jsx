import { useState } from 'react';
import { Mail, Phone, Globe, Send } from 'lucide-react';
import { Button, Card, SectionHeader, Heading, Text } from '../ui';
import { apiRequest } from '../../services/api';

export function ContactSection() {
  const [form, setForm] = useState({ fullName: '', email: '', message: '' });
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/public/contact', {
        method: 'POST',
        body: form,
      });
      setStatusMsg(res.message || 'Your inquiry has been received.');
      setForm({ fullName: '', email: '', message: '' });
    } catch (err) {
      setErrorMsg(err.message || 'Unable to submit inquiry right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="section section--dusty" id="contact">
      <div className="container contact-grid">
        <div>
          <SectionHeader
            eyebrow="Contact"
            title="Get in touch with us"
          />

          <div className="contact-info-list">
            <div className="contact-info-item">
              <Mail
                size={20}
                style={{ color: 'var(--color-deep-orange)', flexShrink: 0, marginTop: '2px' }}
              />
              <div>
                <strong>Email</strong>
                <Text tone="muted-light" style={{ fontSize: '0.925rem' }}>
                  contact@tieglobal.in
                </Text>
              </div>
            </div>
            <div className="contact-info-item">
              <Phone
                size={20}
                style={{ color: 'var(--color-deep-orange)', flexShrink: 0, marginTop: '2px' }}
              />
              <div>
                <strong>Phone</strong>
                <Text tone="muted-light" style={{ fontSize: '0.925rem' }}>
                  8939333371
                </Text>
              </div>
            </div>
          </div>

          <div className="social-links" aria-label="Social Links">
            <a
              href="https://www.linkedin.com/company/lernen-chennai/"
              target="_blank"
              rel="noopener noreferrer"
              className="social-pill"
            >
              <Globe size={14} /> LinkedIn
            </a>
            <a
              href="https://www.instagram.com/tiecorptraining/"
              target="_blank"
              rel="noopener noreferrer"
              className="social-pill"
            >
              <Globe size={14} /> Instagram
            </a>
          </div>
        </div>

        <Card variant="ivory">
          <Heading level="md" style={{ marginBottom: '0.5rem' }}>
            Send a Message
          </Heading>
          <Text tone="muted-light" style={{ fontSize: '0.9rem', marginBottom: '1.25rem' }}>
            Have a question for the TIE team? Send us a message below.
          </Text>

          <form className="contact-form" onSubmit={handleSubmit}>
            <div className="form-field">
              <label className="form-label" htmlFor="contact-name">
                Full Name
              </label>
              <input
                id="contact-name"
                type="text"
                className="form-input"
                placeholder="Enter your name"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="contact-email">
                Email Address
              </label>
              <input
                id="contact-email"
                type="email"
                className="form-input"
                placeholder="you@college.edu"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="contact-message">
                Message
              </label>
              <textarea
                id="contact-message"
                rows={4}
                className="form-textarea"
                placeholder="How can we help?"
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                required
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                style={{
                  padding: '0.75rem 1rem',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'rgba(185, 87, 37, 0.14)',
                  border: '1px solid var(--color-deep-orange)',
                  fontSize: '0.875rem',
                }}
              >
                {errorMsg}
              </div>
            )}

            {statusMsg && (
              <div
                role="status"
                style={{
                  padding: '0.75rem 1rem',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'rgba(244, 119, 50, 0.14)',
                  border: '1px solid var(--color-orange)',
                  fontSize: '0.875rem',
                }}
              >
                {statusMsg}
              </div>
            )}

            <Button type="submit" variant="primary" size="md" disabled={submitting}>
              <Send size={16} />
              {submitting ? 'Sending...' : 'Send Message'}
            </Button>
          </form>
        </Card>
      </div>
    </section>
  );
}
