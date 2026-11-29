import Tabs from './Tabs';

export default function AdminTabs() {
  return (
    <Tabs
      items={[
        { href: '/admin', label: 'Clients' },
        { href: '/admin/cliniques', label: 'Cliniques et vétos' },
        { href: '/admin/paiements', label: 'Paiements' },
        { href: '/admin/prix', label: 'Prix' },
        { href: '/admin/catalogue', label: 'Analyses et recommandations' },
        { href: '/admin/apercu', label: 'Aperçu client et véto' },
        { href: '/?edition=1', label: 'Modifier le site' },
      ]}
    />
  );
}
