import Link from 'next/link';
import { notFound } from 'next/navigation';
import Msg from '@/components/Msg';
import { requireUser } from '@/lib/auth';
import { PLANS } from '@/lib/offres';
import { saveResults } from '../../actions';

export const dynamic = 'force-dynamic';

export default async function Bilan({ params, searchParams }) {
  const { supabase } = await requireUser(['veto', 'admin'], { view: true });
  const { data: b } = await supabase
    .from('bookings')
    .select('*, pets(id, name, species, breed, birth_year, weight_kg), profiles(full_name, email, phone)')
    .eq('id', params.id)
    .single();
  if (!b) notFound();
  const [{ data: catalog }, { data: existing }, { data: previous }] = await Promise.all([
    supabase.from('catalog').select('*').order('organ'),
    supabase.from('results').select('*').eq('booking_id', b.id).maybeSingle(),
    supabase
      .from('results')
      .select('vals, published_at, bookings!inner(pet_id)')
      .eq('bookings.pet_id', b.pet_id)
      .eq('published', true)
      .neq('booking_id', b.id)
      .order('published_at', { ascending: false })
      .limit(1),
  ]);
  const species = b.pets?.species;
  const list = (catalog || []).filter(
    (a) => a.plans.includes(b.plan) && (a.species === 'Chien et chat' || a.species.toLowerCase() === species)
  );
  const cur = Object.fromEntries((existing?.vals || []).map((v) => [v.id, v]));
  const prev = Object.fromEntries((previous?.[0]?.vals || []).map((v) => [v.id, v]));

  return (
    <>
      <p><Link href="/veto">← Mes bilans</Link></p>
      <h1>{b.pets?.name} · {b.profiles?.full_name}</h1>
      <p className="muted">
        {species}{b.pets?.breed ? `, ${b.pets.breed}` : ''}{b.pets?.birth_year ? `, né en ${b.pets.birth_year}` : ''}
        {b.pets?.weight_kg ? `, ${b.pets.weight_kg} kg` : ''} · {PLANS[b.plan]?.nom} · tube {b.tube_code} · {b.profiles?.phone || b.profiles?.email}
      </p>
      <Msg searchParams={searchParams} />
      <form action={saveResults}>
        <input type="hidden" name="booking_id" value={b.id} />
        <div className="card scroll">
          <table>
            <thead>
              <tr><th>Analyse</th><th>Organe</th><th>Valeur</th><th>Bilan précédent</th><th>Statut</th><th>Pistes (vous seul)</th></tr>
            </thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.id}>
                  <td><b>{a.name}</b></td>
                  <td>{a.organ}</td>
                  <td><input name={`v_${a.id}`} defaultValue={cur[a.id]?.value || ''} style={{ width: 130 }} /></td>
                  <td>{prev[a.id] ? `${prev[a.id].value} (${prev[a.id].status})` : '—'}</td>
                  <td>
                    <select name={`s_${a.id}`} defaultValue={cur[a.id]?.status || 'normal'} style={{ width: 120 }}>
                      <option value="normal">Normal</option>
                      <option value="haut">Haut</option>
                      <option value="bas">Bas</option>
                    </select>
                  </td>
                  <td className="muted">{a.vet_hints.join(' · ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid">
          <div className="card">
            <label htmlFor="extra">Habitudes en plus pour le client (une par ligne)</label>
            <textarea id="extra" name="extra" rows={4} />
            <p className="muted">Les habitudes et les aliments du catalogue sont ajoutés automatiquement selon les statuts.</p>
          </div>
          <div className="card">
            <label htmlFor="vet_notes">Notes privées (jamais montrées au client)</label>
            <textarea id="vet_notes" name="vet_notes" rows={4} defaultValue={existing?.vet_notes || ''} />
          </div>
        </div>
        {existing?.client_recos?.habits?.length > 0 && (
          <div className="card">
            <h3>Ce que le client verra (dernier enregistrement)</h3>
            <ul>{existing.client_recos.habits.map((h) => <li key={h}>{h}</li>)}</ul>
            {existing.client_recos.food_plus?.length > 0 && <p><b>À privilégier :</b> {existing.client_recos.food_plus.join(', ')}</p>}
            {existing.client_recos.food_minus?.length > 0 && <p><b>À éviter :</b> {existing.client_recos.food_minus.join(', ')}</p>}
          </div>
        )}
        <label className="check"><input type="checkbox" name="publish" /> Publier le rapport au client maintenant</label>
        <button className="btn dark">Enregistrer</button>
      </form>
    </>
  );
}
