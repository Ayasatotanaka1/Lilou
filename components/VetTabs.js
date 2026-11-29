import Link from 'next/link';

export default function VetTabs() {
  return (
    <div className="tabs">
      <Link href="/veto">Mes bilans</Link>
      <Link href="/veto/creneaux">Mes créneaux</Link>
      <Link href="/veto/contrat">Contrat</Link>
    </div>
  );
}
