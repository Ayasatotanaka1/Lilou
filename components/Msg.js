// Affiche un message passé dans l'adresse (?msg=... ou ?err=...)
export default function Msg({ searchParams }) {
  if (searchParams?.err) return <p className="msg err" role="alert">{searchParams.err}</p>;
  if (searchParams?.msg) return <p className="msg" role="status">{searchParams.msg}</p>;
  return null;
}
