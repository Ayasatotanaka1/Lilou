import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Liens des emails Supabase (activation, mot de passe oublié, invitation d'un véto).
// Les modèles d'emails doivent pointer ici : voir le README.
export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type');
  const next = searchParams.get('next') || '/redirection';
  const safeNext = next.startsWith('/') ? next : '/redirection';
  if (tokenHash && type) {
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(`${origin}${safeNext}`);
  }
  return NextResponse.redirect(`${origin}/connexion?err=${encodeURIComponent('Lien invalide ou expiré. Demandez-en un nouveau.')}`);
}
