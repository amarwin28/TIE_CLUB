import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Heading, Text } from '../ui';
import { THINKATHON_FAQ } from '../../data/thinkathonContent';

export function ThinkathonFaqSection() {
  const [openIndex, setOpenIndex] = useState(0);

  const toggleItem = (idx) => {
    setOpenIndex((prev) => (prev === idx ? -1 : idx));
  };

  return (
    <section className="section section--ivory" id="faq" aria-labelledby="faq-heading">
      <div className="container" style={{ maxWidth: '880px' }}>
        <div style={{ marginBottom: '2rem' }}>
          <span className="eyebrow">Questions &amp; Answers</span>
          <Heading id="faq-heading" level="lg" className="thk-accent-title" style={{ marginTop: '0.5rem' }}>
            Frequently Asked Questions
          </Heading>
          <Text tone="muted-light" style={{ marginTop: '0.5rem' }}>
            Find answers about THE INDIAN THINKATHON mode, categories, dates,
            and registration.
          </Text>
        </div>

        <div className="thk-faq-list">
          {THINKATHON_FAQ.map((item, idx) => {
            const isOpen = openIndex === idx;
            const panelId = `thk-faq-panel-${idx}`;
            const btnId = `thk-faq-btn-${idx}`;

            return (
              <div
                key={item.question}
                className={`thk-faq-item ${isOpen ? 'thk-faq-item--open' : ''}`}
              >
                <button
                  id={btnId}
                  type="button"
                  className="thk-faq-trigger"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggleItem(idx)}
                >
                  <span>{item.question}</span>
                  <ChevronDown
                    size={20}
                    className={`thk-faq-chevron ${isOpen ? 'thk-faq-chevron--open' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={btnId}
                  className={`thk-faq-collapse ${isOpen ? 'thk-faq-collapse--open' : ''}`}
                >
                  <div className="thk-faq-answer-wrap">
                    <div className="thk-faq-answer">{item.answer}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
