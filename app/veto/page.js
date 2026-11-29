import Link from 'next/link';
import Msg from '@/components/Msg';
import VetTabs from '@/components/VetTabs';
import { requireUser } from '@/lib/auth';
import { PLANS, eur, dateFr, getPricing } from '@/lib/offres';
import { markSampled } from './actions';
import { getContent } from '@/lib/content';
import InterfaceEditor from '@/components/InterfaceEditor';

export const dynamic = 'force-dynamic';

export default async function EspaceVeto({ searchParams }) {
  const { supabase, user, profile, viewer } = await requireUser(['veto', 'asv', 'admin'], { view: true });
  const content = await getContent(supabase);
  const canEdit = (viewer || profile).role === 'admin';
  const editor = canEdit && searchParams?.edition === '1' ? <InterfaceEditor group="veto" content={content} path="/veto" /> : null;
  const { data: memberships } = await supabase.from('clinic_members').select('clinic_id, role, clinics(name)').eq('user_id', user.id);
  const clinicIds = (memberships || []).map((m) => m.clinic_id);
  if (clinicIds.length === 0)
    return (
      <>
        {editor}
        {canEdit && !viewer && (
          <p className="note">Vous êtes admin : pour voir l’espace d’un vétérinaire, passez par <Link href="/admin/apercu">Admin › Aperçu client et véto</Link>.</p>
        )}
        <p className="card">{content.veto.sans_clinique}</p>
      </>
    );

  const [{ data: contracts }, { data: bookings }] = await Promise.all([
    supabase.from('contracts').select('clinic_id').in('clinic_id', clinicIds),
    supabase
      .from('bookings')
      .select('*, pets(name, species, breed, birth_year), profiles(full_name, phone), slots(starts_at)')
      .in('clinic_id', clinicIds)
      .in('status', ['paid', 'sampled', 'validated'])
      .order('created_at', { ascending: false })
      .limit(200),
  ]);
  const unsigned = (memberships || []).filter((m) => !(contracts || []).some((c) => c.clinic_id === m.clinic_id));
  const isVet = profile?.role !== 'asv';
  const upcoming = (bookings || []).filter((b) => b.status === 'paid').sort((a, b) => a.slots.starts_at.localeCompare(b.slots.starts_at));
  const toValidate = (bookings || []).filter((b) => b.status === 'sampled');
  const month = new Date().toISOString().slice(0, 7);
  const doneThisMonth = (bookings || []).filter((b) => b.status === 'validated' && (b.validated_at || '').startsWith(month));
  const { fees } = await getPricing(supabase);
  const owed = doneThisMonth.reduce((s, b) => s + fees.veto[b.plan], 0);
  const who = (b) => `${b.pets?.name} · ${b.profiles?.full_name || 'client'}`;

  return (
    <>
      {editor}
      <VetTabs />
      <h1>{content.veto.titre}</h1>
      {content.veto.intro && <div className="note">{content.veto.intro}</div>}
      <Msg searchParams={searchParams} />
      {unsigned.length > 0 && (
        <div className="note">
          <b>Contrat à signer</b> pour {unsigned.map((m) => m.clinics?.name).join(', ')}. <Link href="/veto/contrat">Signer maintenant</Link>
        </div>
      )}
      <div className="kpis">
        <div className="kpi"><span className="muted">Rendez-vous à venir</span><b>{upcoming.length}</b></div>
        <div className="kpi"><span className="muted">Bilans à valider</span><b>{toValidate.length}</b></div>
        <div className="kpi"><span className="muted">Validés ce mois-ci</span><b>{doneThisMonth.length}</b></div>
        <div className="kpi"><span className="muted">À recevoir le 10 du mois prochain</span><b>{eur(owed)} HT</b></div>
      </div>

      <div className="card">
        <h3>{content.veto.rdv_titre}</h3>
        {upcoming.length === 0 && <p className="muted">Aucun rendez-vous.</p>}
        {upcoming.map((b) => (
          <div className="row" key={b.id} style={{ flexWrap: 'wrap' }}>
            <span>
              <b>{dateFr(b.slots.starts_at)}</b> · {who(b)} · {PLANS[b.plan]?.nom}
              <div className="muted">{b.pets?.species}{b.pets?.breed ? `, ${b.pets.breed}` : ''}{b.profiles?.phone ? ` · ${b.profiles.phone}` : ''}</div>
            </span>
            <form action={markSampled} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="hidden" name="booking_id" value={b.id} />
              <input name="tube_code" placeholder="Code du tube" style={{ width: 150 }} required />
              <button className="btn small" style={{ marginTop: 0 }}>Prélevé</button>
            </form>
          </div>
        ))}
      </div>

      {isVet && (
        <div className="card">
          <h3>{content.veto.valider_titre}</h3>
          {toValidate.length === 0 && <p className="muted">Rien à valider.</p>}
          {toValidate.map((b) => (
            <div className="row" key={b.id}>
              <span>{who(b)} · tube {b.tube_code}</span>
              <Link href={`/veto/bilan/${b.id}`}>Saisir et valider</Link>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
