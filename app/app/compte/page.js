import Link from 'next/link';
import Msg from '@/components/Msg';
import { requireUser } from '@/lib/auth';
import { eur } from '@/lib/offres';
import { updateProfile, markDeceased, deleteAccount } from '../actions';
import { getContent } from '@/lib/content';

export const dynamic = 'force-dynamic';

export default async function Compte({ searchParams }) {
  const { supabase, user, profile } = await requireUser(['client', 'admin']);
  const content = await getContent(supabase);
  const [{ data: pets }, { data: payments }] = await Promise.all([
    supabase.from('pets').select('*').eq('owner_id', user.id).order('created_at'),
    supabase.from('payments').select('*').eq('client_id', user.id).order('created_at', { ascending: false }),
  ]);
  return (
    <>
      <div className="tabs">
        <Link href="/app">Accueil</Link>
        <Link href="/app/reserver">Réserver un bilan</Link>
        <Link href="/app/compte">Mon compte</Link>
      </div>
      <h1>Mon compte</h1>
      <Msg searchParams={searchParams} />
      <div className="grid">
        <form action={updateProfile} className="card">
          <h3>Mes informations</h3>
          <p className="muted">{user.email}</p>
          <label htmlFor="full_name">Prénom et nom</label>
          <input id="full_name" name="full_name" defaultValue={profile?.full_name || ''} />
          <label htmlFor="phone">Téléphone</label>
          <input id="phone" name="phone" type="tel" defaultValue={profile?.phone || ''} />
          <label htmlFor="postal_code">Code postal</label>
          <input id="postal_code" name="postal_code" defaultValue={profile?.postal_code || ''} />
          <label className="check"><input type="checkbox" name="marketing" defaultChecked={profile?.marketing_ok} /> Recevoir les conseils et offres de Lilou</label>
          <button className="btn">Enregistrer</button>
          <p><Link href="/mot-de-passe-oublie">Changer mon mot de passe</Link></p>
        </form>
        <div className="card">
          <h3>Mes paiements</h3>
          {(payments || []).length === 0 && <p className="muted">Aucun paiement.</p>}
          {(payments || []).map((p) => (
            <div className="row" key={p.id}>
              <span>{new Date(p.created_at).toLocaleDateString('fr-FR')} · {p.kind === 'mensualite' ? 'Mensualité' : p.kind === 'remboursement' ? 'Remboursement' : 'Forfait'}</span>
              <b>{eur(p.amount_cents)}</b>
            </div>
          ))}
          <p className="muted">Vos factures sont envoyées par email après chaque paiement. Elles servent aussi d’attestation pour votre assurance.</p>
        </div>
      </div>
      <div className="grid">
        <div className="card">
          <h3>Mes données</h3>
          <p className="muted">Vous pouvez télécharger toutes les données que Lilou conserve sur vous.</p>
          <a className="btn ghost" href="/api/mes-donnees">Télécharger mes données</a>
          <form action={deleteAccount} style={{ marginTop: 16 }}>
            <label className="check"><input type="checkbox" name="confirm" /> Je veux supprimer définitivement mon compte</label>
            <button className="btn ghost">Supprimer mon compte</button>
          </form>
        </div>
        <div className="card">
          <h3>Signaler le décès d’un animal</h3>
          <p className="muted">Les rappels, les conseils et les mensualités s’arrêtent immédiatement.</p>
          {(pets || []).filter((p) => !p.deceased).length === 0 ? (
            <p className="muted">Aucun animal concerné.</p>
          ) : (
            <form action={markDeceased}>
              <label htmlFor="pet_id">Animal</label>
              <select id="pet_id" name="pet_id">
                {(pets || []).filter((p) => !p.deceased).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <label className="check"><input type="checkbox" name="confirm" /> Je confirme</label>
              <button className="btn ghost">Confirmer</button>
            </form>
          )}
        </div>
      </div>
      <div className="card">
        <h3>Aide</h3>
        {content.faq.items.map((f, i) => (
          <p key={i}><b>{f.q}</b> {f.r}</p>
        ))}
        <p className="muted">{content.infos.contact}</p>
      </div>
    </>
  );
}
