function normalizedBasePath(baseUrl, origin) {
  const parsed = new URL(baseUrl, `${origin}/`);
  if (parsed.origin !== origin || parsed.search || parsed.hash) {
    throw new Error("La ruta base de la aplicación no es válida.");
  }

  const segments = parsed.pathname.split("/").filter(Boolean);
  return segments.length ? `/${segments.join("/")}/` : "/";
}

/**
 * @param {"signup" | "recovery" | "oauth" | "callback"} flow
 * @param {{ baseUrl: string, origin: string, publicSiteUrl?: string, isProduction: boolean }} environment
 */
export function getAuthRedirectUrl(flow, environment) {
  const origin = new URL(environment.origin).origin;
  const basePath = normalizedBasePath(environment.baseUrl, origin);
  let redirectUrl;

  if (!environment.isProduction) {
    redirectUrl = new URL(basePath, origin);
  } else {
    if (!environment.publicSiteUrl?.trim()) {
      throw new Error("Falta configurar la URL pública de autenticación.");
    }

    redirectUrl = new URL(environment.publicSiteUrl);
    if (
      redirectUrl.protocol !== "https:" ||
      redirectUrl.origin !== origin ||
      normalizedBasePath(redirectUrl.pathname, origin) !== basePath ||
      redirectUrl.search ||
      redirectUrl.hash
    ) {
      throw new Error("La URL pública de autenticación no coincide con el sitio desplegado.");
    }
    redirectUrl.pathname = basePath;
  }

  redirectUrl.searchParams.set("auth_flow", flow);
  return redirectUrl.toString();
}

export function clearAuthCallbackUrl() {
  const url = new URL(window.location.href);
  for (const key of ["auth_flow", "code", "error", "error_code", "error_description", "error_message"]) {
    url.searchParams.delete(key);
  }

  const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
  if (["access_token", "refresh_token", "code", "error", "error_description"].some((key) => hashParams.has(key))) {
    url.hash = "";
  }

  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
}

export function hasAuthCallbackError() {
  const url = new URL(window.location.href);
  const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
  return ["error", "error_code", "error_description", "error_message"].some(
    (key) => url.searchParams.has(key) || hashParams.has(key),
  );
}
