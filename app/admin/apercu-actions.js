'use server';

import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { requireUser, PREVIEW_COOKIE, homeFor } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';

const back = (msg, err = false) => redirect(`/admin/apercu?${err ? 'err' : 'msg'}=${encodeURIComponent(msg)}`);
const DEMO_CLIENT = 'client.demo@lilou-demo.fr';
const DEMO_VET = 'veto.demo@lilou-demo.fr';
const DEMO_CLINIC = 'Clinique démo Lilou';

// Entrer dans l'espace d'un client ou d'un véto (lecture seule)
export async function startPreview(formData) {
  const { supabase } = await requireUser(['admin']);
  const id = String(formData.get('user_id') || '');
  const { data: target } = await supabase.from('profiles').select('id, role').eq('id', id).single();
  if (!target || target.role === 'admin') back('Compte introuvable.', true);
  cookies().set(PREVIEW_COOKIE, target.id, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 2 * 3600 });
  redirect(homeFor(target.role));
}

export async function stopPreview() {
  cookies().delete(PREVIEW_COOKIE);
  redirect('/admin/apercu');
}

async function findUserId(admin, email) {
  const { data } = await admin.from('profiles').select('id').eq('email', email).maybeSingle();
  return data?.id || null;
}

async function ensureUser(admin, email, full_name, role) {
  let id = await findUserId(admin, email);
  if (!id) {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
      password: crypto.randomUUID() + 'Aa1!',
      user_metadata: { full_name },
    });
    if (error) throw error;
    id = data.user.id;
    // Au cas où le profil n'aurait pas été créé automatiquement
    await admin.from('profiles').upsert({ id, email, full_name }, { onConflict: 'id' });
  }
  await admin.from('profiles').update({ role, full_name, postal_code: '75011' }).eq('id', id);
  return id;
}

