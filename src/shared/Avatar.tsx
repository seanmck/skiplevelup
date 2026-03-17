function getInitials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

const SIZES = {
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-9 w-9 text-[11px]',
  base: 'h-10 w-10 text-sm',
};

export function Avatar({
  name,
  photo,
  size = 'base',
}: {
  name: string;
  photo?: string;
  size?: 'sm' | 'md' | 'base';
}) {
  const sizeClass = SIZES[size];

  return (
    <div
      className={`flex flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-walnut font-medium text-cream ${sizeClass}`}
    >
      {photo ? (
        <img src={photo} alt={name} className="h-full w-full object-cover" />
      ) : (
        getInitials(name)
      )}
    </div>
  );
}
