import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn, ShieldCheck, KeyRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/api';
import { Button, Card, Badge, Heading, Text } from '../../components/ui';

export function SignInPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const [roleTab, setRoleTab] = useState('STUDENT');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Student batch selectors from PostgreSQL
  const [options, setOptions] = useState({
    colleges: [],
    academicYears: [],
    departments: [],
    sections: [],
  });
  const [collegeId, setCollegeId] = useState('');
  const [academicYearId, setAcademicYearId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [sectionId, setSectionId] = useState('');

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Password reset state
  const [resetMode, setResetMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetMessage, setResetMessage] = useState('');

  useEffect(() => {
    if (user) {
      const target =
        user.role === 'ADMIN'
          ? '/admin'
          : user.role === 'TRAINER'
            ? '/trainer'
            : '/student';
      navigate(target, { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    let active = true;
    async function loadOptions() {
      try {
        const res = await apiRequest('/public/academic-options');
        if (!active) return;
        const data = res.data;
        setOptions(data);
        if (data.colleges.length > 0 && !collegeId) {
          setCollegeId(String(data.colleges[0].id));
        }
        if (data.academicYears.length > 0 && !academicYearId) {
          setAcademicYearId(String(data.academicYears[0].id));
        }
        if (data.sections.length > 0 && !sectionId) {
          setSectionId(String(data.sections[0].id));
        }
      } catch {
        // Backend may not be running yet; handled gracefully on submit
      }
    }
    loadOptions();
    return () => {
      active = false;
    };
  }, []);

  // Reload departments when selected college changes
  useEffect(() => {
    if (!collegeId) return;
    let active = true;
    apiRequest(`/public/academic-options?collegeId=${collegeId}`)
      .then((res) => {
        if (!active) return;
        const depts = res.data.departments || [];
        setOptions((prev) => ({ ...prev, departments: depts }));
        if (depts.length > 0) {
          setDepartmentId(String(depts[0].id));
        } else {
          setDepartmentId('');
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [collegeId]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedUser = await login({
        email,
        password,
        ...(roleTab === 'STUDENT'
          ? { collegeId, academicYearId, departmentId, sectionId }
          : {}),
      });
      const target =
        loggedUser.role === 'ADMIN'
          ? '/admin'
          : loggedUser.role === 'TRAINER'
            ? '/trainer'
            : '/student';
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetRequest = async (e) => {
    e.preventDefault();
    setError('');
    setResetMessage('');
    try {
      const res = await apiRequest('/auth/password-reset/request', {
        method: 'POST',
        body: { email: resetEmail },
      });
      setResetMessage(
        res.devResetToken
          ? `${res.message} (Dev token: ${res.devResetToken})`
          : res.message
      );
    } catch (err) {
      setError(err.message);
    }
  };

  const handleResetConfirm = async (e) => {
    e.preventDefault();
    setError('');
    setResetMessage('');
    try {
      const res = await apiRequest('/auth/password-reset/confirm', {
        method: 'POST',
        body: { token: resetToken, newPassword },
      });
      setResetMessage(res.message);
      setResetMode(false);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className="section section--dark" style={{ minHeight: 'calc(100vh - 180px)' }}>
      <div className="container" style={{ maxWidth: '540px' }}>
        <Card variant="ivory" style={{ padding: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <Badge variant="orange">TIE CLUB Portal</Badge>
            <ShieldCheck size={20} style={{ color: 'var(--color-orange)' }} />
          </div>

          <Heading level="lg" style={{ marginBottom: '0.35rem' }}>
            {resetMode ? 'Reset Password' : 'Sign In to Your Portal'}
          </Heading>
          <Text tone="muted-light" style={{ fontSize: '0.9rem', marginBottom: '1.25rem' }}>
            {resetMode
              ? 'Request a reset token or confirm your new password.'
              : 'Select your role and enter your registered credentials.'}
          </Text>

          {!resetMode && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '0.5rem',
                marginBottom: '1.25rem',
                padding: '0.3rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-dusty-white)',
              }}
            >
              {['STUDENT', 'TRAINER', 'ADMIN'].map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => {
                    setRoleTab(role);
                    setError('');
                  }}
                  style={{
                    padding: '0.55rem',
                    border: 'none',
                    borderRadius: 'var(--radius-sm)',
                    cursor: 'pointer',
                    fontFamily: 'var(--font-display)',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    backgroundColor:
                      roleTab === role ? 'var(--color-orange)' : 'transparent',
                    color: 'var(--color-dark-graphite)',
                  }}
                >
                  {role}
                </button>
              ))}
            </div>
          )}

          {error && (
            <div
              role="alert"
              style={{
                padding: '0.75rem 1rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'rgba(185, 87, 37, 0.14)',
                border: '1px solid var(--color-deep-orange)',
                color: 'var(--color-dark-graphite)',
                fontSize: '0.875rem',
                marginBottom: '1rem',
              }}
            >
              {error}
            </div>
          )}

          {resetMessage && (
            <div
              role="status"
              style={{
                padding: '0.75rem 1rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'rgba(244, 119, 50, 0.14)',
                border: '1px solid var(--color-orange)',
                fontSize: '0.85rem',
                marginBottom: '1rem',
                wordBreak: 'break-word',
              }}
            >
              {resetMessage}
            </div>
          )}

          {!resetMode ? (
            <form className="contact-form" onSubmit={handleLogin}>
              <div className="form-field">
                <label className="form-label" htmlFor="signin-email">
                  Email Address
                </label>
                <input
                  id="signin-email"
                  type="email"
                  className="form-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@tieclub.edu"
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="signin-password">
                  Password
                </label>
                <input
                  id="signin-password"
                  type="password"
                  className="form-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                />
              </div>

              {roleTab === 'STUDENT' && (
                <>
                  <div className="form-field">
                    <label className="form-label" htmlFor="signin-college">
                      College
                    </label>
                    <select
                      id="signin-college"
                      className="form-input"
                      value={collegeId}
                      onChange={(e) => setCollegeId(e.target.value)}
                      required
                    >
                      {options.colleges.length === 0 && (
                        <option value="">Dhaanish Chennai College of Engineering</option>
                      )}
                      {options.colleges.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.65rem' }}>
                    <div className="form-field">
                      <label className="form-label" htmlFor="signin-year">
                        Year
                      </label>
                      <select
                        id="signin-year"
                        className="form-input"
                        value={academicYearId}
                        onChange={(e) => setAcademicYearId(e.target.value)}
                        required
                      >
                        {options.academicYears.map((y) => (
                          <option key={y.id} value={y.id}>
                            {y.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-field">
                      <label className="form-label" htmlFor="signin-dept">
                        Department
                      </label>
                      <select
                        id="signin-dept"
                        className="form-input"
                        value={departmentId}
                        onChange={(e) => setDepartmentId(e.target.value)}
                        required
                      >
                        {options.departments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.code}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-field">
                      <label className="form-label" htmlFor="signin-sec">
                        Section
                      </label>
                      <select
                        id="signin-sec"
                        className="form-input"
                        value={sectionId}
                        onChange={(e) => setSectionId(e.target.value)}
                        required
                      >
                        {options.sections.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </>
              )}

              <Button type="submit" variant="primary" size="lg" disabled={submitting}>
                <LogIn size={17} />
                {submitting ? 'Signing In...' : `Sign In as ${roleTab}`}
              </Button>

              <button
                type="button"
                onClick={() => {
                  setResetMode(true);
                  setError('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--color-deep-orange)',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  justifyContent: 'center',
                }}
              >
                <KeyRound size={14} /> Forgot or Reset Password?
              </button>
            </form>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <form className="contact-form" onSubmit={handleResetRequest}>
                <div className="form-field">
                  <label className="form-label" htmlFor="reset-email">
                    Registered Email
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    className="form-input"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" variant="secondary" size="md">
                  Request Reset Token
                </Button>
              </form>

              <form className="contact-form" onSubmit={handleResetConfirm}>
                <div className="form-field">
                  <label className="form-label" htmlFor="reset-token">
                    Reset Token
                  </label>
                  <input
                    id="reset-token"
                    type="text"
                    className="form-input"
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    required
                  />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="reset-new-pw">
                    New Password (min 8 chars)
                  </label>
                  <input
                    id="reset-new-pw"
                    type="password"
                    className="form-input"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    minLength={8}
                    required
                  />
                </div>
                <Button type="submit" variant="primary" size="md">
                  Confirm New Password
                </Button>
              </form>

              <Button variant="outline-light" size="sm" onClick={() => setResetMode(false)}>
                Back to Sign In
              </Button>
            </div>
          )}
        </Card>
      </div>
    </section>
  );
}
