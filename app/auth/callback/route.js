import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Lien reçu par email (activation du compte, mot de passe oublié, invitation)
export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') || '/redirection';
  const safeNext = next.startsWith('/') ? next : '/redirection';
  if (code) {
    const supabase = createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${safeNext}`);
  }
  return NextResponse.redirect(`${origin}/connexion?err=${encodeURIComponent('Lien invalide ou expiré.')}`);
}
