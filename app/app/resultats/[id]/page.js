import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { dateFr } from '@/lib/offres';

export const dynamic = 'force-dynamic';

export default async function Resultats({ params }) {
  const { supabase, user } = await requireUser(['client', 'admin'], { view: true });
  const { data: r } = await supabase
    .from('results')
    .select('*, bookings!inner(client_id, pets(name), clinics(name))')
    .eq('booking_id', params.id)
    .eq('published', true)
    .single();
  if (!r || r.bookings.client_id !== user.id) notFound();

  // Un statut par organe, le plus préoccupant l'emporte
  const organs = {};
  for (const v of r.vals || []) {
    const bad = Boolean(v.status) && v.status !== 'normal';
    organs[v.organ] = Boolean(organs[v.organ]) || bad;
  }
  const anyBad = Object.values(organs).some(Boolean);

  return (
    <>
      <p><Link href="/app">← Retour</Link></p>
      <h1>Résultats de {r.bookings.pets?.name}</h1>
      <p className="muted">Validés par {r.bookings.clinics?.name}{r.published_at ? ` le ${dateFr(r.published_at, false)}` : ''}</p>
      {anyBad && (
        <div className="note">
          <b>Votre vétérinaire va vous contacter</b>
          <div>Un résultat est à surveiller. En attendant, suivez les recommandations ci-dessous.</div>
        </div>
      )}
      <div className="card">
        {Object.entries(organs).map(([o, bad]) => (
          <div className="row" key={o}>
            <b>{o}</b>
            <span className={`chip ${bad ? 'warn' : ''}`}>{bad ? 'À surveiller' : 'Normal'}</span>
          </div>
        ))}
      </div>
      <div className="card">
        <h3>Au quotidien</h3>
        <ul>{(r.client_recos?.habits || []).map((h) => <li key={h}>{h}</li>)}</ul>
        {(r.client_recos?.food_plus || []).length > 0 && <p><b>À privilégier :</b> {r.client_recos.food_plus.join(', ')}</p>}
        {(r.client_recos?.food_minus || []).length > 0 && <p><b>À éviter :</b> {r.client_recos.food_minus.join(', ')}</p>}
        <p className="muted">Ces conseils ne remplacent pas un avis médical. Avant de changer d’aliment, demandez à votre vétérinaire.</p>
      </div>
    </>
  );
}
