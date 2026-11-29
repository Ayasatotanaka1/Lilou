import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { createAdminClient } from '@/lib/supabase/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Stripe prévient ici à chaque paiement. C'est lui, et lui seul, qui active un forfait.
export async function POST(request) {
  const body = await request.text();
  const signature = request.headers.get('stripe-signature');
  let event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (e) {
    return NextResponse.json({ erreur: 'Signature invalide' }, { status: 400 });
  }

  const db = createAdminClient();
  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const s = event.data.object;
        const bookingId = s.metadata?.booking_id;
        if (!bookingId) break;
        const { data: b } = await db.from('bookings').select('*').eq('id', bookingId).single();
        if (!b || b.status !== 'pending') break; // déjà traité

        let paymentIntent = typeof s.payment_intent === 'string' ? s.payment_intent : null;
        const subscriptionId = typeof s.subscription === 'string' ? s.subscription : null;
        if (!paymentIntent && typeof s.invoice === 'string') {
          const inv = await stripe.invoices.retrieve(s.invoice);
          paymentIntent = typeof inv.payment_intent === 'string' ? inv.payment_intent : null;
        }
        // En deux temps : on arrête l'abonnement après la 12e mensualité
        if (subscriptionId) {
          const end = new Date();
          end.setMonth(end.getMonth() + 11);
          end.setDate(end.getDate() + 15);
          await stripe.subscriptions.update(subscriptionId, {
            cancel_at: Math.floor(end.getTime() / 1000),
            proration_behavior: 'none',
          });
        }
        await db
          .from('bookings')
          .update({ status: 'paid', stripe_subscription_id: subscriptionId, stripe_payment_intent: paymentIntent })
          .eq('id', b.id);
        await db.from('slots').update({ status: 'booked' }).eq('id', b.slot_id);
        const until = new Date();
        until.setFullYear(until.getFullYear() + 1);
        await db.from('forfaits').insert({
          client_id: b.client_id,
          pet_id: b.pet_id,
          booking_id: b.id,
          plan: b.plan,
          pay_mode: b.pay_mode,
          valid_until: until.toISOString().slice(0, 10),
        });
        await db
          .from('payments')
          .upsert(
            { booking_id: b.id, client_id: b.client_id, amount_cents: s.amount_total || 0, kind: 'initial', stripe_id: s.id },
            { onConflict: 'stripe_id', ignoreDuplicates: true }
          );
        break;
      }

      case 'checkout.session.expired': {
        const bookingId = event.data.object.metadata?.booking_id;
        if (!bookingId) break;
        const { data: b } = await db.from('bookings').select('id, slot_id, status').eq('id', bookingId).single();
        if (b && b.status === 'pending') {
          await db.from('bookings').update({ status: 'expired' }).eq('id', b.id);
          await db.from('slots').update({ status: 'open' }).eq('id', b.slot_id).eq('status', 'held');
        }
        break;
      }

      case 'invoice.paid': {
        const inv = event.data.object;
        if (inv.billing_reason !== 'subscription_cycle' || typeof inv.subscription !== 'string') break;
        const { data: b } = await db.from('bookings').select('id, client_id').eq('stripe_subscription_id', inv.subscription).single();
        if (!b) break;
        await db
          .from('payments')
          .upsert(
            { booking_id: b.id, client_id: b.client_id, amount_cents: inv.amount_paid, kind: 'mensualite', stripe_id: inv.id },
            { onConflict: 'stripe_id', ignoreDuplicates: true }
          );
        await db.from('forfaits').update({ status: 'active' }).eq('booking_id', b.id).eq('status', 'late');
        break;
      }

      case 'invoice.payment_failed': {
        const inv = event.data.object;
        if (typeof inv.subscription !== 'string') break;
        const { data: b } = await db.from('bookings').select('id').eq('stripe_subscription_id', inv.subscription).single();
        if (b) await db.from('forfaits').update({ status: 'late' }).eq('booking_id', b.id).eq('status', 'active');
        break;
      }

      case 'charge.refunded': {
        const ch = event.data.object;
        const { data: b } = await db.from('bookings').select('id, client_id').eq('stripe_payment_intent', ch.payment_intent).maybeSingle();
        if (b)
          await db
            .from('payments')
            .upsert(
              { booking_id: b.id, client_id: b.client_id, amount_cents: -ch.amount_refunded, kind: 'remboursement', stripe_id: `refund_${ch.id}` },
              { onConflict: 'stripe_id', ignoreDuplicates: true }
            );
        break;
      }
      default:
        break;
    }
  } catch (e) {
    console.error('Webhook Stripe', event.type, e);
    return NextResponse.json({ erreur: 'Traitement impossible' }, { status: 500 });
  }
  return NextResponse.json({ recu: true });
}
