'use server';

import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { stripe } from '@/lib/stripe';
import { PLANS, getPricing } from '@/lib/offres';

const SITE = process.env.NEXT_PUBLIC_SITE_URL;
const back = (msg) => redirect(`/app/reserver?err=${encodeURIComponent(msg)}`);

export async function createCheckout(formData) {
  const { supabase, user } = await requireUser(['client', 'admin']);
  const petId = String(formData.get('pet_id') || '');
  const slotId = String(formData.get('slot_id') || '');
  const plan = String(formData.get('plan') || '');
  const mode = String(formData.get('pay_mode') || '');
  if (!PLANS[plan] || !['once', 'two'].includes(mode)) back('Choisissez un forfait et une façon de payer.');
  if (!petId) back('Choisissez l’animal (ajoutez-le d’abord dans votre accueil).');
  if (!slotId) back('Choisissez un créneau.');

  const { data: pet } = await supabase.from('pets').select('id, name, deceased').eq('id', petId).eq('owner_id', user.id).single();
  if (!pet || pet.deceased) back('Animal introuvable.');

  // On bloque le créneau pendant le paiement (30 minutes)
  const admin = createAdminClient();
  const { data: held } = await admin
    .from('slots')
    .update({ status: 'held' })
    .eq('id', slotId)
    .eq('status', 'open')
    .gt('starts_at', new Date().toISOString())
    .select('id, clinic_id')
    .maybeSingle();
  if (!held) back('Ce créneau vient d’être pris : choisissez-en un autre.');

  const { data: booking } = await admin
    .from('bookings')
    .insert({ client_id: user.id, pet_id: pet.id, clinic_id: held.clinic_id, slot_id: held.id, plan, pay_mode: mode })
    .select('id')
    .single();

  const pricing = await getPricing(supabase);
  const p = pricing.plans[plan];
  const common = {
    customer_email: user.email,
    locale: 'fr',
    allow_promotion_codes: true,
    metadata: { booking_id: booking.id },
    success_url: `${SITE}/app?msg=${encodeURIComponent('Paiement reçu : votre bilan est réservé.')}`,
    cancel_url: `${SITE}/app/reserver?err=${encodeURIComponent('Paiement annulé.')}`,
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
  };

  let url = null;
  try {
    const session =
      mode === 'once'
        ? await stripe.checkout.sessions.create({
            ...common,
            mode: 'payment',
            invoice_creation: { enabled: true },
            payment_intent_data: { metadata: { booking_id: booking.id } },
            line_items: [
              {
                quantity: 1,
                price_data: {
                  currency: 'eur',
                  unit_amount: p.once,
                  product_data: { name: `${p.nom} · ${pet.name}`, description: `${p.bilan} + 12 mois de suivi` },
                },
              },
            ],
          })
        : await stripe.checkout.sessions.create({
            ...common,
            mode: 'subscription',
            subscription_data: { metadata: { booking_id: booking.id } },
            line_items: [
              {
                quantity: 1,
                price_data: { currency: 'eur', unit_amount: p.base, product_data: { name: `${p.nom} · bilan de ${pet.name}` } },
              },
              {
                quantity: 1,
                price_data: {
                  currency: 'eur',
                  unit_amount: pricing.monthly,
                  recurring: { interval: 'month' },
                  product_data: { name: 'Suivi Lilou · 12 mensualités' },
                },
              },
            ],
          });
    await admin.from('bookings').update({ stripe_session_id: session.id }).eq('id', booking.id);
    url = session.url;
  } catch (e) {
    console.error('Stripe checkout', e);
  }
  if (!url) {
    await admin.from('slots').update({ status: 'open' }).eq('id', held.id);
    await admin.from('bookings').update({ status: 'expired' }).eq('id', booking.id);
    back('Le paiement n’a pas pu démarrer. Réessayez dans un instant.');
  }
  redirect(url);
}
