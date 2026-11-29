'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';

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

// Invite un vétérinaire ou un assistant : il reçoit un email pour choisir son mot de passe
export async function inviteMember(formData) {
  await requireUser(['admin']);
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const role = formData.get('role') === 'asv' ? 'asv' : 'veto';
  const clinicId = String(formData.get('clinic_id') || '');
  if (!email || !clinicId) back('/admin/cliniques', 'Indiquez la clinique et l’email.', true);
  const admin = createAdminClient();
  let userId = null;
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: String(formData.get('full_name') || '').trim() },
    redirectTo: `${SITE}/nouveau-mot-de-passe`,
  });
  if (data?.user) userId = data.user.id;
  if (error) {
    const { data: existing } = await admin.from('profiles').select('id').eq('email', email).maybeSingle();
    if (!existing) back('/admin/cliniques', 'Invitation impossible : vérifiez l’email.', true);
    userId = existing.id;
  }
  await admin.from('profiles').update({ role }).eq('id', userId);
  await admin.from('clinic_members').upsert({ clinic_id: clinicId, user_id: userId, role }, { onConflict: 'clinic_id,user_id' });
  revalidatePath('/admin/cliniques');
  back('/admin/cliniques', `Invitation envoyée à ${email}.`);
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
