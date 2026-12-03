import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Button, Card, Badge, Heading, Text } from '../../components/ui';

/**
 * Honest Phase 1 Sign-In route: does not simulate or fake authentication.
 * Explains that role-based authentication (Admin, Trainer, Student) will be
 * connected to the Node.js + Express + PostgreSQL backend in Phase 2.
 */
export function SignInNoticePage() {
  return (
    <section className="section section--ivory">
      <div className="container" style={{ maxWidth: '540px' }}>
        <Card variant="ivory" style={{ padding: '2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
            <Badge variant="orange">Phase 1 Frontend Foundation</Badge>
            <ShieldCheck size={22} style={{ color: 'var(--color-orange)' }} />
          </div>

          <Heading level="lg" style={{ marginBottom: '0.75rem' }}>
            TIE CLUB Portal Sign In
          </Heading>

          <Text tone="muted-light" style={{ marginBottom: '1.25rem' }}>
            Role-based authentication for <strong>Admin</strong>,{' '}
            <strong>Trainer</strong>, and <strong>Student</strong> panels is
            scheduled for the backend &amp; authentication phase using Node.js,
            Express, and PostgreSQL with password hashing and server-side
            permission checks.
          </Text>

          <div
            style={{
              padding: '1rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-dusty-white)',
              fontSize: '0.875rem',
              marginBottom: '1.5rem',
            }}
          >
            Authentication is intentionally not mocked in Phase 1. Once the
            backend API is ready, this route will connect directly to the
            authenticated session endpoint.
          </div>

          <Button to="/" variant="primary" size="md">
            <ArrowLeft size={16} />
            Back to Public Homepage
          </Button>
        </Card>
      </div>
    </section>
  );
}
