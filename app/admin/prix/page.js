import Msg from '@/components/Msg';
import AdminTabs from '@/components/AdminTabs';
import { requireUser } from '@/lib/auth';
import { eur, getPricing } from '@/lib/offres';
import { savePrices } from '../actions';

export const dynamic = 'force-dynamic';

const euros = (cents) => (cents / 100).toFixed(2).replace('.', ',');

export default async function Prix({ searchParams }) {
  const { supabase } = await requireUser(['admin']);
  const { plans, monthly, fees } = await getPricing(supabase);
  const keys = Object.keys(plans);
  const Cell = ({ name, value }) => (
    <td className="n">
      <input name={name} defaultValue={euros(value)} inputMode="decimal" style={{ width: 110, textAlign: 'right' }} aria-label={name} /> €
    </td>
  );
  return (
    <>
      <AdminTabs />
      <h1>Prix et honoraires</h1>
      <Msg searchParams={searchParams} />
      <form action={savePrices}>
        <div className="card scroll">
          <h3>Ce que paie le client (TTC)</h3>
          <table>
            <thead>
              <tr><th></th>{keys.map((k) => <th className="n" key={k}>{plans[k].nom}</th>)}</tr>
            </thead>
            <tbody>
              <tr><td>Prix en une fois</td>{keys.map((k) => <Cell key={k} name={`once_${k}`} value={plans[k].once} />)}</tr>
              <tr><td>En deux temps : payé à la réservation</td>{keys.map((k) => <Cell key={k} name={`base_${k}`} value={plans[k].base} />)}</tr>
              <tr>
                <td>En deux temps : payé au 2e bilan</td>
                {keys.map((k) => (k === 'duo' ? <Cell key={k} name="second_duo" value={plans[k].second} /> : <td key={k} className="n muted">—</td>))}
              </tr>
              <tr><td><b>Total en deux temps</b> (calculé)</td>{keys.map((k) => <td className="n" key={k}><b>{eur(plans[k].total)}</b></td>)}</tr>
            </tbody>
          </table>
          <label htmlFor="monthly">Mensualité du suivi (payée 12 fois, pour tous les forfaits)</label>
          <input id="monthly" name="monthly" defaultValue={euros(monthly)} inputMode="decimal" style={{ width: 140 }} /> €
          <p className="muted">Le total en deux temps = réservation + 2e bilan + 12 mensualités. Il se met à jour quand vous enregistrez.</p>
        </div>
        <div className="card scroll">
          <h3>Ce que Lilou verse, par bilan réalisé (HT)</h3>
          <table>
            <thead>
              <tr><th></th>{keys.map((k) => <th className="n" key={k}>{plans[k].nom}</th>)}</tr>
            </thead>
            <tbody>
              <tr><td>Honoraire du vétérinaire</td>{keys.map((k) => <Cell key={k} name={`veto_${k}`} value={fees.veto[k]} />)}</tr>
              <tr><td>Analyses du labo</td>{keys.map((k) => <Cell key={k} name={`labo_${k}`} value={fees.labo[k]} />)}</tr>
            </tbody>
          </table>
          <p className="muted">Pour le Duo, ces montants sont versés à chacun des deux bilans. L’honoraire doit correspondre au contrat signé par les cliniques.</p>
        </div>
        <div className="note">
          Les nouveaux prix s’appliquent tout de suite aux <b>nouvelles</b> réservations, sur tout le site et au paiement Stripe.
          Les clients qui ont déjà payé gardent leur prix, et les mensualités déjà en cours ne changent pas.
        </div>
        <button className="btn dark">Enregistrer les prix</button>
      </form>
    </>
  );
}
