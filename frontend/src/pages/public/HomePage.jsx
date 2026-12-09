import {
  ArrowRight,
  LogIn,
  Award,
  BookOpen,
  CheckCircle2,
} from 'lucide-react';
import {
  Button,
  Card,
  Badge,
  SectionHeader,
  Heading,
  Text,
} from '../../components/ui';
import { PublicEventsSection } from '../../components/sections/PublicEventsSection';
import { ContactSection } from '../../components/sections/ContactSection';
import { ThinkathonPage } from './ThinkathonPage';
import { THINKATHON_LAUNCH_MODE } from '../../config/launchConfig';
import {
  HERO_STATS,
  ABOUT_ITEMS,
  TRAINERS,
  PROGRAMS,
  GALLERY_ITEMS,
} from '../../data/publicContent';
import './HomePage.css';

export function HomePage() {
  if (THINKATHON_LAUNCH_MODE) {
    return <ThinkathonPage />;
  }

  return (
    <>
      {/* 1. Hero Section */}
      <section className="hero" id="top">
        <div className="hero__wave" aria-hidden="true" />
        <div className="container hero__grid">
          <div className="hero__content">
            <span className="hero__kicker">Learn • Communicate • Grow</span>

            <h1 className="hero__title">
              TIE<span className="hero__highlight">.</span>
            </h1>

            <p className="hero__tagline">Empowering Skills. Building Futures.</p>

            <p className="hero__description">
              A premier platform for English communication, soft skills,
              personality development, offline training, and online assessments
              across partner colleges—starting with{' '}
              <strong>Dhaanish Chennai College of Engineering</strong>.
            </p>

            <div className="hero__actions">
              <Button href="#events" variant="primary" size="lg">
                Explore Events
                <ArrowRight size={18} />
              </Button>
              <Button to="/signin" variant="outline-dark" size="lg">
                <LogIn size={18} />
                Sign In
              </Button>
            </div>
          </div>

          <div className="hero__panel">
            <div>
              <span className="eyebrow">Centralized Platform</span>
              <Heading
                level="md"
                style={{ marginTop: '0.5rem', color: 'var(--color-warm-ivory)' }}
              >
                Multi-College Training &amp; Assessment System
              </Heading>
            </div>

            <div className="hero__stats">
              {HERO_STATS.map((stat) => (
                <div key={stat.label} className="hero__stat">
                  <div className="hero__stat-value">{stat.value}</div>
                  <div className="hero__stat-label">{stat.label}</div>
                </div>
              ))}
            </div>

            <div className="hero__campus-pill">
              <span>Portals: Admin • Trainer • Student</span>
              <Badge variant="solid-orange">Unified UI</Badge>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Upcoming Events */}
      <PublicEventsSection />

      {/* 3. About LEARNEN */}
      <section className="section section--dusty" id="about">
        <div className="container about-grid">
          <div>
            <SectionHeader
              eyebrow="About TIE"
              title="Structured Skill Development Across Colleges"
              description="TIE delivers English communication training, soft skills, personality development, offline workshops, and online assessments—organized cleanly from central administration to individual student batches."
            />
            <Button to="/signin" variant="primary" size="md">
              Access TIE Portal
              <ArrowRight size={16} />
            </Button>
          </div>

          <div className="about-pillars">
            {ABOUT_ITEMS.map((item) => (
              <Card key={item.label} variant="ivory">
                <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'flex-start' }}>
                  <CheckCircle2
                    size={22}
                    style={{ color: 'var(--color-orange)', flexShrink: 0, marginTop: '2px' }}
                  />
                  <div>
                    <Badge variant="orange" style={{ marginBottom: '0.45rem' }}>
                      {item.label}
                    </Badge>
                    <Heading level="sm" style={{ marginTop: '0.4rem' }}>
                      {item.title}
                    </Heading>
                    <Text
                      tone="muted-light"
                      style={{ marginTop: '0.35rem', fontSize: '0.925rem' }}
                    >
                      {item.description}
                    </Text>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Trainers Section */}
      <section className="section section--dark" id="trainers">
        <div className="container">
          <SectionHeader
            eyebrow="Our Trainers"
            title="Experienced Communication & Soft Skills Mentors"
            description="Trainers are assigned to specific colleges, academic years, departments, and sections to mentor students effectively."
            dark
          />

          <div className="grid-4">
            {TRAINERS.map((trainer) => (
              <Card
                key={trainer.id}
                variant="charcoal"
                interactive
                className="trainer-card"
              >
                <div className="trainer-avatar">{trainer.initials}</div>
                <div>
                  <Heading level="sm" style={{ color: 'var(--color-warm-ivory)' }}>
                    {trainer.name}
                  </Heading>
                  <Text
                    style={{
                      color: 'var(--color-orange)',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      marginTop: '0.25rem',
                    }}
                  >
                    {trainer.designation}
                  </Text>
                </div>
                <Text tone="muted-dark" style={{ fontSize: '0.875rem' }}>
                  {trainer.expertise}
                </Text>
                <div style={{ marginTop: 'auto', paddingTop: '0.5rem' }}>
                  <Badge variant="orange">{trainer.experience}</Badge>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Programs */}
      <section className="section section--ivory" id="programs">
        <div className="container">
          <SectionHeader
            eyebrow="Programs"
            title="Training Programs & Skill Tracks"
            description="Comprehensive modules spanning communication, interpersonal effectiveness, personality growth, and career readiness."
          />

          <div className="grid-3">
            {PROGRAMS.map((program) => (
              <Card key={program.id} variant="dusty" interactive>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '0.75rem',
                  }}
                >
                  <Badge variant="charcoal">{program.tag}</Badge>
                  <BookOpen size={18} style={{ color: 'var(--color-deep-orange)' }} />
                </div>
                <Heading level="sm">{program.title}</Heading>
                <Text
                  tone="muted-light"
                  style={{ marginTop: '0.5rem', fontSize: '0.925rem' }}
                >
                  {program.description}
                </Text>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Gallery */}
      <section className="section section--charcoal" id="gallery">
        <div className="container">
          <SectionHeader
            eyebrow="Gallery"
            title="College Activities, Workshops & Milestones"
            description="Highlights from campus training sessions, speaking challenges, and student recognition events."
            dark
          />

          <div className="grid-4">
            {GALLERY_ITEMS.map((item) => (
              <Card
                key={item.id}
                variant="graphite"
                interactive
                className="gallery-card"
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <Badge variant="orange">{item.tag}</Badge>
                  <Award size={18} style={{ color: 'var(--color-orange)' }} />
                </div>
                <div style={{ marginTop: '2.5rem' }}>
                  <Heading level="sm" style={{ color: 'var(--color-warm-ivory)' }}>
                    {item.title}
                  </Heading>
                  <Text
                    tone="muted-dark"
                    style={{ fontSize: '0.825rem', marginTop: '0.35rem' }}
                  >
                    {item.caption}
                  </Text>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Contact Section */}
      <ContactSection />
    </>
  );
}
