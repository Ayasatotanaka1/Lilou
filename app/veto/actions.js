'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
import { parisToISO } from '@/lib/time';

const back = (path, msg, err = false) => redirect(`${path}?${err ? 'err' : 'msg'}=${encodeURIComponent(msg)}`);

export async function markSampled(formData) {
  const { supabase } = await requireUser(['veto', 'asv', 'admin']);
  const tube = String(formData.get('tube_code') || '').trim();
  if (!tube) back('/veto', 'Indiquez le code du tube (QR code).', true);
  const { error } = await supabase
    .from('bookings')
    .update({ status: 'sampled', tube_code: tube })
    .eq('id', String(formData.get('booking_id')))
    .eq('status', 'paid');
  if (error) back('/veto', 'Enregistrement impossible.', true);
  revalidatePath('/veto');
  back('/veto', 'Prélèvement enregistré.');
}

const GENERIC = ['Garder une activité quotidienne adaptée à son âge', 'Peser votre animal une fois par mois', 'Eau fraîche toujours disponible'];

export async function saveResults(formData) {
  const { supabase } = await requireUser(['veto', 'admin']);
  const bookingId = String(formData.get('booking_id'));
  const path = `/veto/bilan/${bookingId}`;
  const { data: b } = await supabase.from('bookings').select('id, plan, status, pets(species)').eq('id', bookingId).single();
  if (!b) back('/veto', 'Bilan introuvable.', true);
  const { data: catalog } = await supabase.from('catalog').select('*');

  const vals = [];
  const habits = new Set();
  const plus = new Set();
  const minus = new Set();
  for (const a of catalog || []) {
    const value = String(formData.get(`v_${a.id}`) || '').trim();
    const status = String(formData.get(`s_${a.id}`) || 'normal');
    if (!value) continue;
    vals.push({ id: a.id, name: a.name, organ: a.organ, value, status });
    if (status === 'haut') a.high.forEach((x) => habits.add(x));
    if (status === 'bas') a.low.forEach((x) => habits.add(x));
    if (status !== 'normal') {
      a.food_plus.forEach((x) => plus.add(x));
      a.food_minus.forEach((x) => minus.add(x));
    }
  }
  if (vals.length === 0) back(path, 'Saisissez au moins une valeur.', true);
  String(formData.get('extra') || '')
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean)
    .forEach((x) => habits.add(x));
  if (habits.size === 0) GENERIC.forEach((x) => habits.add(x));

  const publish = formData.get('publish') === 'on';
  const { error } = await supabase.from('results').upsert(
    {
      booking_id: b.id,
      vals,
      client_recos: { habits: [...habits], food_plus: [...plus], food_minus: [...minus] },
      vet_notes: String(formData.get('vet_notes') || ''),
      published: publish,
      published_at: publish ? new Date().toISOString() : null,
    },
    { onConflict: 'booking_id' }
  );
  if (error) back(path, 'Enregistrement impossible.', true);
  if (publish) {
    await supabase.from('bookings').update({ status: 'validated', validated_at: new Date().toISOString() }).eq('id', b.id);
    revalidatePath('/veto');
    back('/veto', 'Rapport publié : le client est prévenu.');
  }
  back(path, 'Brouillon enregistré. Cochez « Publier » quand le rapport est prêt.');
}

export async function addSlots(formData) {
  const { supabase } = await requireUser(['veto', 'asv', 'admin']);
  const clinicId = String(formData.get('clinic_id'));
  const date = String(formData.get('date') || '');
  const times = formData.getAll('times').map(String);
  if (!date || times.length === 0) back('/veto/creneaux', 'Choisissez une date et au moins une heure.', true);
  const rows = times.map((t) => ({ clinic_id: clinicId, starts_at: parisToISO(date, t) }));
  const { error } = await supabase.from('slots').insert(rows);
  if (error) back('/veto/creneaux', 'Ajout impossible.', true);
  revalidatePath('/veto/creneaux');
  back('/veto/creneaux', `${rows.length} créneau(x) ouvert(s).`);
}

export async function closeSlot(formData) {
  const { supabase } = await requireUser(['veto', 'asv', 'admin']);
  await supabase.from('slots').update({ status: 'closed' }).eq('id', String(formData.get('slot_id'))).eq('status', 'open');
  revalidatePath('/veto/creneaux');
  back('/veto/creneaux', 'Créneau fermé.');
}

export async function signContract(formData) {
  const { supabase, user } = await requireUser(['veto', 'admin']);
  const iban = String(formData.get('iban') || '').replace(/\s/g, '').toUpperCase();
  const name = String(formData.get('signer_name') || '').trim();
  if (formData.get('read') !== 'on') back('/veto/contrat', 'Cochez « J’ai lu le contrat ».', true);
  if (!/^[A-Z]{2}[0-9A-Z]{12,32}$/.test(iban)) back('/veto/contrat', 'IBAN invalide.', true);
  if (!name) back('/veto/contrat', 'Indiquez le nom du signataire.', true);
  const { error } = await supabase
    .from('contracts')
    .insert({ clinic_id: String(formData.get('clinic_id')), signed_by: user.id, signer_name: name, iban });
  if (error) back('/veto/contrat', 'Signature impossible.', true);
  back('/veto/contrat', 'Contrat signé. Pensez à le transmettre à votre conseil régional de l’Ordre.');
}

export async function markOrdre(formData) {
  const { supabase } = await requireUser(['veto', 'admin']);
  await supabase.from('contracts').update({ sent_to_ordre: true }).eq('id', String(formData.get('contract_id')));
  back('/veto/contrat', 'Noté : contrat transmis à l’Ordre.');
}
