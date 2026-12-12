const copy = {
  en: { account: "Account", atlas: "Your Atlas", settings: "Profile & privacy settings", workspace: "Ambassador workspace" },
  es: { account: "Cuenta", atlas: "Tu Atlas", settings: "Perfil y privacidad", workspace: "Espacio de embajadores" },
  fr: { account: "Compte", atlas: "Votre Atlas", settings: "Profil et confidentialité", workspace: "Espace ambassadeur" },
  de: { account: "Konto", atlas: "Dein Atlas", settings: "Profil und Datenschutz", workspace: "Ambassador-Bereich" },
  pt: { account: "Conta", atlas: "O teu Atlas", settings: "Perfil e privacidade", workspace: "Área de embaixadores" },
};
export function homeHeaderCopy(locale) { return copy[locale] || copy.en; }
