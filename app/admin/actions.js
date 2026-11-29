'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { PLANS } from '@/lib/offres';

const SITE = process.env.NEXT_PUBLIC_SITE_URL;
const back = (path, msg, err = false) => redirect(`${path}?${err ? 'err' : 'msg'}=${encodeURIComponent(msg)}`);
const lines = (v) =>
  String(v || '')
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);

export async function createClinic(formData) {
  const { supabase } = await requireUser(['admin']);
  const name = String(formData.get('name') || '').trim();
  if (!name) back('/admin/cliniques', 'Indiquez le nom de la clinique.', true);
  const { error } = await supabase.from('clinics').insert({
    name,
    address: String(formData.get('address') || '').trim(),
    postal_code: String(formData.get('postal_code') || '').trim(),
    city: String(formData.get('city') || 'Paris').trim(),
    siret: String(formData.get('siret') || '').trim(),
  });
  if (error) back('/admin/cliniques', 'Création impossible.', true);
  revalidatePath('/admin/cliniques');
  back('/admin/cliniques', `${name} ajoutée. Invitez maintenant son vétérinaire.`);
}

export async function toggleClinic(formData) {
  const { supabase } = await requireUser(['admin']);
  await supabase.from('clinics').update({ active: formData.get('active') === 'true' }).eq('id', String(formData.get('clinic_id')));
  revalidatePath('/admin/cliniques');
  back('/admin/cliniques', 'Clinique mise à jour.');
}

// Crée le compte d'un vétérinaire ou d'un assistant, puis fabrique un lien
// pour qu'il choisisse son mot de passe. Lilou l'envoie elle-même (email, SMS...) :
// pas besoin de serveur d'email personnalisé dans Supabase.
export async function inviteMember(formData) {
  await requireUser(['admin']);
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const role = formData.get('role') === 'asv' ? 'asv' : 'veto';
  const clinicId = String(formData.get('clinic_id') || '');
  if (!email || !clinicId) back('/admin/cliniques', 'Indiquez la clinique et l’email.', true);
  const admin = createAdminClient();
  let userId = null;
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { full_name: String(formData.get('full_name') || '').trim() },
  });
  if (created?.user) userId = created.user.id;
  if (error) {
    const { data: existing } = await admin.from('profiles').select('id').eq('email', email).maybeSingle();
    if (!existing) back('/admin/cliniques', 'Création impossible : vérifiez l’email.', true);
    userId = existing.id;
  }
  await admin.from('profiles').update({ role }).eq('id', userId);
  await admin.from('clinic_members').upsert({ clinic_id: clinicId, user_id: userId, role }, { onConflict: 'clinic_id,user_id' });
  const { data: linkData } = await admin.auth.admin.generateLink({ type: 'recovery', email });
  const hashed = linkData?.properties?.hashed_token;
  const url = hashed ? `${SITE}/auth/confirm?token_hash=${hashed}&type=recovery&next=/nouveau-mot-de-passe` : '';
  revalidatePath('/admin/cliniques');
  redirect(
    `/admin/cliniques?msg=${encodeURIComponent(`Compte créé pour ${email}. Envoyez-lui le lien ci-dessous.`)}&link=${encodeURIComponent(url)}`
  );
}

export async function saveAnalysis(formData) {
  const { supabase } = await requireUser(['admin']);
  const id = String(formData.get('id') || '');
  const row = {
    name: String(formData.get('name') || '').trim(),
    organ: String(formData.get('organ') || 'Autre').trim(),
    species: String(formData.get('species') || 'Chien et chat'),
    plans: formData.getAll('plans').map(String),
    high: lines(formData.get('high')),
    low: lines(formData.get('low')),
    food_plus: lines(formData.get('food_plus')),
    food_minus: lines(formData.get('food_minus')),
    vet_hints: lines(formData.get('vet_hints')),
    updated_at: new Date().toISOString(),
  };
  if (!row.name || row.plans.length === 0) back('/admin/catalogue', 'Indiquez un nom et au moins un forfait.', true);
  const { error } = id
    ? await supabase.from('catalog').update(row).eq('id', id)
    : await supabase.from('catalog').insert(row);
  if (error) back('/admin/catalogue', 'Enregistrement impossible.', true);
  revalidatePath('/admin/catalogue');
  back('/admin/catalogue', `« ${row.name} » enregistrée.`);
}

export async function deleteAnalysis(formData) {
  const { supabase } = await requireUser(['admin']);
  if (formData.get('confirm') !== 'on') back('/admin/catalogue', 'Cochez « confirmer » pour supprimer.', true);
  await supabase.from('catalog').delete().eq('id', String(formData.get('id')));
  revalidatePath('/admin/catalogue');
  back('/admin/catalogue', 'Analyse supprimée.');
}

// Prix et honoraires, saisis en euros dans l'onglet « Prix »
export async function savePrices(formData) {
  const { supabase } = await requireUser(['admin']);
  const cents = (name) => {
    const raw = String(formData.get(name) || '').replace(/\s/g, '').replace('€', '').replace(',', '.');
    const n = Number(raw);
    return raw !== '' && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
  };
  const v = { once: {}, base: {}, second: {}, fees: { veto: {}, labo: {} } };
  for (const k of Object.keys(PLANS)) {
    v.once[k] = cents(`once_${k}`);
    v.base[k] = cents(`base_${k}`);
    v.second[k] = k === 'duo' ? cents('second_duo') : 0;
    v.fees.veto[k] = cents(`veto_${k}`);
    v.fees.labo[k] = cents(`labo_${k}`);
  }
  v.monthly = cents('monthly');
  const all = [v.monthly, ...Object.values(v.once), ...Object.values(v.base), ...Object.values(v.second), ...Object.values(v.fees.veto), ...Object.values(v.fees.labo)];
  if (all.some((x) => x === null)) back('/admin/prix', 'Un montant est vide ou mal écrit (exemple : 219 ou 6,67).', true);
  if ([v.monthly, ...Object.values(v.once), ...Object.values(v.base)].some((x) => x < 50))
    back('/admin/prix', 'Les prix payés par le client doivent être d’au moins 0,50 € (minimum de Stripe).', true);
  const { error } = await supabase
    .from('site_content')
    .upsert({ key: 'prices', value: v, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  if (error) back('/admin/prix', 'Enregistrement impossible. Avez-vous lancé migration-02-contenu.sql dans Supabase ?', true);
  revalidatePath('/');
  revalidatePath('/app/reserver');
  back('/admin/prix', 'Prix enregistrés : ils s’appliquent dès maintenant aux nouvelles réservations.');
}
