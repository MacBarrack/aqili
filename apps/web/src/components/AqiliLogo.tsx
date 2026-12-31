import React from 'react';

interface AqiliLogoProps {
  variant?: 'full' | 'mark' | 'wordmark';
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean; // true forces white ink (for dark hero/player surfaces)
  className?: string;
}

/**
 * Faithful geometric recreation of the supplied AQILI open-book flame mark
 * and swoosh wordmark, supporting light, dark, and inverted surfaces.
 */
export function AqiliLogo({
  variant = 'full',
  size = 'md',
  inverted = false,
  className = '',
}: AqiliLogoProps) {
  const ink = inverted ? '#FFFFFF' : 'currentColor';
  const terracotta = '#C65D3B';
  const markHeight = size === 'sm' ? 24 : size === 'lg' ? 38 : 28;
  const wordSize = size === 'sm' ? 'text-[17px]' : size === 'lg' ? 'text-[27px]' : 'text-[20px]';

  const bookMark = (
    <svg
      width={Math.round(markHeight * 1.18)}
      height={markHeight}
      viewBox="0 0 64 54"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* Left open page */}
      <path
        d="M4 21.5C12.5 21.5 22.8 24.8 30.2 31.8V48.5C23.5 42.6 13.8 39.2 4 39.2V21.5Z"
        fill={ink}
      />
      {/* Right open page in AQILI terracotta */}
      <path
        d="M60 21.5C51.5 21.5 41.2 24.8 33.8 31.8V48.5C40.5 42.6 50.2 39.2 60 39.2V21.5Z"
        fill={terracotta}
      />
      {/* Flame / quill nib rising from spine */}
      <path
        d="M32 3.5C36.8 10.2 39.2 15.6 39.2 20.8C39.2 25.4 36.2 28.4 32 30.5C27.8 28.4 24.8 25.4 24.8 20.8C24.8 15.6 27.2 10.2 32 3.5Z"
        fill={terracotta}
      />
      {/* Inner negative nib silhouette */}
      <path
        d="M32 13.5C34.2 17.1 35 19.8 34.4 22.2C33.9 24.1 33 25.2 32 26C31 25.2 30.1 24.1 29.6 22.2C29 19.8 29.8 17.1 32 13.5Z"
        fill={inverted ? '#111111' : 'var(--aqili-bg)'}
      />
    </svg>
  );

  if (variant === 'mark') {
    return (
      <span className={`inline-flex items-center whitespace-nowrap shrink-0 ${className}`}>
        {bookMark}
      </span>
    );
  }

  const wordmark = (
    <span className={`relative inline-flex items-center font-bold tracking-[0.14em] leading-none whitespace-nowrap ${wordSize}`} style={{ color: inverted ? '#FFFFFF' : undefined }}>
      <span>AQILI</span>
      {/* Signature terracotta swoosh sweeping across the A */}
      <svg
        viewBox="0 0 60 12"
        className="pointer-events-none absolute -left-[12%] top-[50%] w-[56%] h-[10px] -translate-y-[18%]"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M1 9.5C15 2.5 34 1.2 58 4.8C42 6.8 21 8.8 1 9.5Z"
          fill={terracotta}
        />
      </svg>
    </span>
  );

  if (variant === 'wordmark') {
    return (
      <span className={`inline-flex items-center whitespace-nowrap shrink-0 ${className}`}>
        {wordmark}
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      {bookMark}
      {wordmark}
    </span>
  );
}
