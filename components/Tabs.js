'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

// Onglets : celui de la page en cours est coloré.
// items = [{ href, label, also: ['/chemin/qui/compte/aussi'] }]
export default function Tabs({ items }) {
  const path = usePathname() || '';
  const isActive = (it) => {
    const base = it.href.split('?')[0];
    if (path === base) return true;
    return (it.also || []).some((p) => path === p || path.startsWith(p + '/'));
  };
  return (
    <nav className="tabs" aria-label="Navigation de l’espace">
      {items.map((it) => {
        const on = isActive(it);
        return (
          <Link key={it.href} href={it.href} className={on ? 'active' : undefined} aria-current={on ? 'page' : undefined}>
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
