import type { HTMLAttributes } from 'react';

type Props = HTMLAttributes<HTMLElement> & {
  /** `section` by default; a plain `div` for panels that are not landmarks. */
  as?: 'section' | 'div' | 'aside';
  /** Border and glow turn blue on hover and focus (for panels that can be clicked). */
  interactive?: boolean;
};

/**
 * A panel with its top-left and bottom-right corners cut at an angle. The frame draws the
 * border and the cut; the outer element carries the glow, which a clip-path would cut off.
 */
export function Panel({ as: Tag = 'section', interactive, className, children, ...rest }: Props) {
  const classes = ['panel', interactive ? 'panel-interactive' : '', className ?? '']
    .filter(Boolean)
    .join(' ');
  return (
    <Tag className={classes} {...rest}>
      <div className="panel-frame">{children}</div>
    </Tag>
  );
}
