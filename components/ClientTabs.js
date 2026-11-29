import Tabs from './Tabs';

export default function ClientTabs() {
  return (
    <Tabs
      items={[
        { href: '/app', label: 'Accueil', also: ['/app/resultats'] },
        { href: '/app/reserver', label: 'Réserver un bilan' },
        { href: '/app/compte', label: 'Mon compte' },
      ]}
    />
  );
}
