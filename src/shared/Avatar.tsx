function getInitials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export type AvatarSize = 'sm' | 'md' | 'base' | 'lg' | 'xl' | 'stretch';

const SIZE_CLASS: Record<AvatarSize, string> = {
  sm: 'cs-portrait-xs', // 28px — dense tables, agenda rows
  md: 'cs-portrait-sm', // 36px — list items
  base: 'cs-portrait-md', // 40px — default cards
  lg: 'cs-portrait-lg', // 64px — page headers
  xl: '', // 76px — fixed hero
  stretch: 'cs-portrait-stretch', // fills flex parent's cross-axis, stays square
};

export function Avatar({
  name,
  photo,
  size = 'base',
  onClick,
  hoverLabel,
}: {
  name: string;
  photo?: string;
  size?: AvatarSize;
  onClick?: () => void;
  hoverLabel?: string;
}) {
  const sizeCls = SIZE_CLASS[size];
  const isInteractive = !!onClick;

  return (
    <div
      onClick={onClick}
      role={isInteractive ? 'button' : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      onKeyDown={
        isInteractive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
      title={hoverLabel}
      className={`cs-portrait${sizeCls ? ` ${sizeCls}` : ''}${isInteractive ? ' group relative cursor-pointer' : ''}`}
    >
      {photo ? <img src={photo} alt={name} /> : getInitials(name)}
      {isInteractive && hoverLabel && (
        <span
          className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100"
          style={{
            background: 'rgba(31, 42, 36, 0.75)',
            color: 'var(--color-paper)',
            fontFamily: 'var(--font-mono)',
            fontSize: '9px',
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
          }}
        >
          {hoverLabel}
        </span>
      )}
    </div>
  );
}
