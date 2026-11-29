import Link from 'next/link';
import Msg from '@/components/Msg';
import { signup } from '@/app/auth-actions';

export default function Inscription({ searchParams }) {
  return (
    <div className="form">
      <h1>Créer mon compte</h1>
      <p className="muted">Gratuit. Vous payerez seulement en réservant un bilan.</p>
      <Msg searchParams={searchParams} />
      <form action={signup}>
        <label htmlFor="full_name">Prénom et nom</label>
        <input id="full_name" name="full_name" required autoComplete="name" />
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required autoComplete="email" />
        <label htmlFor="postal_code">Code postal</label>
        <input id="postal_code" name="postal_code" inputMode="numeric" maxLength={5} />
        <label htmlFor="password">Mot de passe</label>
        <input id="password" name="password" type="password" required minLength={12} autoComplete="new-password" />
        <p className="muted">Au moins 12 caractères, avec majuscules, minuscules, chiffres et caractères spéciaux.</p>
        <label className="check"><input type="checkbox" name="cgu" required /> J’accepte les conditions générales et la <Link href="/confidentialite">politique de confidentialité</Link></label>
        <label className="check"><input type="checkbox" name="marketing" /> Je veux recevoir les conseils et offres de Lilou par email</label>
        <button className="btn">Créer mon compte</button>
      </form>
      <p>Déjà inscrit ? <Link href="/connexion">Se connecter</Link></p>
    </div>
  );
}
