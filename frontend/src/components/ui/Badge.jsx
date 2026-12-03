/**
 * Reusable pill badge for categories, dates, and status indicators.
 */
export function Badge({ children, variant = 'orange', className = '' }) {
  return (
    <span className={`badge badge--${variant} ${className}`.trim()}>
      {children}
    </span>
  );
}
