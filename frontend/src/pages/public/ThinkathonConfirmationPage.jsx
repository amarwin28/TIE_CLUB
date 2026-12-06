import { useLocation } from 'react-router-dom';
import { CheckCircle2, ArrowLeft } from 'lucide-react';
import { Button, Card, Badge, Heading, Text } from '../../components/ui';

function readStoredRegistration() {
  try {
    const raw = sessionStorage.getItem('thinkathon_last_registration');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function ThinkathonConfirmationPage() {
  const location = useLocation();
  const registration = location.state?.registration || readStoredRegistration();

  return (
    <section className="section section--ivory" style={{ minHeight: 'calc(100vh - 180px)' }}>
      <div className="container" style={{ maxWidth: '600px' }}>
        <Card variant="ivory" style={{ padding: '2.25rem', boxShadow: 'var(--shadow-lg)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
            <Badge variant="solid-orange">THE INDIAN THINKATHON</Badge>
            <CheckCircle2 size={28} style={{ color: 'var(--color-orange)' }} />
          </div>

          <Heading level="lg" style={{ marginBottom: '0.5rem' }}>
            You&apos;re Registered!
          </Heading>
          <Text tone="muted-light" style={{ marginBottom: '1.5rem' }}>
            The Power to Think. The Courage to Do.
          </Text>

          {registration ? (
            <div
              style={{
                backgroundColor: 'var(--color-dusty-white)',
                borderRadius: 'var(--radius-lg)',
                padding: '1.25rem',
                display: 'grid',
                gap: '0.7rem',
                fontSize: '0.95rem',
                marginBottom: '1.75rem',
              }}
            >
              <div>
                <strong>Participant Name:</strong> {registration.participantName}
              </div>
              <div>
                <strong>Event Name:</strong> {registration.eventName || 'THE INDIAN THINKATHON'}
              </div>
              <div>
                <strong>Registration Reference:</strong>{' '}
                <span style={{ color: 'var(--color-deep-orange)', fontWeight: 700 }}>
                  {registration.registrationReference}
                </span>
              </div>
              <div>
                <strong>Registration Status:</strong>{' '}
                <Badge variant="orange">{registration.status}</Badge>
              </div>
              <div>
                <strong>Registration Date:</strong>{' '}
                {registration.registeredAt
                  ? new Date(registration.registeredAt).toLocaleString()
                  : 'Confirmed'}
              </div>
            </div>
          ) : (
            <div
              style={{
                backgroundColor: 'var(--color-dusty-white)',
                borderRadius: 'var(--radius-lg)',
                padding: '1.25rem',
                marginBottom: '1.75rem',
              }}
            >
              <Text tone="muted-light">
                No recent registration session found. Please register to receive
                your unique confirmation reference.
              </Text>
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
            <Button to="/thinkathon" variant="primary" size="md">
              <ArrowLeft size={16} />
              Back to Thinkathon
            </Button>
          </div>
        </Card>
      </div>
    </section>
  );
}
