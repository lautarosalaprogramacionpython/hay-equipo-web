import { useEffect, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Shield } from "lucide-react";
import { CourtArtwork } from "./CourtArtwork";
import {
  clearAuthCallbackUrl,
  getAuthRedirectUrl,
  hasAuthCallbackError,
  type AuthRedirectFlow,
} from "./authRedirect";
import { isSupabaseConfigured, supabase } from "./supabase";

function authRedirectUrl(flow: AuthRedirectFlow): string {
  return getAuthRedirectUrl(flow, {
    baseUrl: import.meta.env.BASE_URL,
    origin: window.location.origin,
    publicSiteUrl: import.meta.env.VITE_PUBLIC_SITE_URL,
    isProduction: import.meta.env.PROD,
  });
}

const googleAuthEnabled = import.meta.env.VITE_GOOGLE_OAUTH_ENABLED === "true";

export function AuthGate({ children }: { children: (session: Session) => React.ReactNode }) {
  const [callbackFlow] = useState<AuthRedirectFlow | null>(() => {
    const flow = new URLSearchParams(window.location.search).get("auth_flow");
    return flow === "signup" || flow === "recovery" || flow === "oauth" || flow === "callback" ? flow : null;
  });
  const [callbackHasCode] = useState(() => new URLSearchParams(window.location.search).has("code"));
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [recoveringPassword, setRecoveringPassword] = useState(false);
  const [emailConfirmed, setEmailConfirmed] = useState(false);
  const [sessionError, setSessionError] = useState("");
  const [callbackError, setCallbackError] = useState(() =>
    hasAuthCallbackError() ? "No se pudo completar el acceso. El enlace puede haber vencido o ya haberse utilizado." : "",
  );

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    if (hasAuthCallbackError()) clearAuthCallbackUrl();

    let sessionResolvedByEvent = false;
    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (
        event === "INITIAL_SESSION" &&
        callbackFlow === "recovery" &&
        callbackHasCode &&
        !nextSession
      ) {
        return;
      }

      sessionResolvedByEvent = true;
      setSession(nextSession);
      if (event === "PASSWORD_RECOVERY") {
        setRecoveringPassword(true);
        setCallbackError("");
        clearAuthCallbackUrl();
      } else if (event === "SIGNED_IN" && nextSession) {
        setRecoveringPassword(false);
        setCallbackError("");
        if (callbackFlow === "signup" && callbackHasCode && nextSession.user.email_confirmed_at) {
          setEmailConfirmed(true);
        }
        clearAuthCallbackUrl();
      } else if (
        event === "INITIAL_SESSION" &&
        callbackFlow === "recovery" &&
        !callbackHasCode &&
        !nextSession
      ) {
        setCallbackError("El enlace para recuperar la contraseña venció o no es válido. Solicitá uno nuevo.");
        clearAuthCallbackUrl();
      }
      setLoading(false);
    });

    void supabase.auth.getSession().then(({ data: sessionData, error }) => {
      if (error) setSessionError("No pudimos comprobar la sesión. Revisá tu conexión e intentá nuevamente.");
      if (!sessionResolvedByEvent) setSession(sessionData.session);
      if (callbackFlow === "recovery" && !sessionData.session) {
        setCallbackError("El enlace para recuperar la contraseña venció o no es válido. Solicitá uno nuevo.");
        clearAuthCallbackUrl();
      }
      setLoading(false);
    }).catch(() => {
      setSessionError("No pudimos comprobar la sesión. Revisá tu conexión e intentá nuevamente.");
      setLoading(false);
    });

    return () => data.subscription.unsubscribe();
  }, [callbackFlow, callbackHasCode]);

  if (!isSupabaseConfigured || !supabase) {
    return <ConfigurationScreen />;
  }
  if (loading) {
    return <div className="login-screen"><div className="login-card"><h2>Cargando sesión...</h2></div></div>;
  }
  if (sessionError) {
    return <div className="login-screen"><div className="login-card"><h2>No se pudo iniciar</h2><p>{sessionError}</p><button className="button outline full" onClick={() => window.location.reload()}>Volver a intentar</button></div></div>;
  }
  if (callbackError && !session) {
    return <AuthCallbackErrorScreen message={callbackError} />;
  }
  if (recoveringPassword && session) {
    return <PasswordUpdateScreen onDone={() => setRecoveringPassword(false)} />;
  }
  if (!session) {
    return <AuthScreen />;
  }
  if (emailConfirmed) {
    return <AuthSuccessScreen onContinue={() => setEmailConfirmed(false)} />;
  }
  return <>{children(session)}</>;
}

