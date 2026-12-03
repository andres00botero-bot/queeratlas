// Provider details belong in monitoring, never in the member-facing dialog.
const copy = {
  en: {
    failed: "We couldn't send your email right now. Please try again later. If it still doesn't arrive, contact admin@queeratlas.app.",
    uncertain: "We couldn't confirm that your email was sent. Please wait a minute before trying again. If no email arrives, contact admin@queeratlas.app.",
    limited: "Please wait a few minutes before requesting another email.",
    invalid: "Please enter a valid email address.",
  },
  es: {
    failed: "No pudimos enviar tu correo ahora. Inténtalo más tarde. Si sigue sin llegar, contacta con admin@queeratlas.app.",
    uncertain: "No pudimos confirmar el envío del correo. Espera un minuto antes de volver a intentarlo. Si no llega, contacta con admin@queeratlas.app.",
    limited: "Espera unos minutos antes de solicitar otro correo.",
    invalid: "Introduce una dirección de correo válida.",
  },
  fr: {
    failed: "Nous n’avons pas pu envoyer votre e-mail. Réessayez plus tard. S’il n’arrive toujours pas, contactez admin@queeratlas.app.",
    uncertain: "Nous n’avons pas pu confirmer l’envoi de votre e-mail. Attendez une minute avant de réessayer. Si aucun e-mail n’arrive, contactez admin@queeratlas.app.",
    limited: "Patientez quelques minutes avant de demander un autre e-mail.",
    invalid: "Saisissez une adresse e-mail valide.",
  },
  de: {
    failed: "Wir konnten deine E-Mail gerade nicht senden. Versuche es später erneut. Falls sie weiterhin nicht ankommt, kontaktiere admin@queeratlas.app.",
    uncertain: "Wir konnten den Versand deiner E-Mail nicht bestätigen. Warte eine Minute, bevor du es erneut versuchst. Falls keine E-Mail ankommt, kontaktiere admin@queeratlas.app.",
    limited: "Warte bitte einige Minuten, bevor du eine weitere E-Mail anforderst.",
    invalid: "Bitte gib eine gültige E-Mail-Adresse ein.",
  },
  pt: {
    failed: "Não foi possível enviar o e-mail agora. Tenta novamente mais tarde. Se continuar sem chegar, contacta admin@queeratlas.app.",
    uncertain: "Não foi possível confirmar o envio do e-mail. Espera um minuto antes de tentar novamente. Se não chegar nenhum e-mail, contacta admin@queeratlas.app.",
    limited: "Espera alguns minutos antes de pedir outro e-mail.",
    invalid: "Introduz um endereço de e-mail válido.",
  },
};

export function authEmailErrorMessage(error, locale = "en") {
  const messages = copy[String(locale).toLowerCase().split("-")[0]] || copy.en;
  const code = String(error?.code || "");
  const status = Number(error?.status);
  if (status === 429 || ["over_email_send_rate_limit", "over_request_rate_limit"].includes(code)) return messages.limited;
  if (["email_address_invalid", "validation_failed"].includes(code)) return messages.invalid;
  if (error?.name === "SupabaseUnavailableError" || error?.name === "AuthRetryableFetchError" || code === "request_timeout" || [502, 503, 504].includes(status)) return messages.uncertain;
  return messages.failed;
}
