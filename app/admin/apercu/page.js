import Link from 'next/link';
import AdminTabs from '@/components/AdminTabs';
import Msg from '@/components/Msg';
import { requireUser } from '@/lib/auth';
import { startPreview, createDemo, deleteDemo } from '../apercu-actions';

export const dynamic = 'force-dynamic';

const DEMO = '@lilou-demo.fr';

export default async function Apercu({ searchParams }) {
  const { supabase } = await requireUser(['admin']);
  const [{ data: people }, { data: members }] = await Promise.all([
    supabase.from('profiles').select('id, full_name, email, role').in('role', ['client', 'veto', 'asv']).order('created_at', { ascending: false }).limit(300),
    supabase.from('clinic_members').select('user_id, clinics(name)'),
  ]);
  const clinicOf = (id) => (members || []).filter((m) => m.user_id === id).map((m) => m.clinics?.name).join(', ');
  const q = String(searchParams?.q || '').toLowerCase().trim();
  const match = (p) => !q || `${p.full_name} ${p.email} ${clinicOf(p.id)}`.toLowerCase().includes(q);
  const clients = (people || []).filter((p) => p.role === 'client' && match(p));
  const vets = (people || []).filter((p) => p.role !== 'client' && match(p));
  const hasDemo = (people || []).some((p) => (p.email || '').endsWith(DEMO));

  const Row = ({ p, sub }) => (
    <div className="row">
      <span>
        <b>{p.full_name || 'Sans nom'}</b>
        {(p.email || '').endsWith(DEMO) && <span className="chip" style={{ marginLeft: 8 }}>démo</span>}
        <div className="muted">{sub}</div>
      </span>
      <form action={startPreview}>
        <input type="hidden" name="user_id" value={p.id} />
        <button className="btn small" style={{ marginTop: 0 }}>Voir son espace</button>
      </form>
    </div>
  );

  return (
    <>
      <AdminTabs />
      <h1>Aperçu des espaces client et vétérinaire</h1>
      <Msg searchParams={searchParams} />
      <p className="muted">
        Vous voyez l’espace exactement comme la personne, en lecture seule : aucun bouton ne modifie ses données.
        Une barre en haut de l’écran permet de modifier les textes de la page ou de revenir ici.
      </p>

      <div className="card">
        <h3>Données de démonstration</h3>
        <p className="muted">
          Crée un client fictif (Camille, avec un chat et un chien, des résultats et un rendez-vous) et une clinique fictive
          avec son vétérinaire et des créneaux. Pratique pour voir à quoi ressemblent les écrans remplis.
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <form action={createDemo}>
            <button className="btn">{hasDemo ? 'Recréer la démo' : 'Créer la démo'}</button>
          </form>
          {hasDemo && (
            <form action={deleteDemo}>
              <button className="btn ghost">Supprimer la démo</button>
            </form>
          )}
        </div>
      </div>

      <form method="get" className="card" style={{ display: 'flex', gap: 8, alignItems: 'end' }}>
        <div style={{ flex: 1 }}>
          <label htmlFor="q">Rechercher un client, un véto ou une clinique</label>
          <input id="q" name="q" defaultValue={searchParams?.q || ''} />
        </div>
        <button className="btn" style={{ marginTop: 0 }}>Chercher</button>
      </form>

      <div className="grid">
        <div className="card">
          <h3>Espace client</h3>
          {clients.length === 0 && <p className="muted">Aucun client. Créez la démo ci-dessus.</p>}
          {clients.slice(0, 50).map((p) => <Row key={p.id} p={p} sub={p.email} />)}
        </div>
        <div className="card">
          <h3>Espace vétérinaire</h3>
          {vets.length === 0 && <p className="muted">Aucun vétérinaire. Créez la démo ou invitez un véto dans « Cliniques et vétos ».</p>}
          {vets.slice(0, 50).map((p) => <Row key={p.id} p={p} sub={`${clinicOf(p.id) || 'Sans clinique'} · ${p.role === 'asv' ? 'ASV' : 'Vétérinaire'}`} />)}
        </div>
      </div>
      <p className="muted"><Link href="/?edition=1">Modifier la page d’accueil du site</Link></p>
    </>
  );
}
