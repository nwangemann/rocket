import { Panel } from './theme/Panel.tsx';
import type { Banner as BannerContent } from './statusLogic.ts';

export function Banner({ banner }: { banner: BannerContent }) {
  return (
    <Panel
      as="div"
      className={`banner banner-${banner.kind}`}
      role={banner.kind === 'error' ? 'alert' : 'status'}
    >
      <p>{banner.message}</p>
    </Panel>
  );
}
