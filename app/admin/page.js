import Msg from '@/components/Msg';
import AdminTabs from '@/components/AdminTabs';
import { requireUser } from '@/lib/auth';
import { createClinic, inviteMember, toggleClinic } from '../actions';

export const dynamic = 'force-dynamic';

export default async function Cliniques({ searchParams }) {
  const { supabase } = await requireUser(['admin']);
  const month = new Date().toISOString().slice(0, 7);
  const [{ data: clinics }, { data: members }, { data: contracts }, { data: bookings }] = await Promise.all([
    supabase.from('clinics').select('*').order('name'),
    supabase.from('clinic_members').select('clinic_id, role, profiles(full_name, email)'),
    supabase.from('contracts').select('clinic_id, signed_at, sent_to_ordre'),
    supabase.from('bookings').select('clinic_id, status, validated_at').eq('status', 'validated').gte('validated_at', `${month}-01`),
  ]);
  return (
    <>
      <AdminTabs />
      <h1>Cliniques et vétérinaires</h1>
      <Msg searchParams={searchParams} />
      <div className="card scroll">
        <table>
          <thead>
            <tr><th>Clinique</th><th>Équipe</th><th>Contrat</th><th className="n">Bilans ce mois</th><th></th></tr>
          </thead>
          <tbody>
            {(clinics || []).map((c) => {
              const ct = (contracts || []).find((x) => x.clinic_id === c.id);
              const n = (bookings || []).filter((b) => b.clinic_id === c.id).length;
              return (
                <tr key={c.id}>
                  <td><b>{c.name}</b><div className="muted">{c.address} {c.postal_code}{c.active ? '' : ' · désactivée'}</div></td>
                  <td>
                    {(members || []).filter((m) => m.clinic_id === c.id).map((m) => (
                      <div key={m.profiles?.email}>{m.profiles?.full_name || m.profiles?.email} <span className="muted">({m.role})</span></div>
                    ))}
                  </td>
                  <td>
                    {ct ? (
                      <span className="chip">Signé{ct.sent_to_ordre ? ' · transmis à l’Ordre' : ''}</span>
                    ) : (
                      <span className="chip warn">En attente</span>
                    )}
                  </td>
                  <td className="n"><span className={`chip ${n >= 5 ? '' : 'warn'}`}>{n}</span></td>
                  <td>
                    <form action={toggleClinic}>
                      <input type="hidden" name="clinic_id" value={c.id} />
                      <input type="hidden" name="active" value={c.active ? 'false' : 'true'} />
                      <button className="link">{c.active ? 'Désactiver' : 'Réactiver'}</button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {(clinics || []).length === 0 && <p className="muted">Aucune clinique : ajoutez la première ci-dessous.</p>}
      </div>
      <div className="grid">
        <form action={createClinic} className="card">
          <h3>Ajouter une clinique</h3>
          <label htmlFor="name">Nom</label>
          <input id="name" name="name" required />
          <label htmlFor="address">Adresse</label>
          <input id="address" name="address" />
          <label htmlFor="postal_code">Code postal</label>
          <input id="postal_code" name="postal_code" />
          <label htmlFor="city">Ville</label>
          <input id="city" name="city" defaultValue="Paris" />
          <label htmlFor="siret">SIRET</label>
          <input id="siret" name="siret" />
          <button className="btn">Ajouter</button>
        </form>
        <form action={inviteMember} className="card">
          <h3>Inviter un vétérinaire ou un assistant</h3>
          <label htmlFor="clinic_id">Clinique</label>
          <select id="clinic_id" name="clinic_id" required>
            {(clinics || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <label htmlFor="full_name">Nom</label>
          <input id="full_name" name="full_name" placeholder="Dr Prénom Nom" />
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required />
          <label htmlFor="role">Rôle</label>
          <select id="role" name="role">
            <option value="veto">Vétérinaire (valide les bilans, signe le contrat)</option>
            <option value="asv">Assistant (agenda et tubes, sans accès aux résultats)</option>
          </select>
          <button className="btn">Envoyer l’invitation</button>
          <p className="muted">La personne reçoit un email pour choisir son mot de passe, puis signe le contrat en ligne.</p>
        </form>
      </div>
    </>
  );
}
