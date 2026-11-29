import Link from 'next/link';
import Msg from '@/components/Msg';
import { login } from '@/app/auth-actions';

export default function Connexion({ searchParams }) {
  return (
    <div className="form">
      <h1>Se connecter</h1>
      <Msg searchParams={searchParams} />
      <form action={login}>
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required autoComplete="email" />
        <label htmlFor="password">Mot de passe</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" />
        <button className="btn">Se connecter</button>
      </form>
      <p><Link href="/mot-de-passe-oublie">Mot de passe oublié ?</Link></p>
      <p><Link href="/connexion-sms">Se connecter avec un code par SMS</Link></p>
      <p>Pas encore de compte ? <Link href="/inscription">Créer un compte</Link></p>
    </div>
  );
}
