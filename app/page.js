import Link from 'next/link';
import Msg from '@/components/Msg';
import { createClient } from '@/lib/supabase/server';
import { eur, getPricing } from '@/lib/offres';
import { getContent, SECTION_LABELS } from '@/lib/content';
import { saveContent, moveSection, toggleSection } from '@/app/content-actions';

export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }) {
  const supabase = createClient();
  const c = await getContent(supabase);
  const pricing = await getPricing(supabase);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  let isAdmin = false;
  if (user) {
    const { data } = await supabase.from('profiles').select('role').eq('id', user.id).single();
    isAdmin = data?.role === 'admin';
  }
  if (isAdmin && searchParams?.edition === '1') return <EditHome c={c} searchParams={searchParams} />;
  return (
    <>
      <Msg searchParams={searchParams} />
      {isAdmin && (
        <p className="editbar">
          Vous êtes administrateur. <Link href="/?edition=1">Passer en mode édition</Link>
        </p>
      )}
      {c.sections.filter((s) => s.visible).map((s) => <Section key={s.id} id={s.id} c={c} pricing={pricing} />)}
    </>
  );
}

function Section({ id, c, pricing }) {
  if (id === 'hero')
    return (
      <section className="card" style={{ padding: 32 }}>
        <h1>{c.hero.titre}</h1>
        <p style={{ fontSize: 18, maxWidth: 640 }}>{c.hero.texte}</p>
        <Link href="/inscription" className="btn">{c.hero.bouton}</Link>
      </section>
    );
  if (id === 'etapes')
    return (
      <section>
        <h2>{c.etapes.titre}</h2>
        <div className="grid">
          {c.etapes.items.map((e, i) => (
            <div className="card" key={i}>
              <h3>{e.titre}</h3>
              <p className="muted">{e.texte}</p>
            </div>
          ))}
        </div>
      </section>
    );
  if (id === 'offres')
    return (
      <section>
        <h2>{c.offres.titre}</h2>
        <div className="grid">
          {Object.entries(pricing.plans).map(([k, p]) => (
            <div className="card" key={k}>
              <h3>{p.nom}</h3>
              <p className="muted">{p.bilan} + 12 mois de suivi</p>
              <p style={{ fontSize: 28, fontWeight: 700, margin: '8px 0' }}>{eur(p.once)}</p>
              <p className="muted">
                en une fois, ou {eur(p.base)}{p.second ? ` + ${eur(p.second)} au 2e bilan` : ''} puis {eur(pricing.monthly)}/mois pendant 12 mois ({eur(p.total)} au total)
              </p>
            </div>
          ))}
        </div>
        <p className="muted">{c.offres.note}</p>
      </section>
    );
  if (id === 'faq')
    return (
      <section>
        <h2>{c.faq.titre}</h2>
        <div className="card">
          {c.faq.items.map((f, i) => (
            <details key={i} style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
              <summary style={{ fontWeight: 700, cursor: 'pointer' }}>{f.q}</summary>
              <p className="muted">{f.r}</p>
            </details>
          ))}
        </div>
      </section>
    );
  return null;
}

// ---------- Mode édition (administrateurs seulement) ----------
const F = 'contentform';
const Field = ({ name, label, value, area }) => (
  <>
    <label htmlFor={name}>{label}</label>
    {area ? (
      <textarea id={name} name={name} form={F} rows={3} defaultValue={value || ''} />
    ) : (
      <input id={name} name={name} form={F} defaultValue={value || ''} />
    )}
  </>
);

