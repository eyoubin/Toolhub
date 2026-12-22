/**
 * French (Français) trigger pack.
 *
 * Translated from the English pack. No published French spam-word corpus
 * exists that can be cited the way SpamAssassin can be, so every entry says
 * `SOURCE_TRANSLATED` instead of pretending to a primary source.
 *
 * Terms are written with their proper accents. The matcher folds diacritics
 * on both sides, so a creative typed without accents ("immediatement") hits
 * the same rules as the accented form ("immédiatement").
 */

import { SOURCE_TRANSLATED, type DictionaryEntry } from "./types";

function fr(
  term: string,
  category: DictionaryEntry["category"],
  replacement?: string,
): DictionaryEntry {
  return { term, category, source: SOURCE_TRANSLATED, replacement };
}

export const FR_DICTIONARY: readonly DictionaryEntry[] = [
  /* ---- urgency / pressure ------------------------------------------- */
  fr("agissez maintenant", "urgency", "consultez ceci"),
  fr("achetez maintenant", "marketing", "passez votre commande"),
  fr("commandez maintenant", "marketing", "passez votre commande"),
  fr("commandez aujourd'hui", "marketing", "passez votre commande"),
  fr("répondez maintenant", "urgency", "répondez quand vous voulez"),
  fr("seulement aujourd'hui", "urgency", "disponible cette semaine"),
  fr("aujourd'hui seulement", "urgency", "disponible cette semaine"),
  fr("dernière chance", "urgency", "dernière possibilité"),
  fr("dernier avertissement", "urgency", "rappel"),
  fr("dernier rappel", "urgency", "rappel"),
  fr("urgent", "urgency", "sensible au temps"),
  fr("immédiatement", "urgency", "directement"),
  fr("sans délai", "urgency", "rapidement"),
  fr("n'attendez pas", "urgency", "prenez votre temps"),
  fr("ne pas attendre", "urgency", "prenez votre temps"),
  fr("temps limité", "urgency", "courte période"),
  fr("offre limitée", "urgency", "offre actuelle"),
  fr("quantité limitée", "urgency", "selon stock disponible"),
  fr("dans la limite des stocks", "urgency", "selon stock disponible"),
  fr("offre expire", "urgency", "offre valable jusqu'au"),
  fr("expire bientôt", "urgency", "se termine bientôt"),
  fr("date limite", "urgency", "date de fin"),

  /* ---- marketing / calls to action ---------------------------------- */
  fr("cliquez ici", "marketing", "voir les détails"),
  fr("cliquez maintenant", "marketing", "voir les détails"),
  fr("cliquez ci-dessous", "marketing", "voir les détails"),
  fr("achetez directement", "marketing", "commandez directement"),
  fr("inscrivez-vous maintenant", "marketing", "inscrivez-vous"),
  fr("inscrivez-vous aujourd'hui", "marketing", "inscrivez-vous"),
  fr("abonnez-vous maintenant", "marketing", "abonnez-vous"),
  fr("essai gratuit", "marketing", "essai"),
  fr("cadeau gratuit", "marketing", "cadeau"),
  fr("offre gratuite", "marketing", "offre"),
  fr("argent gratuit", "marketing", "fonds supplémentaires"),
  fr("devis gratuit", "marketing", "devis"),
  fr("livraison gratuite", "marketing", "livraison incluse"),
  fr("cent pour cent gratuit", "marketing", "sans frais"),
  fr("satisfait ou remboursé", "marketing", "politique de retour"),
  fr("garantie satisfait ou remboursé", "marketing", "politique de retour"),
  fr("sans engagement", "marketing", "sans obligation"),
  fr("offre spéciale", "marketing", "offre"),
  fr("promotion spéciale", "marketing", "mise à jour"),
  fr("offre exclusive", "marketing", "offre sélectionnée"),
  fr("prix le plus bas", "marketing", "prix compétitif"),
  fr("meilleur prix", "marketing", "prix compétitif"),
  fr("le moins cher", "marketing", "le plus économique"),
  fr("pas cher", "marketing", "économique"),
  fr("bon marché", "marketing", "économique"),
  fr("réduction", "marketing", "prix réduit"),
  fr("remise", "marketing", "prix réduit"),
  fr("bonus", "marketing", "extra"),
  fr("gagnant", "marketing", "participant"),
  fr("vous avez gagné", "marketing", "vous avez été choisi"),
  fr("vous êtes sélectionné", "marketing", "vous avez été choisi"),
  fr("félicitations", "marketing", "bonne nouvelle"),
  fr("cher client", "marketing", "bonjour"),
  fr("chère cliente", "marketing", "bonjour"),
  fr("cher abonné", "marketing", "bonjour"),
  fr("ne supprimez pas cet email", "removal", "conservez cet email"),
  fr("ne pas supprimer", "removal", "conserver"),
  fr("ne pas effacer", "removal", "conserver"),

  /* ---- finance / lending --------------------------------------------- */
  fr("sans dettes", "finance", "réduire vos dettes"),
  fr("prêts", "finance", "options de crédit"),
  fr("prêt", "finance", "option de crédit"),
  fr("prêt rapide", "finance", "option de crédit"),
  fr("crédit", "finance", "option de crédit"),
  fr("rachat de crédit", "finance", "regroupement de crédit"),
  fr("hypothèque", "finance"),
  fr("rééchelonnement", "finance", "examen du crédit"),
  fr("fichier bancaire", "finance", "selon conditions"),
  fr("malgré des crédits", "finance", "selon conditions"),
  fr("liberté financière", "finance", "indépendance financière"),
  fr("travail à domicile", "finance", "travail à distance"),
  fr("travaillez de chez vous", "finance", "travail à distance"),
  fr("être son propre patron", "finance", "entrepreneur"),
  fr("devenir riche", "finance", "constituer un patrimoine"),
  fr("riche rapidement", "finance", "constituer un patrimoine"),
  fr("conseil en investissement", "finance", "information générale"),
  fr("conseils de placement", "finance", "information générale"),
  fr("sans risque", "marketing", "sans obligation"),
  fr("garanti", "marketing", "assuré"),
  fr("garantie", "marketing", "assurance"),
  fr("revenu garanti", "finance", "revenu prévisionnel"),
  fr("rendement garanti", "finance", "rendement prévisionnel"),
  fr("espèces", "finance", "fonds"),
  fr("argent", "finance", "fonds"),
  fr("millions", "finance"),

  /* ---- health / pharma ---------------------------------------------- */
  fr("viagra", "health"),
  fr("cialis", "health"),
  fr("levitra", "health"),
  fr("xanax", "health"),
  fr("valium", "health"),
  fr("soma", "health"),
  fr("pharmacie en ligne", "health"),
  fr("pharmacie online", "health"),
  fr("sans ordonnance", "health"),
  fr("pilule amaigrissante", "health"),
  fr("produit miracle", "marketing", "produit"),
  fr("perdre du poids vite", "health", "soutenir votre plan"),
  fr("perte de cheveux", "health"),
  fr("croissance des cheveux", "health"),
  fr("augmentation mammaire", "health"),
  fr("agrandir le pénis", "health"),

  /* ---- fraud / advance fee ------------------------------------------ */
  fr("cher ami", "fraud", "bonjour"),
  fr("chère amie", "fraud", "bonjour"),
  fr("chers amis", "fraud", "bonjour"),
  fr("je suis mrs", "fraud"),
  fr("je suis mr", "fraud"),
  fr("je suis avocat", "fraud"),
  fr("avocat", "fraud"),
  fr("notaire", "fraud"),
  fr("strictement confidentiel", "fraud", "confidentiel"),
  fr("par la présente", "fraud", "par ce message"),
  fr("héritage", "fraud"),
  fr("succession", "fraud"),
  fr("loterie", "fraud"),
  fr("non réclamé", "fraud", "en attente"),
  fr("héritier", "fraud"),
  fr("millions de dollars", "fraud"),
  fr("directeur de banque", "fraud"),
  fr("blanchiment", "fraud"),
];
