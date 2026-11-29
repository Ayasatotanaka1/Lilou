import Link from 'next/link';
import Msg from '@/components/Msg';
import ClientTabs from '@/components/ClientTabs';
import { requireUser } from '@/lib/auth';
import { PLANS, STATUS_FR, dateFr } from '@/lib/offres';
import { addPet, cancelBooking } from './actions';
import { getContent } from '@/lib/content';
import InterfaceEditor from '@/components/InterfaceEditor';

export const dynamic = 'force-dynamic';

export default async function EspaceClient({ searchParams }) {
  const { supabase, user, profile, viewer } = await requireUser(['client', 'admin'], { view: true });
  // On ne compte pas les visites de l'équipe Lilou en aperçu
  if (!viewer && profile.role === 'client') {
    await supabase.from('events').insert({ user_id: user.id, kind: 'visite' });
    await supabase.from('profiles').update({ last_seen: new Date().toISOString() }).eq('id', user.id);
  }
  const canEdit = (viewer || profile).role === 'admin';

  const [{ data: pets }, { data: bookings }, { data: forfaits }, { data: results }] = await Promise.all([
    supabase.from('pets').select('*').eq('owner_id', user.id).order('created_at'),
    supabase
      .from('bookings')
      .select('*, pets(name), clinics(name, address), slots(starts_at)')
      .eq('client_id', user.id)
      .neq('status', 'expired')
      .order('created_at', { ascending: false }),
    supabase.from('forfaits').select('*, pets(name)').eq('client_id', user.id).order('created_at', { ascending: false }),
    supabase
      .from('results')
      .select('*, bookings!inner(client_id, pets(name))')
      .eq('published', true)
      .eq('bookings.client_id', user.id)
      .order('published_at', { ascending: false })
      .limit(1),
  ]);
  const plan = results?.[0];
  const content = await getContent(supabase);
  const active = (forfaits || []).filter((f) => f.status === 'active' || f.status === 'late');
  const now = Date.now();

  return (
    <>
      {canEdit && searchParams?.edition === '1' && <InterfaceEditor group="client" content={content} path="/app" />}
      <ClientTabs />
      <Msg searchParams={searchParams} />
      <h1>{content.client.bonjour} {profile?.full_name?.split(' ')[0] || ''}</h1>
      {content.client.intro && <p>{content.client.intro}</p>}

      {(bookings || [])
        .filter((b) => b.status === 'paid' && new Date(b.slots?.starts_at).getTime() > now)
        .map((b) => (
          <div className="card" key={b.id} style={{ borderColor: 'var(--coral)', borderWidth: 2 }}>
            <h3>Prochain bilan · {b.pets?.name}</h3>
            <p>{b.clinics?.name}, {b.clinics?.address} · {dateFr(b.slots.starts_at)} · {PLANS[b.plan]?.nom}</p>
            <div className="note">
              <b>À jeun avant la prise de sang</b>
              <div>{content.infos.jeune}</div>
            </div>
            {new Date(b.slots.starts_at).getTime() - now > 24 * 3600 * 1000 ? (
              <form action={cancelBooking}>
                <input type="hidden" name="booking_id" value={b.id} />
                <button className="btn ghost">Annuler (remboursement intégral)</button>
              </form>
            ) : (
              <p className="muted">Moins de 24 h avant : pour annuler, contactez la clinique.</p>
            )}
          </div>
        ))}

      {active.length === 0 ? (
        <div className="card">
          <h3>{content.client.vide_titre}</h3>
          <p className="muted">{content.client.vide_texte}</p>
          <Link className="btn" href="/app/reserver">{content.client.vide_bouton}</Link>
        </div>
      ) : (
        <div className="card">
          <h3>Mes forfaits</h3>
          {active.map((f) => (
            <div className="row" key={f.id}>
              <span>{PLANS[f.plan]?.nom} · {f.pets?.name}</span>
              <span className={`chip ${f.status === 'late' ? 'warn' : ''}`}>
                {f.status === 'late' ? 'Mensualité en retard' : `Actif jusqu’au ${new Date(f.valid_until).toLocaleDateString('fr-FR')}`}
              </span>
            </div>
          ))}
        </div>
      )}

      {plan && (
        <div className="card">
          <h3>Le plan de {plan.bookings?.pets?.name}</h3>
          <ul>{(plan.client_recos?.habits || []).map((h) => <li key={h}>{h}</li>)}</ul>
          {(plan.client_recos?.food_plus || []).length > 0 && (
            <p><b>À privilégier :</b> {plan.client_recos.food_plus.join(', ')}</p>
          )}
          {(plan.client_recos?.food_minus || []).length > 0 && (
            <p><b>À éviter :</b> {plan.client_recos.food_minus.join(', ')}</p>
          )}
          <p className="muted">{content.client.plan_note}</p>
        </div>
      )}

      <div className="card">
        <h3>Mes bilans</h3>
        {(bookings || []).length === 0 && <p className="muted">Aucun bilan pour l’instant.</p>}
        {(bookings || []).map((b) => (
          <div className="row" key={b.id}>
            <span>
              {b.pets?.name} · {PLANS[b.plan]?.nom} · {b.slots?.starts_at ? dateFr(b.slots.starts_at, false) : ''}
            </span>
            <span>
              {b.status === 'validated' ? (
                <Link href={`/app/resultats/${b.id}`}>Voir les résultats</Link>
              ) : (
                <span className={`chip ${b.status === 'cancelled' ? 'warn' : ''}`}>{STATUS_FR[b.status]}</span>
              )}
            </span>
          </div>
        ))}
      </div>

      <div className="card">
        <h3>Mes animaux</h3>
        {(pets || []).map((p) => (
          <div className="row" key={p.id}>
            <span>{p.name}{p.deceased ? ' · en mémoire' : ''}</span>
            <span className="muted">{p.species}{p.breed ? `, ${p.breed}` : ''}{p.birth_year ? `, né en ${p.birth_year}` : ''}</span>
          </div>
        ))}
        <details style={{ marginTop: 12 }}>
          <summary className="btn ghost small">Ajouter un animal</summary>
          <form action={addPet} className="form">
            <label htmlFor="name">Nom</label>
            <input id="name" name="name" required />
            <label htmlFor="species">Espèce</label>
            <select id="species" name="species" required defaultValue="">
              <option value="" disabled>Choisir</option>
              <option value="chat">Chat</option>
              <option value="chien">Chien</option>
            </select>
            <label htmlFor="breed">Race</label>
            <input id="breed" name="breed" />
            <label htmlFor="birth_year">Année de naissance</label>
            <input id="birth_year" name="birth_year" inputMode="numeric" maxLength={4} />
            <label htmlFor="weight_kg">Poids (kg)</label>
            <input id="weight_kg" name="weight_kg" inputMode="decimal" />
            <label htmlFor="identification">Numéro d’identification (puce ou tatouage)</label>
            <input id="identification" name="identification" />
            <button className="btn">Ajouter</button>
          </form>
        </details>
      </div>
    </>
  );
}
