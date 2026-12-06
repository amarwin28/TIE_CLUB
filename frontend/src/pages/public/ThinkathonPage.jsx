import {
  ArrowRight,
  Calendar,
  MapPin,
  Monitor,
  Trophy,
  Mic,
  Scale,
  Compass,
  Lightbulb,
  Presentation,
  Network,
  Briefcase,
  Sparkles,
  Rocket,
  ChevronRight,
} from 'lucide-react';
import { Button, Card, Heading, Text } from '../../components/ui';
import {
  THINKATHON_EVENT,
  THINKATHON_ABOUT,
  THINKATHON_CATEGORIES,
  THINKATHON_OPPORTUNITIES,
  THINKATHON_QUESTIONS,
} from '../../data/thinkathonContent';
import './ThinkathonPage.css';

const STRIP_ICONS = {
  date: Calendar,
  format: Monitor,
  venue: MapPin,
  prize: Trophy,
};

const CATEGORY_ICONS = {
  mic: Mic,
  scale: Scale,
  compass: Compass,
  lightbulb: Lightbulb,
  presentation: Presentation,
};

const OPP_ICONS = {
  network: Network,
  briefcase: Briefcase,
  sparkles: Sparkles,
  rocket: Rocket,
};

function ThinkathonHeroArt() {
  return (
    <div className="thk-hero__art">
      <svg
        viewBox="0 0 380 280"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Thinkathon student ideation illustration"
      >
        {/* Background subtle geometric arcs */}
        <circle cx="290" cy="210" r="110" fill="#353535" />
        <path
          d="M210 280 C250 200, 320 150, 380 120 L380 280 Z"
          fill="#F47732"
          opacity="0.9"
        />

        {/* Lightbulb doodle */}
        <g transform="translate(36, 48)">
          <circle cx="34" cy="34" r="24" stroke="#F0EEE8" strokeWidth="3" />
          <path d="M25 56 H43 M27 63 H41" stroke="#F47732" strokeWidth="3" strokeLinecap="round" />
          <path d="M34 4 V10 M10 14 L15 19 M58 14 L53 19 M4 34 H10 M58 34 H64" stroke="#F47732" strokeWidth="2.5" strokeLinecap="round" />
        </g>

        {/* Speech bubble doodle */}
        <g transform="translate(124, 24)">
          <rect x="0" y="0" width="76" height="44" rx="16" stroke="#F0EEE8" strokeWidth="3" fill="#242424" />
          <circle cx="24" cy="22" r="3.5" fill="#F47732" />
          <circle cx="38" cy="22" r="3.5" fill="#F47732" />
          <circle cx="52" cy="22" r="3.5" fill="#F47732" />
        </g>

        {/* Student stylized silhouette */}
        <circle cx="228" cy="112" r="36" fill="#F0EEE8" />
        <path
          d="M192 108 C192 84, 212 72, 234 74 C254 76, 266 90, 264 110 C254 96, 212 94, 192 108 Z"
          fill="#242424"
        />
        <path
          d="M158 265 C160 205, 190 168, 228 168 C266 168, 296 205, 298 265 Z"
          fill="#353535"
          stroke="#F0EEE8"
          strokeWidth="3"
        />
        {/* TIE CLUB chest mark */}
        <text
          x="228"
          y="224"
          textAnchor="middle"
          fill="#F47732"
          fontSize="13"
          fontWeight="800"
          fontFamily="sans-serif"
        >
          TIE CLUB
        </text>

        {/* Open book doodle */}
        <g transform="translate(62, 168)">
          <path
            d="M4 12 C18 6, 30 8, 36 14 C42 8, 54 6, 68 12 V48 C54 42, 42 44, 36 50 C30 44, 18 42, 4 48 Z"
            stroke="#F0EEE8"
            strokeWidth="2.8"
            fill="#242424"
          />
          <line x1="36" y1="14" x2="36" y2="50" stroke="#F47732" strokeWidth="2.5" />
        </g>
      </svg>
    </div>
  );
}

