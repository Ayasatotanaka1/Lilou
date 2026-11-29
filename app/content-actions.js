'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
import { getContent } from '@/lib/content';

const EDIT = '/?edition=1';
const back = (msg, err = false) => redirect(`${EDIT}&${err ? 'err' : 'msg'}=${encodeURIComponent(msg)}`);

async function save(supabase, value) {
  const { error } = await supabase
    .from('site_content')
    .upsert({ key: 'site', value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  revalidatePath('/');
  revalidatePath('/app');
  revalidatePath('/app/compte');
  return error;
}

export async function saveContent(formData) {
  const { supabase } = await requireUser(['admin']);
  const g = (k) => String(formData.get(k) ?? '').trim();
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const cur = await getContent(supabase);
  const next = {
    ...cur,
    hero: { titre: g('hero.titre'), texte: g('hero.texte'), bouton: g('hero.bouton') },
    etapes: {
      titre: g('etapes.titre'),
      items: range(8)
        .map((i) => ({ titre: g(`etapes.${i}.titre`), texte: g(`etapes.${i}.texte`) }))
        .filter((x) => x.titre || x.texte),
    },
    offres: { titre: g('offres.titre'), note: g('offres.note') },
    faq: {
      titre: g('faq.titre'),
      items: range(20)
        .map((i) => ({ q: g(`faq.${i}.q`), r: g(`faq.${i}.r`) }))
        .filter((x) => x.q && x.r),
    },
    infos: { jeune: g('infos.jeune'), contact: g('infos.contact') },
  };
  const error = await save(supabase, next);
  if (error) back('Enregistrement impossible. Avez-vous lancé le fichier migration-02-contenu.sql dans Supabase ?', true);
  back('Textes enregistrés : ils sont en ligne.');
}

export async function moveSection(formData) {
  const { supabase } = await requireUser(['admin']);
  const id = String(formData.get('id'));
  const dir = formData.get('dir') === 'up' ? -1 : 1;
  const cur = await getContent(supabase);
  const list = [...cur.sections];
  const i = list.findIndex((s) => s.id === id);
  const j = i + dir;
  if (i >= 0 && j >= 0 && j < list.length) [list[i], list[j]] = [list[j], list[i]];
  const error = await save(supabase, { ...cur, sections: list });
  if (error) back('Déplacement impossible.', true);
  back('Bloc déplacé.');
}

export async function toggleSection(formData) {
  const { supabase } = await requireUser(['admin']);
  const id = String(formData.get('id'));
  const cur = await getContent(supabase);
  const sections = cur.sections.map((s) => (s.id === id ? { ...s, visible: !s.visible } : s));
  const error = await save(supabase, { ...cur, sections });
  if (error) back('Modification impossible.', true);
  back('Bloc mis à jour.');
}
