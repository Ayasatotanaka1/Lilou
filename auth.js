import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

// Vérifie qu'un utilisateur est connecté et a le bon rôle, sinon redirige.
export async function requireUser(roles) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/connexion');
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  if (!profile) redirect('/connexion?err=' + encodeURIComponent('Profil introuvable : contactez Lilou.'));
  if (roles && !roles.includes(profile.role)) redirect('/redirection');
  return { supabase, user, profile };
}

export function homeFor(role) {
  if (role === 'admin') return '/admin';
  if (role === 'veto' || role === 'asv') return '/veto';
  return '/app';
}

// Règle de mot de passe inspirée de la recommandation CNIL
export function passwordProblem(pw) {
  if (!pw || pw.length < 12) return 'Le mot de passe doit faire au moins 12 caractères.';
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/[0-9]/.test(pw) || !/[^A-Za-z0-9]/.test(pw))
    return 'Le mot de passe doit mélanger minuscules, majuscules, chiffres et caractères spéciaux.';
  return null;
}
