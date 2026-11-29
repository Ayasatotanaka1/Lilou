import Msg from '@/components/Msg';
import { updatePassword } from '@/app/auth-actions';

export default function NouveauMdp({ searchParams }) {
  return (
    <div className="form">
      <h1>Choisir un nouveau mot de passe</h1>
      <Msg searchParams={searchParams} />
      <form action={updatePassword}>
        <label htmlFor="password">Nouveau mot de passe</label>
        <input id="password" name="password" type="password" required minLength={12} autoComplete="new-password" />
        <label htmlFor="password2">Confirmer</label>
        <input id="password2" name="password2" type="password" required minLength={12} autoComplete="new-password" />
        <p className="muted">Au moins 12 caractères, avec majuscules, minuscules, chiffres et caractères spéciaux.</p>
        <button className="btn">Enregistrer</button>
      </form>
    </div>
  );
}
