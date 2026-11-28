import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { ArrowRight, CheckCircle2, Shield } from "lucide-react";
import { CourtArtwork, CourtMark } from "./CourtArtwork";
import { isSupabaseConfigured, supabase } from "./supabase";

export function AuthGate({ children }: { children: (session: Session) => React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [recoveringPassword, setRecoveringPassword] = useState(false);
  const [sessionError, setSessionError] = useState("");

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) setSessionError(error.message);
      setSession(data.session);
      setLoading(false);
    }).catch((error: unknown) => {
      setSessionError(error instanceof Error ? error.message : "No se pudo validar la sesión.");
      setLoading(false);
    });

    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (event === "PASSWORD_RECOVERY") setRecoveringPassword(true);
      setLoading(false);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  if (!isSupabaseConfigured || !supabase) {
    return <ConfigurationScreen />;
  }
  if (loading) {
    return <AccessLayout><section className="login-card" role="status"><h2>Cargando sesión…</h2></section></AccessLayout>;
  }
  if (sessionError) {
    return <AccessLayout><section className="login-card"><h2>No se pudo iniciar</h2><p role="alert">{sessionError}</p><button className="button outline full" onClick={() => window.location.reload()}>Volver a intentar</button></section></AccessLayout>;
  }
  if (recoveringPassword && session) {
    return <PasswordUpdateScreen onDone={() => setRecoveringPassword(false)} />;
  }
  if (!session) {
    return <AuthScreen />;
  }
  return <>{children(session)}</>;
}

function ConfigurationScreen() {
  return (
    <AccessLayout>
      <section className="login-card" aria-labelledby="access-unavailable">
        <span className="access-status-icon"><Shield size={25} aria-hidden="true" /></span>
        <h2 id="access-unavailable">El acceso todavía no está disponible</h2>
        <p>Esta versión del sitio no tiene habilitada la conexión para iniciar sesión o crear una cuenta.</p>
      </section>
    </AccessLayout>
  );
}

function AccessLayout({ children }: { children: ReactNode }) {
  return (
    <main className="login-screen">
      <div className="login-layout">
        <section className="login-hero" aria-labelledby="access-heading">
          <div className="login-brand"><CourtMark /><span>PÁDEL <i aria-hidden="true">/</i> TENIS</span></div>
          <div className="login-hero-copy">
            <p className="eyebrow">COMUNIDAD DE CANCHA · ARGENTINA</p>
            <h1 id="access-heading">El próximo partido <em>empieza acá.</em></h1>
            <p>Encontrá con quién jugar al pádel o al tenis y organizá tu próximo encuentro.</p>
          </div>
          <CourtArtwork className="login-court" />
        </section>
        <div className="login-content">{children}</div>
      </div>
    </main>
  );
}

function AuthScreen() {
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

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
        const name = String(form.get("name") ?? "").trim();
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: name } },
        });
        if (signUpError) throw signUpError;
        setMessage("Cuenta creada. Revisá tu correo para verificar la dirección.");
      } else if (mode === "reset") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/`,
        });
        if (resetError) throw resetError;
        setMessage("Si existe una cuenta con ese correo, recibirás un enlace para restablecer la contraseña.");
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo completar el acceso.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccessLayout>
        <form className="login-card" onSubmit={submit}>
          <span className="pill lime">{mode === "login" ? "INICIAR SESIÓN" : mode === "signup" ? "CREAR CUENTA" : "RECUPERAR ACCESO"}</span>
          <h2>{mode === "login" ? "Entrá a la cancha" : mode === "signup" ? "Creá tu cuenta" : "Restablecé tu contraseña"}</h2>
          {mode === "reset" && <p>Te enviaremos instrucciones al correo de tu cuenta.</p>}
          {mode === "signup" && <label className="field-label">Tu nombre<input name="name" required minLength={2} maxLength={80} autoComplete="name" /></label>}
          <label className="field-label">Correo electrónico<input name="email" type="email" required autoComplete="email" /></label>
          {mode !== "reset" && <label className="field-label">Contraseña<input name="password" type="password" required minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>}
          {error && <small role="alert" style={{ color: "var(--danger)" }}>{error}</small>}
          {message && <small role="status" style={{ color: "var(--primary)" }}><CheckCircle2 size={14} /> {message}</small>}
          <button className="button primary full" type="submit" disabled={busy}>{mode === "login" ? "Iniciar sesión" : mode === "signup" ? "Crear cuenta" : "Enviar enlace"} <ArrowRight size={17} /></button>
          {mode === "login" && <button className="button outline full" type="button" onClick={() => setMode("reset")} disabled={busy}>Olvidé mi contraseña</button>}
          <button className="button outline full" type="button" onClick={() => setMode(mode === "signup" ? "login" : "signup")} disabled={busy}>
            {mode === "signup" ? "Ya tengo una cuenta" : "Crear una cuenta nueva"}
          </button>
        </form>
    </AccessLayout>
  );
}

function PasswordUpdateScreen({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);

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
      window.history.replaceState({}, document.title, window.location.pathname);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo actualizar la contraseña.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccessLayout>
      <form className="login-card" onSubmit={submit}>
        <h2>Nueva contraseña</h2>
        {complete ? <><p>La contraseña se actualizó correctamente.</p><button className="button primary full" type="button" onClick={onDone}>Continuar</button></> : <>
          <label className="field-label">Contraseña nueva<input name="password" type="password" minLength={8} required autoComplete="new-password" /></label>
          <label className="field-label">Repetí la contraseña<input name="confirmation" type="password" minLength={8} required autoComplete="new-password" /></label>
          {error && <small role="alert" style={{ color: "var(--danger)" }}>{error}</small>}
          <button className="button primary full" type="submit" disabled={busy}>{busy ? "Actualizando..." : "Guardar contraseña"}</button>
        </>}
      </form>
    </AccessLayout>
  );
}
