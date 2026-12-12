const copy = {
  en: { account: "Account", profile: "My profile", settings: "Profile & privacy settings", workspace: "Ambassador workspace" },
  es: { account: "Cuenta", profile: "Mi perfil", settings: "Perfil y privacidad", workspace: "Espacio de embajadores" },
  fr: { account: "Compte", profile: "Mon profil", settings: "Profil et confidentialité", workspace: "Espace ambassadeur" },
  de: { account: "Konto", profile: "Mein Profil", settings: "Profil und Datenschutz", workspace: "Ambassador-Bereich" },
  pt: { account: "Conta", profile: "O meu perfil", settings: "Perfil e privacidade", workspace: "Área de embaixadores" },
};
export function homeHeaderCopy(locale) { return copy[locale] || copy.en; }
