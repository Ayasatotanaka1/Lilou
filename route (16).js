import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Export CSV de la base clients (réservé à l'équipe Lilou)
export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ erreur: 'Non connecté' }, { status: 401 });
  const { data: me } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (me?.role !== 'admin') return NextResponse.json({ erreur: 'Accès refusé' }, { status: 403 });
  const [{ data: clients }, { data: payments }, { data: forfaits }] = await Promise.all([
    supabase.from('profiles').select('*').eq('role', 'client'),
    supabase.from('payments').select('client_id, amount_cents'),
    supabase.from('forfaits').select('client_id, plan, pay_mode, status'),
  ]);
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['Nom', 'Email', 'Téléphone', 'Code postal', 'Emails commerciaux', 'Forfait', 'Mode', 'Statut', 'Payé (€)', 'Inscrit le', 'Dernière visite'];
  const rows = (clients || []).map((c) => {
    const f = (forfaits || []).find((x) => x.client_id === c.id && (x.status === 'active' || x.status === 'late'));
    const paid = (payments || []).filter((p) => p.client_id === c.id).reduce((s, p) => s + p.amount_cents, 0) / 100;
    return [c.full_name, c.email, c.phone, c.postal_code, c.marketing_ok ? 'oui' : 'non', f?.plan || 'gratuit', f?.pay_mode || '', f?.status || '', paid.toFixed(2).replace('.', ','), c.created_at?.slice(0, 10), c.last_seen?.slice(0, 10) || ''];
  });
  const csv = '﻿' + [head, ...rows].map((r) => r.map(esc).join(';')).join('\n');
  return new NextResponse(csv, {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="clients-lilou.csv"' },
  });
}
