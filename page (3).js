import Link from 'next/link';
import Msg from '@/components/Msg';
import AdminTabs from '@/components/AdminTabs';
import { requireUser } from '@/lib/auth';
import { PLANS } from '@/lib/offres';
import { saveAnalysis, deleteAnalysis } from '../actions';

export const dynamic = 'force-dynamic';

const FIELDS = [
  ['high', 'Habitudes si la valeur est haute'],
  ['low', 'Habitudes si la valeur est basse'],
  ['food_plus', 'Aliments à privilégier'],
  ['food_minus', 'Aliments à éviter'],
  ['vet_hints', 'Pistes pour le véto (non visibles par le client)'],
];

export default async function Catalogue({ searchParams }) {
  const { supabase } = await requireUser(['admin']);
  const { data: list } = await supabase.from('catalog').select('*').order('organ').order('name');
  const edit = (list || []).find((a) => a.id === searchParams?.edit);
  const f = edit || { name: '', organ: '', species: 'Chien et chat', plans: ['essentiel', 'complet', 'duo'], high: [], low: [], food_plus: [], food_minus: [], vet_hints: [] };
  return (
    <>
      <AdminTabs />
      <h1>Analyses et recommandations</h1>
      <Msg searchParams={searchParams} />
      <div className="grid" style={{ alignItems: 'start' }}>
        <div className="card">
          {(list || []).map((a) => (
            <div className="row" key={a.id} style={{ flexWrap: 'wrap' }}>
              <span>
                <b>{a.name}</b> <span className="muted">· {a.organ} · {a.species} · {a.plans.map((p) => PLANS[p]?.nom.replace('Lilou ', '')).join(', ')}</span>
                <div className="muted">
                  {a.high.length + a.low.length} habitudes · {a.food_plus.length} aliments conseillés · {a.food_minus.length} à éviter · {a.vet_hints.length} pistes véto
                </div>
              </span>
              <span style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <Link href={`/admin/catalogue?edit=${a.id}`}>Modifier</Link>
                <form action={deleteAnalysis} style={{ display: 'flex', alignItems: 'center' }}>
                  <input type="hidden" name="id" value={a.id} />
                  <label className="check" style={{ margin: 0, fontSize: 14 }}><input type="checkbox" name="confirm" /> confirmer</label>
                  <button className="link">Supprimer</button>
                </form>
              </span>
            </div>
          ))}
          <p className="muted">Chaque modification doit être validée par le vétérinaire référent avant d’être utilisée.</p>
        </div>
        <form action={saveAnalysis} className="card" key={f.id || 'new'}>
          <h3>{edit ? `Modifier : ${edit.name}` : 'Nouvelle analyse'}</h3>
          {edit && <input type="hidden" name="id" value={edit.id} />}
          <label htmlFor="name">Nom</label>
          <input id="name" name="name" defaultValue={f.name} required />
          <label htmlFor="organ">Organe ou thème</label>
          <input id="organ" name="organ" defaultValue={f.organ} placeholder="Reins" />
          <label htmlFor="species">Espèce</label>
          <select id="species" name="species" defaultValue={f.species}>
            <option>Chien et chat</option>
            <option>Chien</option>
            <option>Chat</option>
          </select>
          <p style={{ fontWeight: 700, margin: '12px 0 4px' }}>Forfaits</p>
          {Object.entries(PLANS).map(([k, p]) => (
            <label className="check" key={k}><input type="checkbox" name="plans" value={k} defaultChecked={f.plans.includes(k)} /> {p.nom}</label>
          ))}
          {FIELDS.map(([k, l]) => (
            <div key={k}>
              <label htmlFor={k}>{l}</label>
              <textarea id={k} name={k} rows={3} defaultValue={f[k].join('\n')} placeholder="Une recommandation par ligne" />
            </div>
          ))}
          <button className="btn dark">{edit ? 'Enregistrer' : 'Ajouter au catalogue'}</button>
          {edit && <p><Link href="/admin/catalogue">Nouvelle analyse</Link></p>}
        </form>
      </div>
    </>
  );
}