export function ThinkathonPage() {
  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <>
      {/* 1. Hero Section */}
      <section className="thk-hero">
        <div className="thk-hero__backdrop" aria-hidden="true" />
        <div className="container thk-hero__grid">
          <div className="thk-hero__content">
            <span className="thk-pill">{THINKATHON_EVENT.presenter}</span>
            <h1 className="thk-hero__title">
              THE INDIAN{' '}
              <span className="thk-hero__title-accent">THINKATHON</span>
            </h1>
            <p className="thk-hero__tagline">{THINKATHON_EVENT.tagline}</p>
            <p className="thk-hero__desc">{THINKATHON_EVENT.intro}</p>

            <div className="thk-hero__actions">
              <Button to="/thinkathon/register" variant="primary" size="lg">
                Register Now
                <ArrowRight size={18} />
              </Button>
              <Button
                variant="outline-light"
                size="lg"
                onClick={() => scrollToSection('about-thinkathon')}
              >
                Explore More
              </Button>
            </div>
          </div>

          <div className="thk-hero__visual">
            <ThinkathonHeroArt />
          </div>
        </div>
      </section>

      {/* 2. Event Information Strip */}
      <section className="thk-strip-wrap" aria-label="Official Event Details">
        <div className="container">
          <div className="thk-strip">
            {THINKATHON_EVENT.details.map((item) => {
              const Icon = STRIP_ICONS[item.key];
              return (
                <div key={item.key} className="thk-strip__item">
                  <div className="thk-strip__icon">
                    <Icon size={20} />
                  </div>
                  <div>
                    <div className="thk-strip__label">{item.label}</div>
                    <div className="thk-strip__value">{item.value}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Question-Based Navigation Section */}
      <section className="section section--dusty" aria-label="Quick Guide Questions">
        <div className="container">
          <div style={{ marginBottom: '1.75rem' }}>
            <span className="eyebrow">Quick Navigation</span>
            <Heading level="lg" className="thk-accent-title" style={{ marginTop: '0.5rem' }}>
              Explore The Indian Thinkathon
            </Heading>
          </div>

          <div className="thk-questions-grid">
            {THINKATHON_QUESTIONS.map((q) => (
              <button
                key={q.number}
                type="button"
                className="thk-question-btn"
                onClick={() => scrollToSection(q.targetId)}
              >
                <div>
                  <div className="thk-question-num">QUESTION {q.number}</div>
                  <Heading level="sm">{q.question}</Heading>
                  <Text tone="muted-light" style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>
                    {q.hint}
                  </Text>
                </div>
                <ChevronRight size={20} style={{ color: 'var(--color-orange)', flexShrink: 0 }} />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 4. About The Indian Thinkathon */}
      <section className="section section--ivory" id="about-thinkathon">
        <div className="container thk-about-grid">
          <div>
            <span className="eyebrow">National-Level Competition</span>
            <Heading level="lg" className="thk-accent-title" style={{ marginTop: '0.5rem' }}>
              {THINKATHON_ABOUT.heading}
            </Heading>
            <Heading level="md" style={{ marginTop: '0.85rem', color: 'var(--color-deep-orange)' }}>
              {THINKATHON_ABOUT.subheading}
            </Heading>

            <div className="thk-about-paragraphs">
              {THINKATHON_ABOUT.paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
          </div>

          <Card variant="charcoal" style={{ padding: '2rem' }}>
            <span className="eyebrow">Beyond The Classroom</span>
            <Heading level="md" style={{ color: 'var(--color-warm-ivory)', marginTop: '0.6rem' }}>
              Put Your Ideas Into Action
            </Heading>
            <Text tone="muted-dark" style={{ marginTop: '0.85rem', fontSize: '0.95rem' }}>
              {THINKATHON_ABOUT.closingLine}
            </Text>
            <div style={{ marginTop: '1.5rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-dark)' }}>
              <Button to="/thinkathon/register" variant="primary" size="md">
                Register for Thinkathon
                <ArrowRight size={16} />
              </Button>
            </div>
          </Card>
        </div>
      </section>

      {/* 5. Five Official Competition Categories */}
      <section className="section section--dusty" id="categories">
        <div className="container">
          <div style={{ maxWidth: '720px', marginBottom: '2.25rem' }}>
            <span className="eyebrow">Five Competition Categories</span>
            <Heading level="lg" className="thk-accent-title" style={{ marginTop: '0.5rem' }}>
              Choose Your Arena
            </Heading>
            <Text tone="muted-light" style={{ marginTop: '0.65rem' }}>
              {THINKATHON_ABOUT.closingLine}
            </Text>
          </div>

          <div className="thk-categories-grid">
            {THINKATHON_CATEGORIES.map((cat) => {
              const Icon = CATEGORY_ICONS[cat.iconKey];
              return (
                <div key={cat.id} className="thk-cat-card">
                  <div className="thk-cat-card__icon">
                    <Icon size={22} />
                  </div>
                  <Heading level="sm">{cat.name}</Heading>
                  <Text tone="muted-light" style={{ fontSize: '0.925rem' }}>
                    {cat.description}
                  </Text>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Opportunities Section */}
      <section className="section section--dark" id="opportunities">
        <div className="container">
          <div style={{ maxWidth: '740px', marginBottom: '2.25rem' }}>
            <span className="eyebrow">After The Competition</span>
            <Heading level="lg" style={{ color: 'var(--color-warm-ivory)', marginTop: '0.5rem' }}>
              {THINKATHON_OPPORTUNITIES.heading}
            </Heading>
            <Text tone="muted-dark" style={{ marginTop: '0.75rem' }}>
              {THINKATHON_OPPORTUNITIES.body}
            </Text>
            <Text style={{ color: 'var(--color-orange)', fontWeight: 600, marginTop: '0.75rem' }}>
              {THINKATHON_OPPORTUNITIES.closing}
            </Text>
          </div>

          <div className="grid-4">
            {THINKATHON_OPPORTUNITIES.highlights.map((item) => {
              const Icon = OPP_ICONS[item.iconKey];
              return (
                <Card key={item.title} variant="charcoal" interactive>
                  <div className="thk-strip__icon" style={{ marginBottom: '0.85rem' }}>
                    <Icon size={20} />
                  </div>
                  <Heading level="sm" style={{ color: 'var(--color-warm-ivory)' }}>
                    {item.title}
                  </Heading>
                  <Text tone="muted-dark" style={{ fontSize: '0.875rem', marginTop: '0.4rem' }}>
                    {item.description}
                  </Text>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. Registration Call To Action */}
      <section className="section section--ivory" id="register-cta">
        <div className="container">
          <Card
            variant="dusty"
            style={{
              padding: '2.5rem',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1.5rem',
            }}
          >
            <div style={{ maxWidth: '620px' }}>
              <span className="thk-pill">Open Registration Across India</span>
              <Heading level="lg" style={{ marginTop: '0.75rem' }}>
                Ready to Take the Stage?
              </Heading>
              <Text tone="muted-light" style={{ marginTop: '0.45rem' }}>
                Registration is open to students, faculty, and participants from
                any institution. No TIE CLUB login is required.
              </Text>
            </div>
            <Button to="/thinkathon/register" variant="primary" size="lg">
              Register Now
              <ArrowRight size={18} />
            </Button>
          </Card>
        </div>
      </section>
    </>
  );
}