function Fields({ id, c }) {
  if (id === 'hero')
    return (
      <>
        <Field name="hero.titre" label="Titre" value={c.hero.titre} />
        <Field name="hero.texte" label="Texte" value={c.hero.texte} area />
        <Field name="hero.bouton" label="Texte du bouton" value={c.hero.bouton} />
      </>
    );
  if (id === 'etapes') {
    const items = [...c.etapes.items, { titre: '', texte: '' }];
    return (
      <>
        <Field name="etapes.titre" label="Titre du bloc" value={c.etapes.titre} />
        {items.map((e, i) => (
          <div key={i} className="subedit">
            <Field name={`etapes.${i}.titre`} label={i < c.etapes.items.length ? `Étape ${i + 1} : titre` : 'Nouvelle étape : titre'} value={e.titre} />
            <Field name={`etapes.${i}.texte`} label="Texte" value={e.texte} area />
          </div>
        ))}
        <p className="muted">Pour supprimer une étape, videz son titre et son texte.</p>
      </>
    );
  }
  if (id === 'offres')
    return (
      <>
        <Field name="offres.titre" label="Titre du bloc" value={c.offres.titre} />
        <Field name="offres.note" label="Texte sous les forfaits" value={c.offres.note} area />
        <p className="muted">Les prix se changent dans le tableau de bord, onglet « Prix ».</p>
      </>
    );
  if (id === 'faq') {
    const items = [...c.faq.items, { q: '', r: '' }, { q: '', r: '' }];
    return (
      <>
        <Field name="faq.titre" label="Titre du bloc" value={c.faq.titre} />
        {items.map((f, i) => (
          <div key={i} className="subedit">
            <Field name={`faq.${i}.q`} label={i < c.faq.items.length ? `Question ${i + 1}` : 'Nouvelle question'} value={f.q} />
            <Field name={`faq.${i}.r`} label="Réponse" value={f.r} area />
          </div>
        ))}
        <p className="muted">Pour supprimer une question, videz-la. Ces questions s’affichent aussi dans « Mon compte » des clients.</p>
      </>
    );
  }
  return null;
}

function EditHome({ c, searchParams }) {
  return (
    <>
      <div className="editbar sticky">
        <span><b>Mode édition</b> · modifiez les textes, puis enregistrez. Les flèches déplacent les blocs.</span>
        <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button form={F} className="btn dark small">Enregistrer les textes</button>
          <Link href="/" className="btn ghost small">Voir le site</Link>
        </span>
      </div>
      <Msg searchParams={searchParams} />
      <form id={F} action={saveContent} />
      {c.sections.map((s, i) => (
        <div className="card edit" key={s.id} style={{ opacity: s.visible ? 1 : 0.6 }}>
          <div className="row" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0 }}>{i + 1}. {SECTION_LABELS[s.id]}{s.visible ? '' : ' · masqué'}</h3>
            <span style={{ display: 'flex', gap: 6 }}>
              <form action={moveSection}>
                <input type="hidden" name="id" value={s.id} />
                <input type="hidden" name="dir" value="up" />
                <button className="btn ghost small" disabled={i === 0} aria-label="Monter ce bloc">↑ Monter</button>
              </form>
              <form action={moveSection}>
                <input type="hidden" name="id" value={s.id} />
                <input type="hidden" name="dir" value="down" />
                <button className="btn ghost small" disabled={i === c.sections.length - 1} aria-label="Descendre ce bloc">↓ Descendre</button>
              </form>
              <form action={toggleSection}>
                <input type="hidden" name="id" value={s.id} />
                <button className="btn ghost small">{s.visible ? 'Masquer' : 'Afficher'}</button>
              </form>
            </span>
          </div>
          <Fields id={s.id} c={c} />
        </div>
      ))}
      <div className="card edit">
        <h3 style={{ margin: 0 }}>Textes de l’espace client</h3>
        <Field name="infos.jeune" label="Consigne de jeûne (affichée avant chaque rendez-vous)" value={c.infos.jeune} area />
        <Field name="infos.contact" label="Contact (en bas de « Mon compte »)" value={c.infos.contact} area />
      </div>
      <button form={F} className="btn dark">Enregistrer les textes</button>
      <p className="muted">Enregistrez vos textes avant de déplacer ou masquer un bloc : un déplacement recharge la page.</p>
    </>
  );
}
