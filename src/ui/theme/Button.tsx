import type { ButtonHTMLAttributes } from 'react';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'primary' | 'tab';
};

/** A parallelogram button; the label is skewed back upright. Tabs use `variant="tab"`. */
export function Button({
  variant = 'default',
  className,
  children,
  type = 'button',
  ...rest
}: Props) {
  const classes = ['btn', `btn-${variant}`, className ?? ''].filter(Boolean).join(' ');
  return (
    <button type={type} className={classes} {...rest}>
      <span className="btn-label">{children}</span>
    </button>
  );
}
