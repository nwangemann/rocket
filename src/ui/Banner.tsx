import type { Banner as BannerContent } from './statusLogic.ts';

export function Banner({ banner }: { banner: BannerContent }) {
  return (
    <p
      className={`banner banner-${banner.kind}`}
      role={banner.kind === 'error' ? 'alert' : 'status'}
    >
      {banner.message}
    </p>
  );
}
