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
} from 'lucide-react';
import { Button, Card, Heading, Text } from '../../components/ui';
import { ThinkathonFaqSection } from '../../components/sections/ThinkathonFaqSection';
import { ContactSection } from '../../components/sections/ContactSection';
import {
  THINKATHON_EVENT,
  THINKATHON_ABOUT,
  THINKATHON_CATEGORIES,
  THINKATHON_OPPORTUNITIES,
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

export function ThinkathonPage() {
  return (
    <>
      {/* 1. Hero Section */}
      <section className="thk-hero" id="top">
        <div className="thk-hero__split">
          <div className="thk-hero__left">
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
              </div>
            </div>
          </div>

          <div className="thk-hero__right">
            <picture className="thk-hero__picture">
              <source
                media="(max-width: 768px)"
                srcSet="/images/thinkathon-hero-mobile.jpg"
              />
              <img
                src="/images/thinkathon-hero-desktop.jpg"
                alt="Students collaborating and looking forward for THE INDIAN THINKATHON presented by TIE"
                className="thk-hero__img"
                loading="eager"
                decoding="async"
              />
            </picture>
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

      {/* 3. About The Indian Thinkathon */}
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
                Register Now
                <ArrowRight size={16} />
              </Button>
            </div>
          </Card>
        </div>
      </section>

      {/* 4. Five Official Competition Categories */}
      <section className="section section--dusty" id="categories">
        <div className="container">
          <div style={{ maxWidth: '720px', marginBottom: '2.25rem' }}>
            <span className="eyebrow">Five Competition Categories</span>
            <Heading level="lg" className="thk-accent-title" style={{ marginTop: '0.5rem' }}>
              FIND YOUR STAGE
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

      {/* 5. Opportunities Section */}
      <section className="section section--dark" id="opportunities">
        <div className="container">
          <div style={{ maxWidth: '740px', marginBottom: '2.25rem' }}>
            <Heading level="lg" style={{ color: 'var(--color-warm-ivory)' }}>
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

      {/* 6. Questions & Answers Accordion (Immediately before Contact & Footer) */}
      <ThinkathonFaqSection />

      {/* 7. Contact Section */}
      <ContactSection />
    </>
  );
}