function AuthCallbackErrorScreen({ message }: { message: string }) {
  return (
    <div className="login-screen">
      <div className="login-card">
        <h2>No se pudo completar el acceso</h2>
        <p>{message}</p>
        <a className="button primary full" href={import.meta.env.BASE_URL}>Volver al inicio de sesión</a>
      </div>
    </div>
  );
}

function AuthSuccessScreen({ onContinue }: { onContinue: () => void }) {
  return (
    <div className="login-screen">
      <div className="login-card">
        <CheckCircle2 size={28} />
        <h2>Correo confirmado</h2>
        <p>Tu cuenta está activa. Ya podés entrar a Hay Equipo.</p>
        <button className="button primary full" type="button" onClick={onContinue}>Continuar a mi perfil</button>
      </div>
    </div>
  );
}

function ConfigurationScreen() {
  return (
    <div className="login-screen">
      <div className="login-layout">
        <section className="login-card">
          <Shield size={28} />
          <h2>Conectá Supabase</h2>
          <p>Esta instancia todavía no tiene credenciales públicas configuradas.</p>
          <small>Creá <code>frontend/.env.local</code> con <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>, luego reiniciá Vite.</small>
        </section>
      </div>
    </div>
  );
}

function AuthScreen() {
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");

    try {
      if (!supabase) throw new Error("Supabase no está configurado.");
      if (mode === "signup") {
        const confirmation = String(form.get("password_confirmation") ?? "");
        if (password !== confirmation) throw new Error("Las contraseñas no coinciden.");
        const name = String(form.get("name") ?? "").trim();
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: name },
            emailRedirectTo: authRedirectUrl("signup"),
          },
        });
        if (signUpError) throw signUpError;
        if (data.user?.identities?.length === 0) {
          setPendingConfirmationEmail(email);
          setMessage("Ese correo ya tiene una cuenta. Iniciá sesión o restablecé la contraseña; si todavía no lo verificaste, podés reenviar el enlace.");
        } else if (data.session) {
          setPendingConfirmationEmail("");
          setMessage("Cuenta creada y sesión iniciada.");
        } else if (data.user) {
          setPendingConfirmationEmail(email);
          setMessage("Te enviamos un enlace de verificación. Confirmá el correo antes de iniciar sesión.");
        } else {
          throw new Error("Supabase no devolvió la cuenta creada. Intentá nuevamente.");
        }
      } else if (mode === "reset") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: authRedirectUrl("recovery"),
        });
        if (resetError) throw resetError;
        setMessage("Si existe una cuenta con ese correo, recibirás un enlace para restablecer la contraseña.");
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError?.code === "email_not_confirmed" || signInError?.message.toLowerCase().includes("email not confirmed")) {
          setPendingConfirmationEmail(email);
          setMessage("Tu correo todavía no está verificado. Revisá tu bandeja o pedí un nuevo enlace.");
        } else if (signInError?.code === "invalid_credentials") {
          setPendingConfirmationEmail(email);
          setError("El correo o la contraseña no coinciden. Si acabás de registrarte, podés reenviar la verificación; si ya verificaste tu correo, restablecé la contraseña.");
        } else if (signInError) {
          throw signInError;
        }
      }
    } catch (caught) {
      setError(authErrorMessage(caught, "No se pudo completar el acceso. Revisá los datos e intentá nuevamente."));
    } finally {
      setBusy(false);
    }
  }

  async function resendConfirmation() {
    if (!supabase || !pendingConfirmationEmail) return;
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: pendingConfirmationEmail,
        options: { emailRedirectTo: authRedirectUrl("signup") },
      });
      if (resendError) throw resendError;
      setMessage("Si la cuenta está pendiente de verificación, enviamos un nuevo enlace. Revisá también la carpeta de spam.");
    } catch (caught) {
      setError(authErrorMessage(caught, "No se pudo reenviar el correo de verificación."));
    } finally {
      setBusy(false);
    }
  }

  async function continueWithGoogle() {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      if (!supabase) throw new Error("Supabase no está configurado.");
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: authRedirectUrl("oauth") },
      });
      if (oauthError) throw oauthError;
    } catch (caught) {
      setError(authErrorMessage(caught, "No se pudo iniciar sesión con Google. Intentá nuevamente."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-screen">
      <div className="login-layout">
        <section className="login-hero">
          <div className="login-hero-top">
            <a className="login-brand" href={import.meta.env.BASE_URL} aria-label="Hay Equipo, inicio">
              <img src={`${import.meta.env.BASE_URL}cancha-mark.svg`} alt="" />
              <span>hay equipo</span>
            </a>
            <span className="login-sports"><b>PÁDEL</b><i>/</i><b>TENIS</b></span>
          </div>
          <div className="login-hero-copy">
            <div className="eyebrow"><span className="live-dot" /> COMUNIDAD DE CANCHA · ARGENTINA</div>
            <h1><span>El próximo<br />partido</span><em>empieza acá.</em></h1>
            <p>Encontrá con quién jugar al pádel o al tenis y organizá tu próximo encuentro.</p>
          </div>
          <CourtArtwork className="login-court-art" />
          <span className="login-hero-caption">UNA COMUNIDAD QUE SE MUEVE</span>
        </section>
        <form className="login-card" onSubmit={submit}>
          <span className="pill lime">{mode === "login" ? "INICIAR SESIÓN" : mode === "signup" ? "CREAR CUENTA" : "RECUPERAR ACCESO"}</span>
          <h2>{mode === "login" ? "Entrá a la cancha" : mode === "signup" ? "Sumate a Hay Equipo" : "Restablecé tu contraseña"}</h2>
          {mode !== "reset" && <>
            {googleAuthEnabled ? (
              <button className="button outline full google-button" type="button" onClick={continueWithGoogle} disabled={busy}>
                <span className="google-mark" aria-hidden="true">G</span>
                Continuar con Google
              </button>
            ) : (
              <div className="google-unavailable" role="status">
                <b>Google todavía no está habilitado</b>
                <span>Mientras tanto, podés entrar o crear tu cuenta con correo y contraseña.</span>
              </div>
            )}
            <small className="auth-divider">o continuá con tu correo</small>
          </>}
          {mode === "reset" && <p>Te enviaremos instrucciones al correo de tu cuenta.</p>}
          {mode === "signup" && <label className="field-label">Tu nombre<input name="name" required minLength={2} maxLength={80} autoComplete="name" /></label>}
          <label className="field-label">Correo electrónico<input name="email" type="email" required autoComplete="email" /></label>
          {mode !== "reset" && <PasswordField name="password" label="Contraseña" autoComplete={mode === "login" ? "current-password" : "new-password"} />}
          {mode === "signup" && <PasswordField name="password_confirmation" label="Repetí la contraseña" autoComplete="new-password" />}
          {error && <small role="alert" style={{ color: "var(--danger)" }}>{error}</small>}
          {message && <small role="status" style={{ color: "var(--primary)" }}><CheckCircle2 size={14} /> {message}</small>}
          <button className="button primary full" type="submit" disabled={busy}>{mode === "login" ? "Iniciar sesión" : mode === "signup" ? "Crear cuenta" : "Enviar enlace"} <ArrowRight size={17} /></button>
          {pendingConfirmationEmail && <button className="button outline full" type="button" onClick={resendConfirmation} disabled={busy}>{busy ? "Enviando..." : "Reenviar correo de verificación"}</button>}
          {mode === "login" && <button className="button outline full" type="button" onClick={() => setMode("reset")} disabled={busy}>Olvidé mi contraseña</button>}
          <button className="button outline full" type="button" onClick={() => setMode(mode === "signup" ? "login" : "signup")} disabled={busy}>
            {mode === "signup" ? "Ya tengo una cuenta" : "Crear una cuenta nueva"}
          </button>
        </form>
      </div>
    </div>
  );
}

function authErrorMessage(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  if (message.includes("contraseñas no coinciden")) {
    return "Las contraseñas no coinciden.";
  }
  if (message.includes("redirect") || message.includes("allow list") || message.includes("not allowed")) {
    return "Supabase rechazó la URL de retorno. Revisá la configuración de URLs permitidas del proyecto.";
  }
  if (message.includes("rate limit") || message.includes("too many requests")) {
    return "Se hicieron demasiados intentos. Esperá unos minutos e intentá nuevamente.";
  }
  if (message.includes("weak password") || message.includes("password should")) {
    return "La contraseña no cumple los requisitos de seguridad de Supabase.";
  }
  if (message.includes("invalid email")) {
    return "Ingresá un correo electrónico válido.";
  }
  if (message.includes("provider") && (message.includes("not enabled") || message.includes("unsupported"))) {
    return "Google todavía no está activado en Supabase.";
  }
  return fallback;
}

function PasswordField({ name, label, autoComplete }: {
  name: string;
  label: string;
  autoComplete: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="field-label">
      {label}
      <span className="password-control">
        <input name={name} type={visible ? "text" : "password"} required minLength={8} autoComplete={autoComplete} />
        <button
          className="password-toggle"
          type="button"
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </span>
    </label>
  );
}

function PasswordUpdateScreen({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);

  async function returnToLogin() {
    setError("");
    setBusy(true);
    try {
      if (!supabase) throw new Error("Supabase no está configurado.");
      const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
      if (signOutError) throw signOutError;
      onDone();
    } catch {
      setError("La contraseña se actualizó, pero no se pudo cerrar esta sesión. Volvé al inicio e intentá salir nuevamente.");
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const values = new FormData(event.currentTarget);
    const password = String(values.get("password") ?? "");
    const confirmation = String(values.get("confirmation") ?? "");
    if (password.length < 8 || password !== confirmation) {
      setError(password !== confirmation ? "Las contraseñas no coinciden." : "Usá al menos 8 caracteres.");
      return;
    }

    setBusy(true);
    try {
      if (!supabase) throw new Error("Supabase no está configurado.");
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setComplete(true);
      clearAuthCallbackUrl();
    } catch (caught) {
      setError(authErrorMessage(caught, "No se pudo actualizar la contraseña. Revisá los datos e intentá nuevamente."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-screen">
      <form className="login-card" onSubmit={submit}>
        <h2>Nueva contraseña</h2>
        {complete ? <><p>La contraseña se actualizó correctamente.</p>{error && <small role="alert" style={{ color: "var(--danger)" }}>{error}</small>}<button className="button primary full" type="button" onClick={returnToLogin} disabled={busy}>{busy ? "Cerrando sesión..." : "Volver al inicio de sesión"}</button></> : <>
          <PasswordField name="password" label="Contraseña nueva" autoComplete="new-password" />
          <PasswordField name="confirmation" label="Repetí la contraseña" autoComplete="new-password" />
          {error && <small role="alert" style={{ color: "var(--danger)" }}>{error}</small>}
          <button className="button primary full" type="submit" disabled={busy}>{busy ? "Actualizando..." : "Guardar contraseña"}</button>
        </>}
      </form>
    </div>
  );
}
