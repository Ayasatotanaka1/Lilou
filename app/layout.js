import './globals.css';
import Link from 'next/link';
import Logo from '@/components/Logo';
import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';
import { homeFor, PREVIEW_COOKIE } from '@/lib/auth';
import { stopPreview } from '@/app/admin/apercu-actions';
import { logout } from '@/app/auth-actions';

export const metadata = {
  title: 'Lilou · le bilan sanguin préventif pour chiens et chats',
  description: 'Un bilan sanguin chez un vétérinaire partenaire, puis 12 mois de recommandations au quotidien.',
};

export default async function RootLayout({ children }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  let role = null;
  let preview = null;
  if (user) {
    const { data } = await supabase.from('profiles').select('role').eq('id', user.id).single();
    role = data?.role;
    const pid = role === 'admin' ? cookies().get(PREVIEW_COOKIE)?.value : null;
    if (pid) {
      const { data: t } = await supabase.from('profiles').select('full_name, email, role').eq('id', pid).single();
      preview = t;
    }
  }
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Rubik:wght@400..700&family=Nunito+Sans:wght@400;600;700&display=swap"
        />
      </head>
      <body>
        {preview && (
          <div className="previewbar" role="status">
            <span>
              Aperçu de l’espace {preview.role === 'client' ? 'client' : 'vétérinaire'} de <b>{preview.full_name || preview.email}</b> · lecture seule
            </span>
            <span className="acts">
              <a href={preview.role === 'client' ? '/app?edition=1' : '/veto?edition=1'}>Modifier les textes</a>
              <form action={stopPreview}>
                <button className="link">Quitter l’aperçu</button>
              </form>
            </span>
          </div>
        )}
        <header className="top">
          <Link href="/" aria-label="Accueil Lilou" className="brand">
            <Logo height={40} />
          </Link>
          <nav className="nav">
            {user ? (
              <>
                <Link href={homeFor(role)}>Mon espace</Link>
                <form action={logout}>
                  <button className="link">Se déconnecter</button>
                </form>
              </>
            ) : (
              <>
                <Link href="/connexion">Se connecter</Link>
                <Link href="/inscription" className="btn small">
                  Créer un compte
                </Link>
              </>
            )}
          </nav>
        </header>
        <main className="container">{children}</main>
        <footer className="foot">
          <span>© Lilou</span>
          <Link href="/confidentialite">Confidentialité</Link>
        </footer>
      </body>
    </html>
  );
}
