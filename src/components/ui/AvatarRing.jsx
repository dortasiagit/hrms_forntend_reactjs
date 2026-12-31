import React, { useId, useState } from 'react';

const DEFAULT_AVATAR = '/default-profile/default-user-profile.svg';

export function AvatarRing({
  src,
  fallback = DEFAULT_AVATAR,
  alt = '',
  size = 48,
  stroke = 2.5,
  gap = 2,
  completion,
}) {
  const clipId = useId();
  const [failed, setFailed] = useState(false);

  const center = size / 2;
  const radius = Math.max(1, (size - stroke) / 2);
  const circumference = 2 * Math.PI * radius;
  const innerSize = Math.max(1, size - (stroke + gap) * 2);

  const clamped =
    completion === null || completion === undefined || Number.isNaN(Number(completion))
      ? 0
      : Math.min(100, Math.max(0, Math.round(Number(completion))));

  const dashOffset = circumference * (1 - clamped / 100);
  const ringColor = clamped >= 80 ? '#16a34a' : clamped >= 50 ? '#2563eb' : '#f59e0b';
  const tooltip =
    completion === null || completion === undefined || Number.isNaN(Number(completion))
      ? 'Profile completion unavailable'
      : `Profile ${clamped}% complete`;

  const imgHref = !failed && src ? src : fallback;

  return (
    <span
      title={tooltip}
      aria-label={tooltip}
      style={{
        display: 'inline-grid',
        gridTemplate: 'minmax(0, 1fr) / minmax(0, 1fr)',
        placeItems: 'center',
        borderRadius: '50%',
        flexShrink: 0,
        width: size,
        height: size,
        lineHeight: 0,
      }}
    >
      <svg
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={alt || tooltip}
        style={{ display: 'block', width: '100%', height: '100%', pointerEvents: 'none' }}
      >
        <defs>
          <clipPath id={clipId}>
            <circle cx={center} cy={center} r={innerSize / 2} />
          </clipPath>
        </defs>
        <image
          href={imgHref}
          x={(size - innerSize) / 2}
          y={(size - innerSize) / 2}
          width={innerSize}
          height={innerSize}
          clipPath={`url(#${clipId})`}
          preserveAspectRatio="xMidYMid slice"
          onError={() => setFailed(true)}
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="#e5e7eb"
          strokeWidth={stroke}
        />
        {clamped > 0 && (
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={ringColor}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${center} ${center})`}
            style={{ transition: 'stroke-dashoffset 0.35s ease, stroke 0.25s ease' }}
          />
        )}
      </svg>
    </span>
  );
}