// Crée un client et une clinique de démonstration avec des données réalistes
export async function createDemo() {
  await requireUser(['admin']);
  const admin = createAdminClient();
  try {
    await deleteDemoData(admin);
    const clientId = await ensureUser(admin, DEMO_CLIENT, 'Camille Démo', 'client');
    const vetId = await ensureUser(admin, DEMO_VET, 'Dr Martin Démo', 'veto');

    const { data: clinic, error: ce } = await admin
      .from('clinics')
      .insert({ name: DEMO_CLINIC, address: '10 rue de la Roquette', postal_code: '75011', city: 'Paris' })
      .select()
      .single();
    if (ce) throw ce;
    await admin.from('clinic_members').insert({ clinic_id: clinic.id, user_id: vetId, role: 'veto' });

    const { data: pets, error: pe } = await admin
      .from('pets')
      .insert([
        { owner_id: clientId, name: 'Mochi', species: 'chat', breed: 'Européen', birth_year: 2017, weight_kg: 4.6 },
        { owner_id: clientId, name: 'Rex', species: 'chien', breed: 'Labrador', birth_year: 2016, weight_kg: 31 },
      ])
      .select();
    if (pe) throw pe;
    const mochi = pets.find((p) => p.name === 'Mochi');
    const rex = pets.find((p) => p.name === 'Rex');

    // Créneaux : les 5 prochains jours, 10 h et 15 h (heure de Paris environ)
    const day = 24 * 3600 * 1000;
    const at = (d, h) => {
      const x = new Date(Date.now() + d * day);
      x.setUTCHours(h - 1, 0, 0, 0);
      return x.toISOString();
    };
    const slotRows = [];
    for (let d = 1; d <= 5; d++) for (const h of [10, 15]) slotRows.push({ clinic_id: clinic.id, starts_at: at(d, h), status: 'open' });
    slotRows.push({ clinic_id: clinic.id, starts_at: at(3, 11), status: 'booked' }); // RDV à venir de Mochi
    slotRows.push({ clinic_id: clinic.id, starts_at: at(-10, 10), status: 'booked' }); // bilan passé de Rex
    slotRows.push({ clinic_id: clinic.id, starts_at: at(-1, 16), status: 'booked' }); // prélevé hier
    const { data: slots, error: se } = await admin.from('slots').insert(slotRows).select();
    if (se) throw se;
    const booked = slots.filter((s) => s.status === 'booked').sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    const [past, yesterday, upcoming] = booked;

    const { data: bks, error: be } = await admin
      .from('bookings')
      .insert([
        { client_id: clientId, pet_id: rex.id, clinic_id: clinic.id, slot_id: past.id, plan: 'complet', pay_mode: 'once', status: 'validated', tube_code: 'DEMO-001', validated_at: new Date(Date.now() - 7 * day).toISOString() },
        { client_id: clientId, pet_id: rex.id, clinic_id: clinic.id, slot_id: yesterday.id, plan: 'essentiel', pay_mode: 'once', status: 'sampled', tube_code: 'DEMO-002' },
        { client_id: clientId, pet_id: mochi.id, clinic_id: clinic.id, slot_id: upcoming.id, plan: 'essentiel', pay_mode: 'two', status: 'paid' },
      ])
      .select();
    if (be) throw be;
    const bRex = bks.find((b) => b.status === 'validated');
    const bMochi = bks.find((b) => b.status === 'paid');

    const { data: catalog } = await admin.from('catalog').select('*').limit(6);
    const vals = (catalog || []).map((a, i) => ({
      id: a.id,
      name: a.name,
      organ: a.organ,
      value: i === 0 ? '16' : 'normal',
      status: i === 0 ? 'haut' : 'normal',
    }));
    const first = (catalog || [])[0];
    await admin.from('results').insert({
      booking_id: bRex.id,
      vals,
      client_recos: {
        habits: [...(first?.high || []), 'Promenade de 10 minutes chaque matin'],
        food_plus: first?.food_plus || [],
        food_minus: first?.food_minus || [],
      },
      vet_notes: 'Données de démonstration.',
      published: true,
      published_at: new Date(Date.now() - 7 * day).toISOString(),
    });

    const inAYear = new Date(Date.now() + 358 * day).toISOString().slice(0, 10);
    await admin.from('forfaits').insert([
      { client_id: clientId, pet_id: rex.id, booking_id: bRex.id, plan: 'complet', pay_mode: 'once', status: 'active', valid_until: inAYear },
      { client_id: clientId, pet_id: mochi.id, booking_id: bMochi.id, plan: 'essentiel', pay_mode: 'two', status: 'active', valid_until: inAYear },
    ]);
  } catch (e) {
    console.error('demo', e);
    back('Création de la démo impossible : ' + (e?.message || 'erreur inconnue'), true);
  }
  back('Démo créée : un client (Camille Démo) et une clinique (Dr Martin Démo). Cliquez sur « Voir son espace ».');
}

async function deleteDemoData(admin) {
  const { data: clinics } = await admin.from('clinics').select('id').eq('name', DEMO_CLINIC);
  const ids = (clinics || []).map((c) => c.id);
  if (ids.length) {
    await admin.from('bookings').delete().in('clinic_id', ids);
    await admin.from('contracts').delete().in('clinic_id', ids);
  }
  for (const email of [DEMO_CLIENT, DEMO_VET]) {
    const id = await findUserId(admin, email);
    if (id) {
      await admin.from('contracts').delete().eq('signed_by', id);
      await admin.auth.admin.deleteUser(id);
    }
  }
  if (ids.length) await admin.from('clinics').delete().in('id', ids);
}

export async function deleteDemo() {
  await requireUser(['admin']);
  cookies().delete(PREVIEW_COOKIE);
  try {
    await deleteDemoData(createAdminClient());
  } catch (e) {
    back('Suppression impossible : ' + (e?.message || ''), true);
  }
  back('Démo supprimée.');
}
