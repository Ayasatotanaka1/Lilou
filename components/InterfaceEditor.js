import Link from 'next/link';
import { INTERFACE_FIELDS } from '@/lib/content';
import { saveInterfaceTexts } from '@/app/content-actions';

// Formulaire du mode édition, affiché en haut de l'espace client ou véto pour un admin.
export default function InterfaceEditor({ group, content, path }) {
  const fields = INTERFACE_FIELDS[group];
  return (
    <form action={saveInterfaceTexts} className="card edit">
      <input type="hidden" name="group" value={group} />
      <input type="hidden" name="path" value={path} />
      <div className="editbar">
        <b>Mode édition · textes de l’espace {group === 'client' ? 'client' : 'vétérinaire'}</b>
        <Link href={path}>Fermer l’édition</Link>
      </div>
      {fields.map(([k, label, long]) => (
        <div key={k}>
          <label htmlFor={`f_${k}`}>{label}</label>
          {long ? (
            <textarea id={`f_${k}`} name={k} rows={2} defaultValue={content[group][k]} />
          ) : (
            <input id={`f_${k}`} name={k} defaultValue={content[group][k]} />
          )}
        </div>
      ))}
      {group === 'client' && (
        <>
          <label htmlFor="f_jeune">Consigne « à jeun » avant le rendez-vous</label>
          <textarea id="f_jeune" name="infos.jeune" rows={2} defaultValue={content.infos.jeune} />
          <p className="muted">Les questions fréquentes de la page « Mon compte » se modifient dans « Modifier le site ».</p>
        </>
      )}
      <button className="btn">Enregistrer les textes</button>
    </form>
  );
}
