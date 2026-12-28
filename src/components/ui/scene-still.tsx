export interface Still { media: string; src: string }

/** The picture that stands in for a 3D scene while it loads. The first of `stills` whose `media` matches is used (home/camp/files.ts). */
export function SceneStill({ stills, className = '', lazy = false }: { stills: readonly Still[]; className?: string; lazy?: boolean }) {
  return (
    <picture>
      {stills.map(({ media, src }) => <source key={src} media={media} srcSet={src} />)}
      {/* No src: Safari would download it before it looks at the list, which already covers every screen. */}
      <img alt="" loading={lazy ? 'lazy' : undefined} className={`absolute inset-0 h-full w-full object-cover ${className}`} />
    </picture>
  );
}
