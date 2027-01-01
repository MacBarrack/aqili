import React, { useEffect, useState } from 'react';
import type { PublicUser } from '@shared/types';
import { cn } from '../lib/utils';

interface UserAvatarProps {
  user: Pick<PublicUser, 'name' | 'initials' | 'avatarUrl'>;
  className?: string;
  textClassName?: string;
  alt?: string;
}

export function UserAvatar({ user, className, textClassName, alt }: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [user.avatarUrl]);

  const showImage = Boolean(user.avatarUrl && !imgFailed);

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center overflow-hidden rounded-full select-none shrink-0',
        className
      )}
    >
      {showImage ? (
        <img
          src={user.avatarUrl}
          alt={alt || user.name}
          decoding="async"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <span aria-hidden="true" className={textClassName}>
          {user.initials}
        </span>
      )}
    </span>
  );
}
