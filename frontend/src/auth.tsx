import { useEffect, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { ArrowRight, CheckCircle2, Shield } from "lucide-react";
import { isSupabaseConfigured, supabase } from "./supabase";

export function AuthGate({ children }: { children: (session: Session) => React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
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
  const [mode, setMode] = useState<"login" | "signup">("login");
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
      <div className="login-brand"><div className="brand-mark"><span>HE</span><i /></div><strong>hay equipo</strong></div>
      <div className="login-layout">
        <div className="login-hero">
          <div className="eyebrow"><span className="live-dot" /> UNA COMUNIDAD QUE SE MUEVE</div>
          <h1>El próximo partido <em>empieza acá.</em></h1>
          <p>Encontrá jugadores, armá tu equipo y hacé que el deporte pase de idea a cancha.</p>
        </div>
        <form className="login-card" onSubmit={submit}>
          <span className="pill lime">{mode === "login" ? "INICIAR SESIÓN" : "CREAR CUENTA"}</span>
          <h2>{mode === "login" ? "Entrá a la cancha" : "Sumate a Hay Equipo"}</h2>
          {mode === "signup" && <label className="field-label">Tu nombre<input name="name" required minLength={2} maxLength={80} autoComplete="name" /></label>}
          <label className="field-label">Correo electrónico<input name="email" type="email" required autoComplete="email" /></label>
          <label className="field-label">Contraseña<input name="password" type="password" required minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
          {error && <small role="alert" style={{ color: "var(--danger)" }}>{error}</small>}
          {message && <small role="status" style={{ color: "var(--primary)" }}><CheckCircle2 size={14} /> {message}</small>}
          <button className="button primary full" type="submit" disabled={busy}>{mode === "login" ? "Iniciar sesión" : "Crear cuenta"} <ArrowRight size={17} /></button>
          <button className="button outline full" type="button" onClick={() => setMode(mode === "login" ? "signup" : "login")} disabled={busy}>
            {mode === "login" ? "Crear una cuenta nueva" : "Ya tengo una cuenta"}
          </button>
        </form>
      </div>
    </div>
  );
}
