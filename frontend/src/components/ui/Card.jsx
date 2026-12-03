/**
 * Reusable rounded Card primitive aligned with the TIE CLUB design system.
 */
export function Card({
  children,
  variant = 'ivory',
  interactive = false,
  className = '',
  as: Component = 'div',
  ...props
}) {
  const classes = [
    'card',
    `card--${variant}`,
    interactive ? 'card--interactive' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Component className={classes} {...props}>
      {children}
    </Component>
  );
}
