interface LetsoLogoProps {
  className?: string;
  variant?: 'dark-text' | 'light-text';
}

export function LetsoLogo({ className, variant = 'dark-text' }: LetsoLogoProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/brand/letso-${variant}.svg`} alt="letso" className={className ?? 'h-7 w-auto'} />
  );
}
