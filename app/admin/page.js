import AdminTabs from '@/components/AdminTabs';
import { requireUser } from '@/lib/auth';
import { PLANS, eur } from '@/lib/offres';

export const dynamic = 'force-dynamic';

export default async function AdminClients({ searchParams }) {
  const { supabase } = await requireUser(['admin']);
  const q = String(searchParams?.q || '').toLowerCase().trim();
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
  const [{ data: clients }, { data: pets }, { data: payments }, { data: forfaits }, { data: events }] = await Promise.all([
    supabase.from('profiles').select('*').eq('role', 'client').order('created_at', { ascending: false }),
    supabase.from('pets').select('owner_id, name, species, deceased'),
    supabase.from('payments').select('client_id, amount_cents'),
    supabase.from('forfaits').select('client_id, plan, pay_mode, status'),
    supabase.from('events').select('user_id, created_at').gte('created_at', since),
  ]);
  const days = {};
  for (const e of events || []) {
    days[e.user_id] = days[e.user_id] || new Set();
    days[e.user_id].add(e.created_at.slice(0, 10));
  }
  const rows = (clients || []).map((c) => {
    const f = (forfaits || []).filter((x) => x.client_id === c.id);
    const act = f.find((x) => x.status === 'active' || x.status === 'late');
    return {
      ...c,
      pets: (pets || []).filter((p) => p.owner_id === c.id),
      paid: (payments || []).filter((p) => p.client_id === c.id).reduce((s, p) => s + p.amount_cents, 0),
      forfait: act,
      usage: Math.round(((days[c.id]?.size || 0) / 30) * 100),
    };
  });
  const shown = rows.filter((r) => !q || [r.full_name, r.email, r.phone, ...r.pets.map((p) => p.name)].join(' ').toLowerCase().includes(q));
  const paying = rows.filter((r) => r.forfait).length;
  const late = rows.filter((r) => r.forfait?.status === 'late').length;
  const avgUsage = rows.length ? Math.round(rows.reduce((s, r) => s + r.usage, 0) / rows.length) : 0;

  return (
    <>
      <AdminTabs />
      <h1>Clients</h1>
      <div className="kpis">
        <div className="kpi"><span className="muted">Comptes</span><b>{rows.length}</b></div>
        <div className="kpi"><span className="muted">Avec un forfait actif</span><b>{paying}</b></div>
        <div className="kpi"><span className="muted">Comptes gratuits</span><b>{rows.length - paying}</b></div>
        <div className="kpi"><span className="muted">Mensualités en retard</span><b>{late}</b></div>
        <div className="kpi"><span className="muted">Utilisation moyenne (30 jours)</span><b>{avgUsage} %</b></div>
      </div>
      <form method="get" className="card" style={{ display: 'flex', gap: 8, alignItems: 'end', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 260px' }}>
          <label htmlFor="q">Rechercher</label>
          <input id="q" name="q" defaultValue={q} placeholder="Nom, email, téléphone, animal" />
        </div>
        <button className="btn ghost">Chercher</button>
        <a className="btn ghost" href="/api/admin/clients">Exporter en CSV</a>
      </form>
      <div className="card scroll">
        <table>
          <thead>
            <tr><th>Client</th><th>Contact</th><th>Animaux</th><th>Forfait</th><th className="n">Payé</th><th className="n">Utilisation</th><th>Dernière visite</th></tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id}>
                <td><b>{r.full_name || '—'}</b><div className="muted">inscrit le {new Date(r.created_at).toLocaleDateString('fr-FR')}</div></td>
                <td>{r.email}<div className="muted">{r.phone || ''} {r.postal_code || ''}{r.marketing_ok ? ' · emails OK' : ''}</div></td>
                <td>{r.pets.map((p) => `${p.name}${p.deceased ? ' (†)' : ''}`).join(', ') || '—'}</td>
                <td>
                  {r.forfait ? (
                    <span className={`chip ${r.forfait.status === 'late' ? 'warn' : ''}`}>
                      {PLANS[r.forfait.plan]?.nom} · {r.forfait.pay_mode === 'once' ? 'une fois' : 'deux temps'}{r.forfait.status === 'late' ? ' · en retard' : ''}
                    </span>
                  ) : (
                    <span className="chip warn">Gratuit</span>
                  )}
                </td>
                <td className="n">{eur(r.paid)}</td>
                <td className="n">{r.usage} %</td>
                <td>{r.last_seen ? new Date(r.last_seen).toLocaleDateString('fr-FR') : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="muted">Aucun client.</p>}
      </div>
      <p className="muted">Utilisation = jours où le client a ouvert son espace sur les 30 derniers jours.</p>
    </>
  );
}
