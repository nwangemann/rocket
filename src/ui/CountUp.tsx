import { useCountUp } from './useCountUp.ts';

/** A number that counts up to its value; screen readers get the final text at once. */
export function CountUp({ text }: { text: string }) {
  const shown = useCountUp(text);
  if (shown === text) return <>{text}</>;
  return (
    <>
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{text}</span>
    </>
  );
}
