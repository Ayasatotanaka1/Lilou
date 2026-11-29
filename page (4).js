import Msg from '@/components/Msg';
import { sendSmsCode, verifySmsCode } from '@/app/auth-actions';

export default function ConnexionSms({ searchParams }) {
  const phone = searchParams?.phone;
  return (
    <div className="form">
      <h1>Connexion par SMS</h1>
      <Msg searchParams={searchParams} />
      {!phone ? (
        <form action={sendSmsCode}>
          <label htmlFor="phone">Numéro de téléphone</label>
          <input id="phone" name="phone" type="tel" required placeholder="06 12 34 56 78" autoComplete="tel" />
          <button className="btn">Recevoir un code</button>
        </form>
      ) : (
        <form action={verifySmsCode}>
          <input type="hidden" name="phone" value={phone} />
          <label htmlFor="code">Code reçu par SMS</label>
          <input id="code" name="code" inputMode="numeric" required autoComplete="one-time-code" />
          <button className="btn">Valider</button>
        </form>
      )}
    </div>
  );
}
