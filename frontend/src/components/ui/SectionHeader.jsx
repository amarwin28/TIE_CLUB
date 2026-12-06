/**
 * Consistent section heading block with eyebrow, title, and optional description.
 */
export function SectionHeader({
  eyebrow,
  title,
  description,
  align = 'left',
  dark = false,
}) {
  return (
    <div
      className={`section-header ${
        align === 'center' ? 'section-header--center' : ''
      }`}
    >
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <h2 className="heading-lg">{title}</h2>
      {description && (
        <p className={`text-lead ${dark ? 'text-muted-dark' : 'text-muted-light'}`}>
          {description}
        </p>
      )}
    </div>
  );
}
