import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Droit d'accès RGPD : toutes les données du client, en JSON
export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ erreur: 'Non connecté' }, { status: 401 });
  const [profile, pets, bookings, payments, forfaits] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('pets').select('*').eq('owner_id', user.id),
    supabase.from('bookings').select('id, plan, pay_mode, status, created_at, clinic_id, pet_id').eq('client_id', user.id),
    supabase.from('payments').select('amount_cents, kind, created_at').eq('client_id', user.id),
    supabase.from('forfaits').select('*').eq('client_id', user.id),
  ]);
  const body = JSON.stringify(
    { profil: profile.data, animaux: pets.data, reservations: bookings.data, paiements: payments.data, forfaits: forfaits.data },
    null,
    2
  );
  return new NextResponse(body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="mes-donnees-lilou.json"',
    },
  });
}
