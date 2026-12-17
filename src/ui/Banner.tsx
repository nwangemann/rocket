import { Button } from './theme/Button.tsx';
import { Panel } from './theme/Panel.tsx';
import type { Banner as BannerContent } from './statusLogic.ts';

/** A sync message across the top of the page, with a button that hides it. */
export function Banner({ banner, onDismiss }: { banner: BannerContent; onDismiss: () => void }) {
  return (
    <Panel
      as="div"
      className={`banner banner-${banner.kind}`}
      role={banner.kind === 'error' ? 'alert' : 'status'}
    >
      <p>{banner.message}</p>
      <Button className="banner-dismiss" onClick={onDismiss} aria-label="Dismiss this message">
        Dismiss
      </Button>
    </Panel>
  );
}
