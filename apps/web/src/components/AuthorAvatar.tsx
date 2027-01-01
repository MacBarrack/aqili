import { useEffect, useState } from 'react';
import type { AuthorProfile } from '@shared/types';
import { cn } from '../lib/utils';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_MAP: Record<AvatarSize, string> = {
  xs: 'h-7 w-7 text-[10px]',
  sm: 'h-9 w-9 text-xs',
  md: 'h-12 w-12 text-sm',
  lg: 'h-16 w-16 text-lg',
  xl: 'h-24 w-24 text-2xl',
};

interface AuthorAvatarProps {
  author: Pick<AuthorProfile, 'name' | 'initials' | 'avatarBg' | 'portraitUrl'>;
  size?: AvatarSize;
  className?: string;
  ring?: boolean;
  eager?: boolean;
}

export function AuthorAvatar({
  author,
  size = 'md',
  className,
  ring = false,
  eager = false,
}: AuthorAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => {
    setImgFailed(false);
  }, [author.portraitUrl]);
  const showPortrait = Boolean(author.portraitUrl && !imgFailed);

  return (
    <div
      className={cn(
        'relative shrink-0 overflow-hidden rounded-full flex items-center justify-center font-semibold text-white select-none',
        SIZE_MAP[size],
        ring && 'ring-2 ring-white/80 dark:ring-white/15 shadow-sm',
        className
      )}
      style={{ backgroundColor: author.avatarBg || '#2C6E6A' }}
      title={author.name}
    >
      {showPortrait ? (
        <img
          src={author.portraitUrl}
          alt={author.name}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <span aria-hidden="true">{author.initials}</span>
      )}
    </div>
  );
}
