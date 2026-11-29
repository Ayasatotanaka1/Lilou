import Msg from '@/components/Msg';
import { forgotPassword } from '@/app/auth-actions';

export default function Oubli({ searchParams }) {
  return (
    <div className="form">
      <h1>Mot de passe oublié</h1>
      <p className="muted">Indiquez votre email : vous recevrez un lien valable peu de temps pour choisir un nouveau mot de passe.</p>
      <Msg searchParams={searchParams} />
      <form action={forgotPassword}>
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required autoComplete="email" />
        <button className="btn">Recevoir le lien</button>
      </form>
    </div>
  );
}
