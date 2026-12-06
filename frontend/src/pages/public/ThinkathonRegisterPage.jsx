import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Send, Trophy } from 'lucide-react';
import { Button, Heading, Text } from '../../components/ui';
import { apiRequest } from '../../services/api';
import './ThinkathonPage.css';

const PARTICIPANT_TYPES = ['Student', 'Faculty', 'Other'];

export function ThinkathonRegisterPage() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    institution: '',
    city: '',
    email: '',
    phone: '',
    participantType: 'Student',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validateClient = () => {
    if (form.fullName.trim().length < 2) return 'Please enter your full name.';
    if (form.institution.trim().length < 2) return 'Please enter your institution or college.';
    if (form.city.trim().length < 2) return 'Please enter your city.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      return 'Please enter a valid email address.';
    }
    const digits = form.phone.replace(/[\s\-().+]/g, '');
    if (!/^\d{10,15}$/.test(digits)) {
      return 'Please enter a valid 10 to 15 digit phone number.';
    }
    if (!PARTICIPANT_TYPES.includes(form.participantType)) {
      return 'Please select a valid participant type.';
    }
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const validationErr = validateClient();
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest('/thinkathon/register', {
        method: 'POST',
        body: {
          fullName: form.fullName.trim(),
          institution: form.institution.trim(),
          city: form.city.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          participantType: form.participantType,
        },
      });
      sessionStorage.setItem('thinkathon_last_registration', JSON.stringify(res.data));
      navigate('/thinkathon/confirmation', { state: { registration: res.data } });
    } catch (err) {
      setError(err.message || 'Unable to complete registration. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="thk-reg-section">
      <div className="thk-reg-wave" aria-hidden="true" />
      <div className="container thk-reg-grid">
        <div className="thk-reg-intro">
          <span className="thk-pill">THE INDIAN THINKATHON</span>
          <h1 className="thk-hero__title" style={{ fontSize: 'clamp(2rem, 4vw, 3rem)' }}>
            THINKATHON{' '}
            <span className="thk-hero__title-accent">REGISTRATION</span>
          </h1>
          <Text tone="muted-light" style={{ fontSize: '1.05rem', maxWidth: '420px' }}>
            Your ideas deserve a stage. Complete your registration to
            participate in The Indian Thinkathon.
          </Text>
          <Text tone="muted-light" style={{ fontSize: '0.875rem', maxWidth: '420px' }}>
            Open to students, faculty, and participants from any institution across India.
          </Text>
          <div className="thk-reg-trophy" aria-hidden="true">
            <Trophy size={44} />
          </div>
        </div>

        <div className="thk-reg-card">
          <Heading level="md" className="thk-accent-title">
            Register Now
          </Heading>
          <Text tone="muted-light" style={{ fontSize: '0.875rem', marginTop: '0.35rem' }}>
            All six fields below are required.
          </Text>

          {error && (
            <div className="thk-reg-error" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="thk-reg-form-grid">
              <div className="form-field">
                <label className="form-label" htmlFor="thk-full-name">
                  Full Name
                </label>
                <input
                  id="thk-full-name"
                  type="text"
                  className="form-input"
                  placeholder="Enter your name"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="thk-institution">
                  Institution / College
                </label>
                <input
                  id="thk-institution"
                  type="text"
                  className="form-input"
                  placeholder="Enter your institution"
                  value={form.institution}
                  onChange={(e) => setForm({ ...form, institution: e.target.value })}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="thk-city">
                  City
                </label>
                <input
                  id="thk-city"
                  type="text"
                  className="form-input"
                  placeholder="Enter your city"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="thk-email">
                  Email Address
                </label>
                <input
                  id="thk-email"
                  type="email"
                  className="form-input"
                  placeholder="Enter your email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="thk-phone">
                  Phone Number
                </label>
                <input
                  id="thk-phone"
                  type="tel"
                  className="form-input"
                  placeholder="Enter your phone number"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="thk-type">
                  Participant Type
                </label>
                <select
                  id="thk-type"
                  className="form-input"
                  value={form.participantType}
                  onChange={(e) => setForm({ ...form, participantType: e.target.value })}
                  required
                >
                  {PARTICIPANT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ marginTop: '1.5rem' }}>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                style={{ width: '100%' }}
                disabled={submitting}
              >
                <Send size={17} />
                {submitting ? 'Submitting Registration...' : 'Confirm Registration'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
