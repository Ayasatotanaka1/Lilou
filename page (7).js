import Link from 'next/link';
import { PLANS, eur } from '@/lib/offres';

export default function Home() {
  return (
    <>
      <section className="card" style={{ padding: 32 }}>
        <h1>Le bilan sanguin préventif pour votre chien ou votre chat</h1>
        <p style={{ fontSize: 18, maxWidth: 640 }}>
          Une prise de sang chez un vétérinaire partenaire, des résultats validés par lui, puis 12 mois de recommandations
          au quotidien pour aider votre animal à rester en forme.
        </p>
        <Link href="/inscription" className="btn">Créer mon compte gratuitement</Link>
      </section>
      <h2>Nos forfaits</h2>
      <div className="grid">
        {Object.entries(PLANS).map(([k, p]) => (
          <div className="card" key={k}>
            <h3>{p.nom}</h3>
            <p className="muted">{p.bilan} + 12 mois de suivi</p>
            <p style={{ fontSize: 28, fontWeight: 700, margin: '8px 0' }}>{eur(p.once)}</p>
            <p className="muted">en une fois, ou {eur(p.base)} puis 6,67 €/mois pendant 12 mois ({eur(p.total)} au total)</p>
          </div>
        ))}
      </div>
      <p className="muted">Même prix dans toutes les cliniques partenaires. Lilou ne donne pas de diagnostic : votre vétérinaire reste votre interlocuteur.</p>
    </>
  );
}
