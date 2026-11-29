// Textes du site, modifiables par l'équipe Lilou en mode édition.
// Ces valeurs servent tant que rien n'a été enregistré dans Supabase.
export const DEFAULT_CONTENT = {
  sections: [
    { id: 'hero', visible: true },
    { id: 'etapes', visible: true },
    { id: 'offres', visible: true },
    { id: 'faq', visible: true },
  ],
  hero: {
    titre: 'Le bilan sanguin préventif pour votre chien ou votre chat',
    texte:
      'Une prise de sang chez un vétérinaire partenaire, des résultats validés par lui, puis 12 mois de recommandations au quotidien pour aider votre animal à rester en forme.',
    bouton: 'Créer mon compte gratuitement',
  },
  etapes: {
    titre: 'Comment ça marche',
    items: [
      { titre: '1. Je réserve', texte: 'Je choisis un forfait et un vétérinaire partenaire près de chez moi.' },
      { titre: '2. Le véto prélève', texte: 'Une prise de sang de 10 minutes, mon animal à jeun.' },
      { titre: '3. Je suis le plan', texte: 'Des résultats validés par le véto, puis des conseils au quotidien pendant 12 mois.' },
    ],
  },
  offres: {
    titre: 'Nos forfaits',
    note: 'Même prix dans toutes les cliniques partenaires. Lilou ne donne pas de diagnostic : votre vétérinaire reste votre interlocuteur.',
  },
  faq: {
    titre: 'Questions fréquentes',
    items: [
      { q: 'Mon animal doit-il être à jeun ?', r: 'Oui, sauf avis contraire du véto : pas de repas après 20 h la veille, l’eau reste autorisée.' },
      { q: 'Puis-je annuler ?', r: 'Oui, gratuitement jusqu’à 24 h avant le rendez-vous, depuis votre espace.' },
      { q: 'Lilou peut-il me donner un avis médical ?', r: 'Non : pour toute question sur la santé de votre animal, votre vétérinaire reste votre interlocuteur.' },
    ],
  },
  infos: {
    jeune: 'Pas de repas après 20 h la veille. L’eau reste autorisée.',
    contact: 'Une autre question ? Écrivez-nous à l’adresse indiquée dans votre email de confirmation.',
  },
};

export const SECTION_LABELS = {
  hero: 'Bandeau d’accueil',
  etapes: 'Comment ça marche',
  offres: 'Nos forfaits',
  faq: 'Questions fréquentes',
};

export async function getContent(supabase) {
  try {
    const { data, error } = await supabase.from('site_content').select('value').eq('key', 'site').maybeSingle();
    if (error || !data) return DEFAULT_CONTENT;
    const v = data.value || {};
    const merged = { ...DEFAULT_CONTENT, ...v };
    for (const k of ['hero', 'etapes', 'offres', 'faq', 'infos']) merged[k] = { ...DEFAULT_CONTENT[k], ...(v[k] || {}) };
    // Garde l'ordre enregistré, et ajoute les nouvelles sections éventuelles à la fin
    const saved = Array.isArray(v.sections) ? v.sections.filter((s) => SECTION_LABELS[s.id]) : [];
    const missing = DEFAULT_CONTENT.sections.filter((d) => !saved.some((s) => s.id === d.id));
    merged.sections = [...saved, ...missing];
    return merged;
  } catch {
    return DEFAULT_CONTENT;
  }
}
