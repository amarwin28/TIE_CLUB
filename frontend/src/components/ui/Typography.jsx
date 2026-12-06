/**
 * Reusable typography primitives for consistent scale and contrast across panels.
 */
export function Heading({
  level = 'md',
  as,
  children,
  className = '',
  ...props
}) {
  const tagMap = {
    xl: 'h1',
    lg: 'h2',
    md: 'h3',
    sm: 'h4',
  };
  const Tag = as || tagMap[level] || 'h3';

  return (
    <Tag className={`heading-${level} ${className}`.trim()} {...props}>
      {children}
    </Tag>
  );
}

export function Text({
  children,
  variant = 'body',
  tone = 'default',
  className = '',
  as: Component = 'p',
  ...props
}) {
  const variantClass = variant === 'lead' ? 'text-lead' : '';
  const toneClass =
    tone === 'muted-light'
      ? 'text-muted-light'
      : tone === 'muted-dark'
        ? 'text-muted-dark'
        : '';

  return (
    <Component
      className={`${variantClass} ${toneClass} ${className}`.trim()}
      {...props}
    >
      {children}
    </Component>
  );
}
