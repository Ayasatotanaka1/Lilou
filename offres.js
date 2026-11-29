// Prix en centimes TTC. Modifiez ici pour changer les tarifs partout.
export const PLANS = {
  essentiel: { nom: 'Lilou Essentiel', bilan: '1 bilan, 40+ marqueurs', once: 21900, base: 16000, total: 24000, bilans: 1 },
  complet: { nom: 'Lilou Complet', bilan: '1 bilan, 60+ marqueurs', once: 30900, base: 26000, total: 34000, bilans: 1 },
  duo: { nom: 'Lilou Duo', bilan: '2 bilans à 6 mois d’écart', once: 36900, base: 16000, total: 40000, bilans: 2 },
};
export const MONTHLY = 667; // 6,67 € par mois pendant 12 mois

// Ce que Lilou paie, en centimes HT, par bilan réalisé
export const FEES = {
  veto: { essentiel: 2500, complet: 3000, duo: 2500 },
  labo: { essentiel: 3000, complet: 7000, duo: 3000 },
};

export const eur = (cents) =>
  (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: cents % 100 ? 2 : 0 });

export const dateFr = (d, withTime = true) =>
  new Date(d).toLocaleString('fr-FR', {
    timeZone: 'Europe/Paris',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });

export const STATUS_FR = {
  pending: 'Paiement en attente',
  paid: 'Réservé',
  sampled: 'Prélevé, au labo',
  validated: 'Résultats publiés',
  cancelled: 'Annulé',
  expired: 'Non payé',
};
