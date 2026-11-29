'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { stripe } from '@/lib/stripe';

const back = (path, msg, err = false) => redirect(`${path}?${err ? 'err' : 'msg'}=${encodeURIComponent(msg)}`);

export async function addPet(formData) {
  const { supabase, user } = await requireUser(['client', 'admin']);
  const name = String(formData.get('name') || '').trim();
  const species = String(formData.get('species') || '');
  if (!name || !['chien', 'chat'].includes(species)) back('/app', 'Indiquez le nom et l’espèce de l’animal.', true);
  const year = parseInt(formData.get('birth_year'), 10);
  const weight = parseFloat(String(formData.get('weight_kg') || '').replace(',', '.'));
  const { error } = await supabase.from('pets').insert({
    owner_id: user.id,
    name,
    species,
    breed: String(formData.get('breed') || '').trim() || null,
    birth_year: Number.isFinite(year) ? year : null,
    weight_kg: Number.isFinite(weight) ? weight : null,
    identification: String(formData.get('identification') || '').trim() || null,
  });
  if (error) back('/app', 'Ajout impossible, réessayez.', true);
  revalidatePath('/app');
  back('/app', `${name} a été ajouté.`);
}

// Annulation gratuite jusqu'à 24 h avant : remboursement et arrêt des mensualités
export async function cancelBooking(formData) {
  const { supabase, user } = await requireUser(['client', 'admin']);
  const id = String(formData.get('booking_id') || '');
  const { data: b } = await supabase
    .from('bookings')
    .select('*, slots(starts_at)')
    .eq('id', id)
    .eq('client_id', user.id)
    .single();
  if (!b || b.status !== 'paid') back('/app', 'Cette réservation ne peut plus être annulée.', true);
  if (new Date(b.slots.starts_at).getTime() - Date.now() < 24 * 3600 * 1000)
    back('/app', 'Moins de 24 h avant le rendez-vous : contactez la clinique ou Lilou.', true);
  let stripeError = false;
  try {
    if (b.stripe_payment_intent) await stripe.refunds.create({ payment_intent: b.stripe_payment_intent });
    if (b.stripe_subscription_id) await stripe.subscriptions.cancel(b.stripe_subscription_id);
  } catch {
    stripeError = true;
  }
  if (stripeError) back('/app', 'Le remboursement n’a pas pu être lancé. Contactez Lilou.', true);
  const admin = createAdminClient();
  await admin.from('bookings').update({ status: 'cancelled' }).eq('id', b.id);
  await admin.from('slots').update({ status: 'open' }).eq('id', b.slot_id);
  await admin.from('forfaits').update({ status: 'stopped' }).eq('booking_id', b.id);
  revalidatePath('/app');
  back('/app', 'Rendez-vous annulé. Le remboursement arrive sous 5 à 10 jours.');
}

export async function updateProfile(formData) {
  const { supabase, user } = await requireUser();
  await supabase
    .from('profiles')
    .update({
      full_name: String(formData.get('full_name') || '').trim(),
      phone: String(formData.get('phone') || '').trim(),
      postal_code: String(formData.get('postal_code') || '').trim(),
      marketing_ok: formData.get('marketing') === 'on',
    })
    .eq('id', user.id);
  back('/app/compte', 'Profil enregistré.');
}

// Décès d'un animal : on arrête les rappels et les mensualités
export async function markDeceased(formData) {
  const { supabase, user } = await requireUser(['client', 'admin']);
  const petId = String(formData.get('pet_id') || '');
  if (formData.get('confirm') !== 'on') back('/app/compte', 'Cochez la case pour confirmer.', true);
  const { data: pet } = await supabase.from('pets').select('id,name').eq('id', petId).eq('owner_id', user.id).single();
  if (!pet) back('/app/compte', 'Animal introuvable.', true);
  await supabase.from('pets').update({ deceased: true }).eq('id', pet.id);
  const admin = createAdminClient();
  const { data: bookings } = await admin.from('bookings').select('id, stripe_subscription_id').eq('pet_id', pet.id);
  for (const b of bookings || []) {
    if (b.stripe_subscription_id) {
      try {
        await stripe.subscriptions.cancel(b.stripe_subscription_id);
      } catch {}
    }
  }
  await admin.from('forfaits').update({ status: 'stopped' }).eq('pet_id', pet.id);
  back('/app/compte', `Nous pensons à vous. Les rappels et les mensualités de ${pet.name} sont arrêtés.`);
}

// Suppression du compte : les factures restent chez Stripe (obligation comptable)
export async function deleteAccount(formData) {
  const { user } = await requireUser();
  if (formData.get('confirm') !== 'on') back('/app/compte', 'Cochez la case pour confirmer la suppression.', true);
  const admin = createAdminClient();
  const { data: subs } = await admin.from('bookings').select('stripe_subscription_id').eq('client_id', user.id);
  for (const s of subs || []) {
    if (s.stripe_subscription_id) {
      try {
        await stripe.subscriptions.cancel(s.stripe_subscription_id);
      } catch {}
    }
  }
  await admin.auth.admin.deleteUser(user.id);
  redirect('/?msg=' + encodeURIComponent('Votre compte a été supprimé.'));
}
