import Msg from '@/components/Msg';
import VetTabs from '@/components/VetTabs';
import { requireUser } from '@/lib/auth';
import { signContract, markOrdre } from '../actions';

export const dynamic = 'force-dynamic';

const CLAUSES = [
  'Lilou fixe le prix public du forfait, identique dans toutes les cliniques partenaires.',
  'Honoraire fixe par acte réalisé (prélèvement et validation du rapport) : 25 € HT pour un bilan Essentiel ou Duo, 30 € HT pour un Complet. Aucune commission sur les ventes.',
  'Paiement le 10 du mois suivant, sur une facture émise par Lilou au nom de la clinique (mandat d’autofacturation).',
  'Le vétérinaire reste libre de ses diagnostics et prescriptions (clause d’indépendance professionnelle).',
  'Le vétérinaire ouvre librement ses créneaux Lilou.',
  'Résiliation à tout moment avec un mois de préavis.',
  'Le contrat est transmis par le vétérinaire au conseil régional de l’Ordre des vétérinaires.',
];

export default async function Contrat({ searchParams }) {
  const { supabase, user, profile } = await requireUser(['veto', 'asv', 'admin'], { view: true });
  const { data: memberships } = await supabase
    .from('clinic_members')
    .select('clinic_id, role, clinics(name, siret)')
    .eq('user_id', user.id);
  const ids = (memberships || []).map((m) => m.clinic_id);
  const { data: contracts } = ids.length ? await supabase.from('contracts').select('*').in('clinic_id', ids) : { data: [] };

  return (
    <>
      <VetTabs />
      <h1>Contrat partenaire Lilou</h1>
      <Msg searchParams={searchParams} />
      <div className="card">
        <h3>Ce que dit le contrat</h3>
        <ul>{CLAUSES.map((c) => <li key={c}>{c}</li>)}</ul>
        <p className="muted">Résumé. Le texte complet (version v1) doit être rédigé par votre juriste et validé avant l’ouverture.</p>
      </div>
      {(memberships || []).map((m) => {
        const c = (contracts || []).find((x) => x.clinic_id === m.clinic_id);
        return (
          <div className="card" key={m.clinic_id}>
            <h3>{m.clinics?.name}</h3>
            {c ? (
              <>
                <p><span className="chip">Signé le {new Date(c.signed_at).toLocaleDateString('fr-FR')} par {c.signer_name}</span></p>
                <p className="muted">IBAN se terminant par {c.iban.slice(-4)}</p>
                {c.sent_to_ordre ? (
                  <p><span className="chip">Transmis à l’Ordre</span></p>
                ) : (
                  <form action={markOrdre}>
                    <input type="hidden" name="contract_id" value={c.id} />
                    <button className="btn ghost">J’ai transmis le contrat à l’Ordre</button>
                  </form>
                )}
              </>
            ) : profile?.role === 'asv' ? (
              <p className="muted">Le contrat doit être signé par un vétérinaire de la clinique.</p>
            ) : (
              <form action={signContract} className="form">
                <input type="hidden" name="clinic_id" value={m.clinic_id} />
                <label htmlFor={`iban-${m.clinic_id}`}>IBAN de la clinique</label>
                <input id={`iban-${m.clinic_id}`} name="iban" placeholder="FR76 …" required />
                <label htmlFor={`name-${m.clinic_id}`}>Nom du signataire</label>
                <input id={`name-${m.clinic_id}`} name="signer_name" defaultValue={profile?.full_name || ''} required />
                <label className="check"><input type="checkbox" name="read" required /> J’ai lu le contrat partenaire et le mandat d’autofacturation, et je les accepte</label>
                <button className="btn dark">Signer</button>
                <p className="muted">Pour une signature à valeur légale renforcée, branchez ensuite un service comme Yousign (voir README).</p>
              </form>
            )}
          </div>
        );
      })}
    </>
  );
}
