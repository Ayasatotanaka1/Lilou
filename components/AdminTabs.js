import Link from 'next/link';

export default function AdminTabs() {
  return (
    <div className="tabs">
      <Link href="/admin">Clients</Link>
      <Link href="/admin/cliniques">Cliniques et vétos</Link>
      <Link href="/admin/paiements">Paiements</Link>
      <Link href="/admin/catalogue">Analyses et recommandations</Link>
    </div>
  );
}
