'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';
import { passwordProblem, PREVIEW_COOKIE } from '@/lib/auth';

const SITE = process.env.NEXT_PUBLIC_SITE_URL;
const back = (path, msg, err = false) => redirect(`${path}?${err ? 'err' : 'msg'}=${encodeURIComponent(msg)}`);

export async function signup(formData) {
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const password = String(formData.get('password') || '');
  const pb = passwordProblem(password);
  if (pb) back('/inscription', pb, true);
  if (!formData.get('cgu')) back('/inscription', 'Merci d’accepter les conditions et la politique de confidentialité.', true);
  const supabase = createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${SITE}/auth/callback?next=/redirection`,
      data: {
        full_name: String(formData.get('full_name') || '').trim(),
        postal_code: String(formData.get('postal_code') || '').trim(),
        marketing_ok: formData.get('marketing') === 'on',
      },
    },
  });
  if (error) back('/inscription', 'Inscription impossible. Vérifiez votre email ou réessayez plus tard.', true);
  back('/connexion', 'Compte créé : cliquez sur le lien reçu par email pour l’activer.');
}

export async function login(formData) {
  const supabase = createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get('email') || '').trim().toLowerCase(),
    password: String(formData.get('password') || ''),
  });
  if (error) back('/connexion', 'Email ou mot de passe incorrect, ou compte pas encore activé.', true);
  redirect('/redirection');
}

export async function forgotPassword(formData) {
  const supabase = createClient();
  await supabase.auth.resetPasswordForEmail(String(formData.get('email') || '').trim().toLowerCase(), {
    redirectTo: `${SITE}/auth/callback?next=/nouveau-mot-de-passe`,
  });
  // Toujours le même message : on ne révèle pas si le compte existe
  back('/mot-de-passe-oublie', 'Si un compte existe avec cette adresse, vous allez recevoir un lien pour choisir un nouveau mot de passe.');
}

export async function updatePassword(formData) {
  const password = String(formData.get('password') || '');
  const pb = passwordProblem(password);
  if (pb) back('/nouveau-mot-de-passe', pb, true);
  if (password !== String(formData.get('password2') || '')) back('/nouveau-mot-de-passe', 'Les deux mots de passe sont différents.', true);
  const supabase = createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) back('/mot-de-passe-oublie', 'Le lien a expiré. Demandez-en un nouveau.', true);
  redirect('/redirection');
}

export async function sendSmsCode(formData) {
  const phone = String(formData.get('phone') || '').replace(/\s/g, '');
  const intl = phone.startsWith('0') ? '+33' + phone.slice(1) : phone;
  const supabase = createClient();
  const { error } = await supabase.auth.signInWithOtp({ phone: intl });
  if (error) back('/connexion-sms', 'Envoi du SMS impossible. Vérifiez le numéro.', true);
  redirect(`/connexion-sms?phone=${encodeURIComponent(intl)}`);
}

export async function verifySmsCode(formData) {
  const phone = String(formData.get('phone') || '');
  const supabase = createClient();
  const { error } = await supabase.auth.verifyOtp({ phone, token: String(formData.get('code') || '').trim(), type: 'sms' });
  if (error) redirect(`/connexion-sms?phone=${encodeURIComponent(phone)}&err=${encodeURIComponent('Code incorrect ou expiré.')}`);
  redirect('/redirection');
}

export async function logout() {
  const supabase = createClient();
  await supabase.auth.signOut();
  cookies().delete(PREVIEW_COOKIE);
  redirect('/');
}
