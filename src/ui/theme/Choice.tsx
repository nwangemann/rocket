import type { ReactNode } from 'react';

type Props = {
  type: 'radio' | 'checkbox';
  checked: boolean;
  onChange: (checked: boolean) => void;
  name?: string;
  children: ReactNode;
};

/** A skewed chip that is really a radio button or checkbox (the input is invisible but fills it). */
export function Choice({ type, checked, onChange, name, children }: Props) {
  return (
    <label className={checked ? 'choice choice-on' : 'choice'}>
      <input
        type={type}
        name={name}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="btn-label">{children}</span>
    </label>
  );
}
