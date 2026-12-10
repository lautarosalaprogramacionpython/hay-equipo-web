/**
 * @param {unknown} error
 * @param {string} fallback
 */
export function authErrorMessage(error, fallback) {
  /** @type {{code?: unknown, message?: unknown, status?: unknown}} */
  const metadata = error && typeof error === "object" ? error : {};
  const rawMessage = error instanceof Error ? error.message : metadata.message;
  const detail = typeof rawMessage === "string" ? rawMessage.toLowerCase() : "";
  const code = typeof metadata.code === "string" ? metadata.code.toLowerCase() : "";
  const status = typeof metadata.status === "number" ? metadata.status : 0;
  if (detail.includes("contraseñas no coinciden")) return "Las contraseñas no coinciden.";
  if (detail.includes("redirect") || detail.includes("allow list") || detail.includes("not allowed")) {
    return "Supabase rechazó la URL de retorno. Revisá la configuración de URLs permitidas del proyecto.";
  }
  if (status === 429 || /rate.?limit|too many requests/.test(`${detail} ${code}`)) {
    return "Supabase bloqueó temporalmente los intentos de acceso o envío de correo. Esperá unos minutos antes de volver a intentar y evitá reenviar el formulario varias veces. Si la cuenta ya se creó, iniciá sesión o pedí la verificación más tarde.";
  }
  if (detail.includes("weak password") || detail.includes("password should")) {
    return "La contraseña no cumple los requisitos de seguridad de Supabase.";
  }
  if (detail.includes("invalid email")) return "Ingresá un correo electrónico válido.";
  if ((detail.includes("provider") || code.includes("provider"))
    && (detail.includes("not enabled") || detail.includes("unsupported") || code.includes("disabled"))) {
    return "Google todavía no está activado en Supabase.";
  }
  return fallback;
}
