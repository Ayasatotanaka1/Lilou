import Msg from '@/components/Msg';
import VetTabs from '@/components/VetTabs';
import { requireUser } from '@/lib/auth';
import { dateFr } from '@/lib/offres';
import { addSlots, closeSlot } from '../actions';

export const dynamic = 'force-dynamic';
const HOURS = ['08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30', '18:00', '18:30'];
const STATUS = { open: 'Ouvert', held: 'Paiement en cours', booked: 'Réservé', closed: 'Fermé' };

export default async function Creneaux({ searchParams }) {
  const { supabase, user } = await requireUser(['veto', 'asv', 'admin'], { view: true });
  const { data: memberships } = await supabase.from('clinic_members').select('clinic_id, clinics(name)').eq('user_id', user.id);
  const ids = (memberships || []).map((m) => m.clinic_id);
  const { data: slots } = ids.length
    ? await supabase
        .from('slots')
        .select('*, clinics(name)')
        .in('clinic_id', ids)
        .gt('starts_at', new Date().toISOString())
        .neq('status', 'closed')
        .order('starts_at')
        .limit(200)
    : { data: [] };
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <VetTabs />
      <h1>Mes créneaux Lilou</h1>
      <Msg searchParams={searchParams} />
      {ids.length === 0 ? (
        <p className="card">Aucune clinique rattachée à votre compte.</p>
      ) : (
        <div className="grid">
          <form action={addSlots} className="card">
            <h3>Ouvrir des créneaux</h3>
            <label htmlFor="clinic_id">Clinique</label>
            <select id="clinic_id" name="clinic_id">
              {memberships.map((m) => <option key={m.clinic_id} value={m.clinic_id}>{m.clinics?.name}</option>)}
            </select>
            <label htmlFor="date">Date</label>
            <input id="date" name="date" type="date" min={today} required />
            <p style={{ fontWeight: 700, margin: '12px 0 4px' }}>Heures</p>
            <div>
              {HOURS.map((h) => (
                <label className="slot" key={h}><input type="checkbox" name="times" value={h} /> {h}</label>
              ))}
            </div>
            <button className="btn">Ouvrir ces créneaux</button>
          </form>
          <div className="card">
            <h3>Créneaux à venir</h3>
            {(slots || []).length === 0 && <p className="muted">Aucun créneau ouvert.</p>}
            {(slots || []).map((s) => (
              <div className="row" key={s.id}>
                <span>{dateFr(s.starts_at)} <span className="muted">· {s.clinics?.name}</span></span>
                {s.status === 'open' ? (
                  <form action={closeSlot}>
                    <input type="hidden" name="slot_id" value={s.id} />
                    <button className="link">Fermer</button>
                  </form>
                ) : (
                  <span className="chip warn">{STATUS[s.status]}</span>
                )}
              </div>
            ))}
            <p className="muted">Un créneau réservé ne peut pas être fermé ici : contactez le client ou Lilou pour le déplacer.</p>
          </div>
        </div>
      )}
    </>
  );
}
