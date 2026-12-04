export function isPasswordRecoveryLocation(location) {
  const hash = String(location?.hash || "").replace(/^#/, "");
  return new URLSearchParams(hash).get("type") === "recovery";
}

// Recovery authenticates a session too. Ordinary sign-in events must not
// dismiss the password form while Supabase finishes hydrating that session.
export function createPasswordRecoveryState(initial = false) {
  let active = Boolean(initial);
  return {
    isActive: () => active,
    handleAuthEvent(event) {
      if (event === "PASSWORD_RECOVERY") active = true;
      if (event === "SIGNED_OUT") active = false;
      return active;
    },
    complete() { active = false; },
    cancel() { active = false; },
  };
}
