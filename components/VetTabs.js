import Tabs from './Tabs';

export default function VetTabs() {
  return (
    <Tabs
      items={[
        { href: '/veto', label: 'Mes bilans', also: ['/veto/bilan'] },
        { href: '/veto/creneaux', label: 'Mes créneaux' },
        { href: '/veto/contrat', label: 'Contrat' },
      ]}
    />
  );
}
