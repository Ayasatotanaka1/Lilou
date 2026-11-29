import { redirect } from 'next/navigation';
import { cookies, headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';

export const PREVIEW_COOKIE = 'lilou_apercu';

// Vérifie qu'un utilisateur est connecté et a le bon rôle, sinon redirige.
// opts.view = true : page en lecture. Si un admin est en mode « aperçu »,
// la page s'affiche comme pour le compte choisi (client ou véto).
// Sans opts.view (actions qui modifient), le mode aperçu bloque tout sauf les actions admin.
export async function requireUser(roles, opts = {}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/connexion');
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  if (!profile) redirect('/connexion?err=' + encodeURIComponent('Profil introuvable : contactez Lilou.'));

  const previewId = profile.role === 'admin' ? cookies().get(PREVIEW_COOKIE)?.value : null;
  if (previewId) {
    const adminOnly = roles && roles.length === 1 && roles[0] === 'admin';
    if (!adminOnly) {
      if (!opts.view) {
        const ref = headers().get('referer');
        const backTo = ref ? new URL(ref).pathname : '/admin/apercu';
        redirect(`${backTo}?err=` + encodeURIComponent('Mode aperçu : lecture seule, rien n’a été modifié.'));
      }
      const { data: target } = await supabase.from('profiles').select('*').eq('id', previewId).single();
      if (target) {
        if (roles && !roles.includes(target.role)) redirect(homeFor(target.role));
        return { supabase, user: { id: target.id, email: target.email }, profile: target, viewer: profile };
      }
    }
  }

  if (roles && !roles.includes(profile.role)) redirect('/redirection');
  return { supabase, user, profile, viewer: null };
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
