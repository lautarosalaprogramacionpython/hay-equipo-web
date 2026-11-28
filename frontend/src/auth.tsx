import { useEffect, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Shield } from "lucide-react";
import { CourtArtwork } from "./CourtArtwork";
import { isSupabaseConfigured, supabase } from "./supabase";

const authRedirectUrl = new URL(import.meta.env.BASE_URL, window.location.origin).toString();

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
    return <div className="login-screen"><div className="login-card"><h2>Cargando sesión...</h2></div></div>;
  }
  if (sessionError) {
    return <div className="login-screen"><div className="login-card"><h2>No se pudo iniciar</h2><p>{sessionError}</p><button className="button outline full" onClick={() => window.location.reload()}>Volver a intentar</button></div></div>;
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
          options: {
            data: { display_name: name },
            emailRedirectTo: authRedirectUrl,
          },
        });
        if (signUpError) throw signUpError;
        setMessage("Cuenta creada. Revisá tu correo para verificar la dirección.");
      } else if (mode === "reset") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: authRedirectUrl,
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
          {mode === "reset" && <p>Te enviaremos instrucciones al correo de tu cuenta.</p>}
          {mode === "signup" && <label className="field-label">Tu nombre<input name="name" required minLength={2} maxLength={80} autoComplete="name" /></label>}
          <label className="field-label">Correo electrónico<input name="email" type="email" required autoComplete="email" /></label>
          {mode !== "reset" && <PasswordField name="password" label="Contraseña" autoComplete={mode === "login" ? "current-password" : "new-password"} />}
          {error && <small role="alert" style={{ color: "var(--danger)" }}>{error}</small>}
          {message && <small role="status" style={{ color: "var(--primary)" }}><CheckCircle2 size={14} /> {message}</small>}
          <button className="button primary full" type="submit" disabled={busy}>{mode === "login" ? "Iniciar sesión" : mode === "signup" ? "Crear cuenta" : "Enviar enlace"} <ArrowRight size={17} /></button>
          {mode === "login" && <button className="button outline full" type="button" onClick={() => setMode("reset")} disabled={busy}>Olvidé mi contraseña</button>}
          <button className="button outline full" type="button" onClick={() => setMode(mode === "signup" ? "login" : "signup")} disabled={busy}>
            {mode === "signup" ? "Ya tengo una cuenta" : "Crear una cuenta nueva"}
          </button>
        </form>
      </div>
    </div>
  );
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
    <div className="login-screen">
      <form className="login-card" onSubmit={submit}>
        <h2>Nueva contraseña</h2>
        {complete ? <><p>La contraseña se actualizó correctamente.</p><button className="button primary full" type="button" onClick={onDone}>Continuar</button></> : <>
          <PasswordField name="password" label="Contraseña nueva" autoComplete="new-password" />
          <PasswordField name="confirmation" label="Repetí la contraseña" autoComplete="new-password" />
          {error && <small role="alert" style={{ color: "var(--danger)" }}>{error}</small>}
          <button className="button primary full" type="submit" disabled={busy}>{busy ? "Actualizando..." : "Guardar contraseña"}</button>
        </>}
      </form>
    </div>
  );
}
