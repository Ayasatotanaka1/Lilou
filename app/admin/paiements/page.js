import AdminTabs from '@/components/AdminTabs';
import { requireUser } from '@/lib/auth';
import { PLANS, eur, getPricing } from '@/lib/offres';

export const dynamic = 'force-dynamic';

function previousMonth() {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return d.toISOString().slice(0, 7);
}

export default async function Paiements({ searchParams }) {
  const { supabase } = await requireUser(['admin']);
  const month = /^\d{4}-\d{2}$/.test(searchParams?.mois || '') ? searchParams.mois : previousMonth();
  const [y, m] = month.split('-').map(Number);
  const start = `${month}-01`;
  const end = new Date(Date.UTC(m === 12 ? y + 1 : y, m === 12 ? 0 : m, 1)).toISOString().slice(0, 10);

  const [{ data: bookings }, { data: contracts }, { data: payments }] = await Promise.all([
    supabase
      .from('bookings')
      .select('id, plan, clinic_id, tube_code, validated_at, clinics(name)')
      .eq('status', 'validated')
      .gte('validated_at', start)
      .lt('validated_at', end),
    supabase.from('contracts').select('clinic_id, iban, signer_name'),
    supabase.from('payments').select('amount_cents, kind, created_at').gte('created_at', start).lt('created_at', end),
  ]);

  const { fees } = await getPricing(supabase);
  const byClinic = {};
  for (const b of bookings || []) {
    const c = (byClinic[b.clinic_id] = byClinic[b.clinic_id] || { name: b.clinics?.name, counts: {}, vet: 0, lab: 0 });
    c.counts[b.plan] = (c.counts[b.plan] || 0) + 1;
    c.vet += fees.veto[b.plan];
    c.lab += fees.labo[b.plan];
  }
  const list = Object.entries(byClinic).map(([id, c]) => ({ id, ...c, contract: (contracts || []).find((x) => x.clinic_id === id) }));
  const totVet = list.reduce((s, c) => s + c.vet, 0);
  const totLab = list.reduce((s, c) => s + c.lab, 0);
  const cash = (payments || []).reduce((s, p) => s + p.amount_cents, 0);
  const csv = ['Bénéficiaire;IBAN;Montant TTC;Libellé']
    .concat(list.map((c) => `${c.name};${c.contract?.iban || 'IBAN MANQUANT'};${((c.vet * 1.2) / 100).toFixed(2).replace('.', ',')};Lilou honoraires ${month}`))
    .join('\n');

  return (
    <>
      <AdminTabs />
      <h1>Paiements · bilans de {month}</h1>
      <form method="get" className="card" style={{ display: 'flex', gap: 8, alignItems: 'end' }}>
        <div>
          <label htmlFor="mois">Mois des bilans</label>
          <input id="mois" name="mois" type="month" defaultValue={month} />
        </div>
        <button className="btn ghost">Afficher</button>
      </form>
      <div className="kpis">
        <div className="kpi"><span className="muted">Bilans validés</span><b>{(bookings || []).length}</b></div>
        <div className="kpi"><span className="muted">À verser aux vétos le 10</span><b>{eur(totVet)} HT</b><span className="muted">{eur(totVet * 1.2)} TTC</span></div>
        <div className="kpi"><span className="muted">Attendu sur la facture du labo</span><b>{eur(totLab)} HT</b></div>
        <div className="kpi"><span className="muted">Encaissé sur le mois (net des remboursements)</span><b>{eur(cash)}</b></div>
      </div>
      <div className="card scroll">
        <h3>Vétérinaires</h3>
        <table>
          <thead>
            <tr><th>Clinique</th><th>Bilans</th><th className="n">Montant HT</th><th className="n">TTC</th><th>IBAN</th></tr>
          </thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id}>
                <td><b>{c.name}</b></td>
                <td>{Object.entries(c.counts).map(([p, n]) => `${n} ${PLANS[p]?.nom.replace('Lilou ', '')}`).join(', ')}</td>
                <td className="n"><b>{eur(c.vet)}</b></td>
                <td className="n">{eur(c.vet * 1.2)}</td>
                <td>{c.contract ? `…${c.contract.iban.slice(-4)}` : <span className="chip warn">Contrat non signé</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 && <p className="muted">Aucun bilan validé ce mois-là.</p>}
        <p className="muted">TTC calculé avec une TVA de 20 %. À vérifier pour chaque clinique selon son régime de TVA.</p>
      </div>
      <div className="grid">
        <div className="card">
          <h3>Ordre de virement</h3>
          <textarea readOnly rows={Math.max(4, list.length + 2)} value={csv} />
          <p className="muted">Copiez ce texte dans un tableur ou dans l’import de virements de votre banque.</p>
        </div>
        <div className="card">
          <h3>Rapprochement avec le labo</h3>
          <p>Le labo doit facturer <b>{(bookings || []).length} analyses</b> pour <b>{eur(totLab)} HT</b>.</p>
          <p className="muted">Comparez sa facture à la liste des tubes ci-dessous. Un tube facturé qui n’y figure pas est à vérifier avant de payer.</p>
          <p className="muted">{(bookings || []).map((b) => b.tube_code).filter(Boolean).join(' · ') || 'Aucun tube.'}</p>
        </div>
      </div>
    </>
  );
}
