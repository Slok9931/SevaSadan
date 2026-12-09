import { Link } from 'react-router-dom';
import { BRAND } from '@sevasadan/shared';
import logoUrl from '@/assets/logo.png';

/** Logo with the Hindi name and subtitle. Always shown in Hindi, whatever the page language. */
export function Brand() {
  return (
    <Link to="/" className="flex items-center gap-3" lang="hi">
      <img src={logoUrl} alt="" width={48} height={48} className="h-12 w-12 object-contain" />
      <span className="leading-tight">
        <span className="block font-display text-2xl font-bold text-primary">{BRAND.name.hi}</span>
        <span className="block text-sm text-muted-foreground">{BRAND.subtitle.hi}</span>
      </span>
    </Link>
  );
}
