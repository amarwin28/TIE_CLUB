import { ArrowRight, Calendar, MapPin, Monitor, Trophy } from 'lucide-react';
import { Button, Badge, Card, SectionHeader, Heading, Text } from '../ui';

/**
 * Public Events section displaying THE INDIAN THINKATHON as the sole featured public event.
 */
export function PublicEventsSection() {
  return (
    <section className="section section--ivory" id="events">
      <div className="container">
        <SectionHeader
          eyebrow="Upcoming Events"
          title="Events, Posters & Schedules"
          description="Explore TIE CLUB's flagship national-level competition."
        />

        <Card
          variant="charcoal"
          style={{
            padding: '2.25rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.5rem',
            border: '1px solid rgba(244, 119, 50, 0.35)',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1.25rem',
            }}
          >
            <div style={{ maxWidth: '680px' }}>
              <Badge variant="solid-orange">National Event • Open to all institutions</Badge>
              <Heading
                level="lg"
                style={{ color: 'var(--color-warm-ivory)', marginTop: '0.75rem' }}
              >
                THE INDIAN THINKATHON
              </Heading>
              <Text
                style={{
                  color: 'var(--color-orange)',
                  fontWeight: 700,
                  fontSize: '1.05rem',
                  marginTop: '0.35rem',
                }}
              >
                The Power to Think. The Courage to Do.
              </Text>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
              <Button to="/thinkathon" variant="primary" size="lg">
                Explore Thinkathon
                <ArrowRight size={17} />
              </Button>
              <Button to="/thinkathon/register" variant="outline-dark" size="lg">
                Register Now
              </Button>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
              gap: '1rem',
              paddingTop: '1.25rem',
              borderTop: '1px solid var(--border-dark)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', color: 'var(--color-warm-ivory)' }}>
              <Calendar size={18} style={{ color: 'var(--color-orange)', flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--color-dusty-white)', textTransform: 'uppercase' }}>Event Date</div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>15–20 February 2027</div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', color: 'var(--color-warm-ivory)' }}>
              <Monitor size={18} style={{ color: 'var(--color-orange)', flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--color-dusty-white)', textTransform: 'uppercase' }}>Format</div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>In-person &amp; Virtual</div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', color: 'var(--color-warm-ivory)' }}>
              <MapPin size={18} style={{ color: 'var(--color-orange)', flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--color-dusty-white)', textTransform: 'uppercase' }}>Location</div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Chennai</div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', color: 'var(--color-warm-ivory)' }}>
              <Trophy size={18} style={{ color: 'var(--color-orange)', flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--color-dusty-white)', textTransform: 'uppercase' }}>Prize Pool</div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>₹175,000</div>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </section>
  );
}
