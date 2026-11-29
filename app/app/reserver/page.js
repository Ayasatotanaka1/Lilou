import Link from 'next/link';
import Msg from '@/components/Msg';
import ClientTabs from '@/components/ClientTabs';
import { requireUser } from '@/lib/auth';
import { eur, dateFr, getPricing } from '@/lib/offres';
import { createCheckout } from './actions';
import { getContent } from '@/lib/content';
import InterfaceEditor from '@/components/InterfaceEditor';

export const dynamic = 'force-dynamic';

export default async function Reserver({ searchParams }) {
  const { supabase, user, profile, viewer } = await requireUser(['client', 'admin'], { view: true });
  const content = await getContent(supabase);
  const canEdit = (viewer || profile).role === 'admin';
  const cp = (searchParams?.cp || profile?.postal_code || '').trim();
  const pricing = await getPricing(supabase);
  const in14 = new Date(Date.now() + 14 * 24 * 3600 * 1000).toISOString();

  const [{ data: pets }, { data: clinics }, { data: slots }] = await Promise.all([
    supabase.from('pets').select('id, name, deceased').eq('owner_id', user.id).eq('deceased', false).order('created_at'),
    supabase.from('clinics').select('*').eq('active', true),
    supabase
      .from('slots')
      .select('id, clinic_id, starts_at')
      .eq('status', 'open')
      .gt('starts_at', new Date(Date.now() + 2 * 3600 * 1000).toISOString())
      .lt('starts_at', in14)
      .order('starts_at'),
  ]);

  // Tri simple par proximité de code postal (même code, puis même début de code)
  const score = (c) => (c.postal_code === cp ? 0 : cp && c.postal_code?.slice(0, 3) === cp.slice(0, 3) ? 1 : 2);
  const list = (clinics || [])
    .map((c) => ({ ...c, slots: (slots || []).filter((s) => s.clinic_id === c.id).slice(0, 8) }))
    .sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name));

  return (
    <>
      {canEdit && searchParams?.edition === '1' && <InterfaceEditor group="client" content={content} path="/app/reserver" />}
      <ClientTabs />
      <h1>{content.client.reserver_titre}</h1>
      {content.client.reserver_intro && <p>{content.client.reserver_intro}</p>}
      <Msg searchParams={searchParams} />

      <form method="get" className="card" style={{ display: 'flex', gap: 8, alignItems: 'end', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 200px' }}>
          <label htmlFor="cp">Où ? (code postal)</label>
          <input id="cp" name="cp" defaultValue={cp} inputMode="numeric" maxLength={5} placeholder="75015" />
        </div>
        <button className="btn ghost">Chercher</button>
      </form>

      {(pets || []).length === 0 ? (
        <div className="card">
          <p>Ajoutez d’abord votre animal depuis l’accueil.</p>
          <Link className="btn" href="/app">Ajouter un animal</Link>
        </div>
      ) : (
        <form action={createCheckout}>
          <div className="card">
            <h3>1. Pour qui ?</h3>
            {pets.map((p, i) => (
              <label className="check" key={p.id}>
                <input type="radio" name="pet_id" value={p.id} defaultChecked={i === 0} required /> {p.name}
              </label>
            ))}
          </div>
          <div className="card">
            <h3>2. Le forfait</h3>
            {Object.entries(pricing.plans).map(([k, p], i) => (
              <label className="check" key={k}>
                <input type="radio" name="plan" value={k} defaultChecked={i === 0} required /> {p.nom} : {p.bilan} + 12 mois de suivi · {eur(p.once)}
              </label>
            ))}
            <h3 style={{ marginTop: 16 }}>3. Comment payer ?</h3>
            <label className="check"><input type="radio" name="pay_mode" value="once" defaultChecked required /> En une fois (prix ci-dessus)</label>
            <label className="check"><input type="radio" name="pay_mode" value="two" required /> En deux temps : le bilan maintenant, puis {eur(pricing.monthly)}/mois pendant 12 mois</label>
            <p className="muted">
              En deux temps :{' '}
              {Object.values(pricing.plans)
                .map((p) => `${p.nom.replace('Lilou ', '')} ${eur(p.base)}${p.second ? ` + ${eur(p.second)} au 2e bilan` : ''} + 12 × ${eur(pricing.monthly)} (${eur(p.total)})`)
                .join(' · ')}
            </p>
          </div>
          <div className="card">
            <h3>4. Le vétérinaire et le créneau</h3>
            {list.length === 0 && <p className="muted">Aucune clinique partenaire pour l’instant.</p>}
            {list.map((c) => (
              <div key={c.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--line)' }}>
                <b>{c.name}</b> <span className="muted">· {c.address} {c.postal_code}</span>
                <div>
                  {c.slots.length === 0 ? (
                    <span className="muted">Pas de créneau dans les 14 prochains jours.</span>
                  ) : (
                    c.slots.map((s) => (
                      <label className="slot" key={s.id}>
                        <input type="radio" name="slot_id" value={s.id} required /> {dateFr(s.starts_at)}
                      </label>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
          <p className="muted">L’animal doit être à jeun : pas de repas après 20 h la veille. Annulation gratuite jusqu’à 24 h avant.</p>
          <button className="btn">Payer et réserver</button>
        </form>
      )}
    </>
  );
}
