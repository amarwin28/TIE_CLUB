import { Link } from 'react-router-dom';

/**
 * Reusable Button component supporting primary, secondary, outline, and ghost variants.
 * Renders as a React Router <Link> when `to` is provided, an <a> when `href` is provided,
 * or a standard <button> otherwise.
 */
export function Button({
  children,
  variant = 'primary',
  size = 'md',
  to,
  href,
  className = '',
  type = 'button',
  ...props
}) {
  const classes = `btn btn--${variant} btn--${size} ${className}`.trim();

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  if (href) {
    return (
      <a href={href} className={classes} {...props}>
        {children}
      </a>
    );
  }

  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  );
}
