import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CircleAlert,
  LogOut,
  MapPin,
  MessageSquareText,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { CourtArtwork } from "./CourtArtwork";
import { supabase } from "./supabase";
import "./product.css";

type Sport = "padel" | "tennis";
type MatchStatus = "proposed" | "confirmed" | "completed" | "cancelled";
type Tab = "wall" | "matches" | "players" | "profile";

interface Profile {
  id: string;
  display_name: string;
  bio: string;
  approximate_zone: string | null;
}

interface PlayerSport {
  id: string;
  player_id: string;
  sport: Sport;
  level: string | null;
  modality: string | null;
  dominant_hand: string | null;
  years_playing: number | null;
}

interface Match {
  id: string;
  creator_id: string;
  sport: Sport;
  modality: string;
  zone: string;
  scheduled_at: string;
  level: string | null;
  status: MatchStatus;
  invitation_token: string;
  max_participants: number;
}

interface Participant {
  match_id: string;
  player_id: string;
  attendance_status: string;
}

interface FeedPost {
  id: string;
  author_id: string;
  caption: string;
  created_at: string;
  authorName: string;
}

interface DirectoryPlayer extends Profile {
  sports: PlayerSport[];
}

const sportNames: Record<Sport, string> = { padel: "Pádel", tennis: "Tenis" };
const levelOptions = ["Inicial", "Principiante", "Intermedio", "Avanzado"];
const modalityNames: Record<string, string> = {
  singles: "Individual",
  doubles: "Dobles",
};

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Ocurrió un error inesperado.";
}

function localDateTimeDefault(): string {
  const date = new Date(Date.now() + 2 * 60 * 60 * 1000);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("es-AR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function ProductApp({ session }: { session: Session }) {
  const [tab, setTab] = useState<Tab>("wall");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [sports, setSports] = useState<PlayerSport[]>([]);
  const [players, setPlayers] = useState<DirectoryPlayer[]>([]);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [participants, setParticipants] = useState<Record<string, Participant[]>>({});
  const [playerNames, setPlayerNames] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [matchFormOpen, setMatchFormOpen] = useState(false);
  const [postDraft, setPostDraft] = useState("");
  const [sportFilter, setSportFilter] = useState<"all" | Sport>("all");
  const [refreshIndex, setRefreshIndex] = useState(0);

  const displayName = profile?.display_name || String(session.user.user_metadata?.display_name || "Jugador");

  const loadData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError("");

    try {
      const [profileResult, sportsResult, directoryResult, directorySportsResult, matchResult, postResult] =
        await Promise.all([
          supabase.from("profiles").select("id,display_name,bio,approximate_zone").eq("id", session.user.id).maybeSingle(),
          supabase.from("player_sports").select("id,player_id,sport,level,modality,dominant_hand,years_playing").eq("player_id", session.user.id),
          supabase.from("profiles").select("id,display_name,bio,approximate_zone").neq("id", session.user.id).order("display_name").limit(100),
          supabase.from("player_sports").select("id,player_id,sport,level,modality,dominant_hand,years_playing").neq("player_id", session.user.id),
          supabase.from("matches").select("id,creator_id,sport,modality,zone,scheduled_at,level,status,invitation_token,max_participants").gte("scheduled_at", new Date().toISOString()).neq("status", "cancelled").order("scheduled_at").limit(100),
          supabase.from("posts").select("id,author_id,caption,created_at").order("created_at", { ascending: false }).limit(50),
        ]);

      for (const result of [profileResult, sportsResult, directoryResult, directorySportsResult, matchResult, postResult]) {
        if (result.error) throw result.error;
      }

      let ownProfile = profileResult.data as Profile | null;
      if (!ownProfile) {
        const { data: createdProfile, error: createProfileError } = await supabase
          .from("profiles")
          .insert({
            id: session.user.id,
            display_name: String(session.user.user_metadata?.display_name || "Jugador"),
          })
          .select("id,display_name,bio,approximate_zone")
          .single();
        if (createProfileError) throw createProfileError;
        ownProfile = createdProfile as Profile;
      }
      const ownSports = (sportsResult.data ?? []) as PlayerSport[];
      const directoryProfiles = (directoryResult.data ?? []) as Profile[];
      const directorySports = (directorySportsResult.data ?? []) as PlayerSport[];
      const foundMatches = (matchResult.data ?? []) as Match[];
      const foundPosts = (postResult.data ?? []) as Omit<FeedPost, "authorName">[];
      const sportsByPlayer = new Map<string, PlayerSport[]>();
      for (const item of directorySports) {
        const current = sportsByPlayer.get(item.player_id) ?? [];
        current.push(item);
        sportsByPlayer.set(item.player_id, current);
      }

      setProfile(ownProfile);
      setSports(ownSports);
      setPlayers(directoryProfiles.map((player) => ({
        ...player,
        sports: sportsByPlayer.get(player.id) ?? [],
      })));
      setMatches(foundMatches);
      if (foundPosts.length) {
        const authorIds = [...new Set(foundPosts.map((post) => post.author_id))];
        const authorsResult = await supabase
          .from("profiles")
          .select("id,display_name")
          .in("id", authorIds);
        if (authorsResult.error) throw authorsResult.error;
        const authors = Object.fromEntries(
          (authorsResult.data ?? []).map((author) => [author.id, author.display_name]),
        );
        setPosts(foundPosts.map((post) => ({
          ...post,
          authorName: authors[post.author_id] ?? "Jugador",
        })));
      } else {
        setPosts([]);
      }

      if (foundMatches.length) {
        const participantResult = await supabase
          .from("match_participants")
          .select("match_id,player_id,attendance_status")
          .in("match_id", foundMatches.map((item) => item.id));
        if (participantResult.error) throw participantResult.error;
        const participantMap: Record<string, Participant[]> = {};
        for (const row of (participantResult.data ?? []) as Participant[]) {
          participantMap[row.match_id] = [...(participantMap[row.match_id] ?? []), row];
        }
        setParticipants(participantMap);
        const participantIds = [...new Set((participantResult.data ?? []).map((row) => (row as Participant).player_id))];
        if (participantIds.length) {
          const namesResult = await supabase.from("profiles").select("id,display_name").in("id", participantIds);
          if (namesResult.error) throw namesResult.error;
          setPlayerNames(Object.fromEntries((namesResult.data ?? []).map((row) => [row.id, row.display_name])));
        } else {
          setPlayerNames({});
        }
      } else {
        setParticipants({});
        setPlayerNames({});
      }
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setLoading(false);
    }
  }, [session.user.id]);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshIndex]);

  const filteredMatches = useMemo(
    () => matches.filter((match) => sportFilter === "all" || match.sport === sportFilter),
    [matches, sportFilter],
  );
  const filteredPlayers = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("es-AR");
    return players.filter((player) => {
      const sportMatches = sportFilter === "all" || player.sports.some((item) => item.sport === sportFilter);
      const textMatches = !term || [
        player.display_name,
        player.bio,
        player.approximate_zone ?? "",
        ...player.sports.map((item) => `${sportNames[item.sport]} ${item.level ?? ""} ${item.modality ?? ""}`),
      ].join(" ").toLocaleLowerCase("es-AR").includes(term);
      return sportMatches && textMatches;
    });
  }, [players, query, sportFilter]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !profile) return;
    const values = new FormData(event.currentTarget);
    const display_name = String(values.get("display_name") ?? "").trim();
    const bio = String(values.get("bio") ?? "").trim();
    const approximate_zone = String(values.get("approximate_zone") ?? "").trim();
    if (display_name.length < 2) {
      setError("El nombre debe tener al menos 2 caracteres.");
      return;
    }
    const selectedSports = (["padel", "tennis"] as const).filter((sport) => values.get(`sport_${sport}`) === "on");
    if (!selectedSports.length) {
      setError("Elegí al menos un deporte para que otros jugadores puedan encontrarte.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ display_name, bio, approximate_zone: approximate_zone || null, updated_at: new Date().toISOString() })
        .eq("id", session.user.id);
      if (updateError) throw updateError;

      const rows = selectedSports.map((sport) => ({
        player_id: session.user.id,
        sport,
        level: String(values.get(`level_${sport}`) ?? "Principiante"),
        modality: String(values.get(`modality_${sport}`) ?? "doubles"),
      }));
      if (rows.length) {
        const { error: sportError } = await supabase.from("player_sports").upsert(rows, { onConflict: "player_id,sport" });
        if (sportError) throw sportError;
      }
      const omittedSports = (["padel", "tennis"] as const).filter((sport) => !selectedSports.includes(sport));
      for (const sport of omittedSports) {
        const { error: removeError } = await supabase.from("player_sports").delete().eq("player_id", session.user.id).eq("sport", sport);
        if (removeError) throw removeError;
      }

      setNotice("Perfil guardado.");
      setRefreshIndex((value) => value + 1);
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setSaving(false);
    }
  }

  async function createMatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const values = new FormData(event.currentTarget);
    const sport = String(values.get("sport")) as Sport;
    const modality = String(values.get("modality") ?? "");
    const zone = String(values.get("zone") ?? "").trim();
    const date = new Date(String(values.get("scheduled_at") ?? ""));
    const level = String(values.get("level") ?? "");
    const max_participants = modality === "singles" ? 2 : 4;

    if (!["padel", "tennis"].includes(sport) || !["singles", "doubles"].includes(modality) || !zone || Number.isNaN(date.getTime()) || date <= new Date()) {
      setError("Revisá los datos: elegí deporte, modalidad, zona y una fecha futura.");
      return;
    }
    if (!sports.some((item) => item.sport === sport)) {
      setError(`Agregá ${sportNames[sport]} a tu perfil deportivo antes de publicar un partido.`);
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { error: insertError } = await supabase.from("matches").insert({
        creator_id: session.user.id,
        sport,
        modality,
        zone,
        scheduled_at: date.toISOString(),
        level: level || null,
        max_participants,
      });
      if (insertError) throw insertError;
      setMatchFormOpen(false);
      setNotice("Partido publicado. Ya aparece para otros jugadores.");
      setRefreshIndex((value) => value + 1);
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setSaving(false);
    }
  }

  async function createPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const caption = postDraft.trim();
    if (!caption) {
      setError("Escribí algo antes de publicar.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { data: createdPost, error: insertError } = await supabase
        .from("posts")
        .insert({ author_id: session.user.id, caption })
        .select("id,author_id,caption,created_at")
        .single();
      if (insertError) throw insertError;
      setPosts((current) => [{ ...createdPost, authorName: displayName }, ...current]);
      setPostDraft("");
      setNotice("Publicación compartida.");
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setSaving(false);
    }
  }

  async function requestJoin(match: Match) {
    if (!supabase) return;
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const { error: joinError } = await supabase.rpc("request_match_join", { p_match_id: match.id });
      if (joinError) throw joinError;
      setNotice("Solicitud enviada al organizador.");
      setRefreshIndex((value) => value + 1);
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setSaving(false);
    }
  }

  async function updateRequest(participant: Participant, status: "confirmed" | "declined") {
    if (!supabase) return;
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const { error: updateError } = await supabase.rpc("respond_to_match_join", {
        p_match_id: participant.match_id,
        p_player_id: participant.player_id,
        p_accept: status === "confirmed",
      });
      if (updateError) throw updateError;
      setNotice(status === "confirmed" ? "Jugador confirmado." : "Solicitud rechazada.");
      setRefreshIndex((value) => value + 1);
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    if (!supabase) return;
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError(signOutError.message);
  }

  return (
    <div className="he-app">
      <header className="he-header">
        <a className="he-brand" href={import.meta.env.BASE_URL} aria-label="Hay Equipo, inicio">
          <img className="he-brand-mark" src={`${import.meta.env.BASE_URL}cancha-mark.svg`} alt="" />
          <span><b>hay equipo</b><small>pádel · tenis</small></span>
        </a>
        <nav className="he-nav" aria-label="Secciones">
          <button className={tab === "wall" ? "active" : ""} onClick={() => setTab("wall")}><MessageSquareText size={18} /> Muro</button>
          <button className={tab === "matches" ? "active" : ""} onClick={() => setTab("matches")}><CalendarDays size={18} /> Partidos</button>
          <button className={tab === "players" ? "active" : ""} onClick={() => setTab("players")}><UsersRound size={18} /> Jugadores</button>
          <button className={tab === "profile" ? "active" : ""} onClick={() => setTab("profile")}><UserRound size={18} /> Mi perfil</button>
        </nav>
        <button className="he-account" onClick={() => void signOut()} title="Cerrar sesión"><span>{displayName}</span><LogOut size={17} /></button>
      </header>

      <main className="he-main">
        <section className="he-welcome">
          <div>
            <p className="he-kicker"><Sparkles size={15} /> {tab === "wall" ? "LA COMUNIDAD DE HAY EQUIPO" : "EL PRÓXIMO PARTIDO EMPIEZA ACÁ"}</p>
            <h1>{tab === "wall" ? "Compartí lo que pasa en la cancha." : tab === "matches" ? "Encontrá tu próximo partido." : tab === "players" ? "Conocé jugadores de tu zona." : "Tu perfil deportivo."}</h1>
            <p className="he-lede">{tab === "wall" ? "Novedades y publicaciones reales de jugadores." : "Una comunidad para conectar, coordinar y salir a jugar."}</p>
          </div>
          <CourtArtwork className="he-welcome-court" />
          {tab === "matches" && <button className="he-primary" onClick={() => { setError(""); setMatchFormOpen(true); }}><Plus size={18} /> Publicar partido</button>}
        </section>

        {error && <div className="he-alert error" role="alert"><CircleAlert size={18} /><span>{error}</span><button aria-label="Cerrar aviso" onClick={() => setError("")}><X size={17} /></button></div>}
        {notice && <div className="he-alert success" role="status"><Check size={18} /><span>{notice}</span><button aria-label="Cerrar aviso" onClick={() => setNotice("")}><X size={17} /></button></div>}

        {(tab === "matches" || tab === "players") && (
          <section className="he-toolbar" aria-label="Filtros">
            <div className="he-filters">
              <button className={sportFilter === "all" ? "selected" : ""} onClick={() => setSportFilter("all")}>Todos</button>
              <button className={sportFilter === "padel" ? "selected" : ""} onClick={() => setSportFilter("padel")}>Pádel</button>
              <button className={sportFilter === "tennis" ? "selected" : ""} onClick={() => setSportFilter("tennis")}>Tenis</button>
            </div>
            {tab === "players" && <label className="he-search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nombre, zona o nivel" /></label>}
            <button className="he-refresh" onClick={() => setRefreshIndex((value) => value + 1)} disabled={loading}><RefreshCw size={17} /> Actualizar</button>
          </section>
        )}

        {loading ? (
          <div className="he-state"><span className="he-spinner" /><p>Cargando información real...</p></div>
        ) : tab === "profile" ? (
          profile ? <ProfileEditor profile={profile} sports={sports} saving={saving} onSubmit={saveProfile} /> : null
        ) : tab === "wall" ? (
          <section className="he-wall" aria-label="Muro de publicaciones">
            <form className="he-post-composer" onSubmit={createPost}>
              <label htmlFor="post-caption">Compartí una novedad de la cancha</label>
              <textarea
                id="post-caption"
                value={postDraft}
                onChange={(event) => setPostDraft(event.target.value)}
                maxLength={1000}
                placeholder="¿Cómo estuvo el partido?"
                rows={3}
              />
              <div className="he-post-composer-actions">
                <span>{postDraft.length}/1000</span>
                <button className="he-primary" type="submit" disabled={saving || !postDraft.trim()}>
                  <Send size={16} /> {saving ? "Publicando..." : "Publicar"}
                </button>
              </div>
            </form>
            <div className="he-post-list">
              {posts.map((post) => (
                <article className="he-post-card" key={post.id}>
                  <div className="he-post-heading">
                    <span className="he-post-avatar">{post.authorName.trim().slice(0, 1).toLocaleUpperCase("es-AR")}</span>
                    <div><b>{post.authorName}</b><time dateTime={post.created_at}>{formatDate(post.created_at)}</time></div>
                  </div>
                  <p>{post.caption}</p>
                </article>
              ))}
              {!posts.length && (
                <div className="he-empty">
                  <span className="he-empty-icon"><MessageSquareText size={23} /></span>
                  <h2>El muro está tranquilo</h2>
                  <p>Todavía no hay publicaciones. Compartí la primera y aparecerá acá para la comunidad.</p>
                </div>
              )}
            </div>
          </section>
        ) : tab === "players" ? (
          <section className="he-player-grid">
            {filteredPlayers.map((player) => <PlayerCard key={player.id} player={player} />)}
            {!filteredPlayers.length && <EmptyState title="Todavía no encontramos jugadores" text="Cuando se sumen más deportistas vas a poder encontrarlos acá. También podés publicar un partido para invitar gente." />}
          </section>
        ) : (
          <section className="he-match-list">
            {filteredMatches.map((match) => {
              const rows = participants[match.id] ?? [];
              const ownRequest = rows.find((item) => item.player_id === session.user.id);
              const isCreator = match.creator_id === session.user.id;
              const pending = rows.filter((item) => item.attendance_status === "requested");
              const confirmed = rows.filter((item) => item.attendance_status === "confirmed").length;
              const isFull = confirmed >= match.max_participants;
              return (
                <article className="he-match-card" key={match.id}>
                  <div className={`he-sport-icon ${match.sport}`} aria-hidden="true"><SportGlyph sport={match.sport} /></div>
                  <div className="he-match-body">
                    <div className="he-match-title"><span className={`he-status ${match.status}`}>{match.status === "confirmed" ? "Confirmado" : "Abierto"}</span><span>{sportNames[match.sport]}</span><span>·</span><span>{modalityNames[match.modality] ?? match.modality}</span></div>
                    <h2>{sportNames[match.sport]} {modalityNames[match.modality] ? `· ${modalityNames[match.modality].toLowerCase()}` : ""}</h2>
                    <div className="he-match-meta"><span><CalendarDays size={15} />{formatDate(match.scheduled_at)}</span><span><MapPin size={15} />{match.zone}</span>{match.level && <span><SlidersHorizontal size={15} />Nivel {match.level.toLowerCase()}</span>}</div>
                    <div className="he-participants"><UsersRound size={15} /> {confirmed}/{match.max_participants} lugares confirmados · {pending.length} solicitudes</div>
                    {isCreator && pending.length > 0 && <div className="he-requests"><b>Solicitudes recibidas</b>{pending.map((participant) => <div className="he-request" key={participant.player_id}><span>{playerNames[participant.player_id] ?? "Jugador"}</span><button onClick={() => void updateRequest(participant, "confirmed")} disabled={saving || isFull}>Aceptar</button><button className="he-reject" onClick={() => void updateRequest(participant, "declined")} disabled={saving}>Rechazar</button></div>)}</div>}
                  </div>
                  <div className="he-match-action">
                    {isCreator ? <span className="he-organizer"><ShieldCheck size={16} /> Organizás</span> : ownRequest ? <span className="he-request-state">{ownRequest.attendance_status === "confirmed" ? "Estás confirmado" : ownRequest.attendance_status === "declined" ? "Solicitud rechazada" : "Solicitud enviada"}</span> : <button className="he-secondary" onClick={() => void requestJoin(match)} disabled={saving || isFull}>{isFull ? "Completo" : <>Solicitar lugar <ArrowRight size={16} /></>}</button>}
                  </div>
                </article>
              );
            })}
            {!filteredMatches.length && <EmptyState title="No hay partidos publicados todavía" text="Sé de los primeros en crear uno. La propuesta se compartirá con usuarios registrados." action={<button className="he-primary" onClick={() => setMatchFormOpen(true)}><Plus size={17} /> Publicar partido</button>} />}
          </section>
        )}

        <footer className="he-footer"><ShieldCheck size={16} /> Tu ubicación se muestra como zona aproximada. No publicamos domicilios ni coordenadas.</footer>
      </main>

      {matchFormOpen && <MatchDialog saving={saving} onClose={() => setMatchFormOpen(false)} onSubmit={createMatch} />}
    </div>
  );
}

function SportGlyph({ sport }: { sport: Sport }) {
  return sport === "padel" ? (
    <svg viewBox="0 0 36 36" aria-hidden="true">
      <ellipse cx="15" cy="13" rx="9" ry="11" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path d="m20 21 8 9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <circle cx="12" cy="10" r="1" fill="#dcff70" />
      <circle cx="18" cy="14" r="1" fill="#dcff70" />
      <circle cx="12" cy="17" r="1" fill="#dcff70" />
    </svg>
  ) : (
    <svg viewBox="0 0 36 36" aria-hidden="true">
      <circle cx="18" cy="18" r="13" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path d="M8 10c6 2 9 7 9 16m11-16c-6 2-9 7-9 16" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function ProfileEditor({ profile, sports, saving, onSubmit }: {
  profile: Profile;
  sports: PlayerSport[];
  saving: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const getSport = (sport: Sport) => sports.find((item) => item.sport === sport);
  return (
    <form className="he-profile-form" onSubmit={onSubmit}>
      <div className="he-form-heading"><div><p className="he-kicker">TU IDENTIDAD DEPORTIVA</p><h2>Contales quién sos y cómo jugás.</h2></div><UserRound size={25} /></div>
      <div className="he-form-grid">
        <label>Nombre visible<input name="display_name" required minLength={2} maxLength={80} defaultValue={profile.display_name} /></label>
        <label>Zona aproximada<input name="approximate_zone" maxLength={100} defaultValue={profile.approximate_zone ?? ""} placeholder="Ej. Palermo, CABA" /><small>No ingreses una dirección ni una ubicación exacta.</small></label>
      </div>
      <label>Presentación<textarea name="bio" maxLength={500} rows={3} defaultValue={profile.bio} placeholder="Contá qué tipo de partidos te gustan." /></label>
      <div className="he-sport-settings">
        {(["padel", "tennis"] as const).map((sport) => {
          const current = getSport(sport);
          return (
            <fieldset key={sport}>
              <legend><label className="he-check"><input type="checkbox" name={`sport_${sport}`} defaultChecked={Boolean(current)} /><span>{sportNames[sport]}</span></label></legend>
              <label>Nivel<select name={`level_${sport}`} defaultValue={current?.level ?? "Principiante"}>{levelOptions.map((level) => <option key={level} value={level}>{level}</option>)}</select></label>
              <label>Modalidad<select name={`modality_${sport}`} defaultValue={current?.modality ?? "doubles"}><option value="singles">Individual</option><option value="doubles">Dobles</option></select></label>
            </fieldset>
          );
        })}
      </div>
      <button className="he-primary" type="submit" disabled={saving}>{saving ? "Guardando..." : "Guardar perfil"}</button>
    </form>
  );
}

function PlayerCard({ player }: { player: DirectoryPlayer }) {
  return (
    <article className="he-player-card">
      <div className="he-avatar">{player.display_name.trim().slice(0, 1).toLocaleUpperCase("es-AR")}</div>
      <div className="he-player-heading"><h2>{player.display_name}</h2>{player.approximate_zone && <span><MapPin size={14} />{player.approximate_zone}</span>}</div>
      {player.bio && <p className="he-player-bio">{player.bio}</p>}
      <div className="he-tags">{player.sports.map((item) => <span className={`he-tag ${item.sport}`} key={item.id}>{sportNames[item.sport]} · {item.level ?? "Nivel sin indicar"} · {modalityNames[item.modality ?? ""] ?? "Modalidad sin indicar"}</span>)}</div>
      {!player.sports.length && <p className="he-muted">Todavía no agregó disciplinas a su perfil.</p>}
    </article>
  );
}

function MatchDialog({ saving, onClose, onSubmit }: {
  saving: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div className="he-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="he-dialog" role="dialog" aria-modal="true" aria-labelledby="match-dialog-title">
        <div className="he-dialog-heading"><div><p className="he-kicker">ARMÁ EL ENCUENTRO</p><h2 id="match-dialog-title">Publicar partido</h2></div><button className="he-icon-button" onClick={onClose} aria-label="Cerrar"><X size={20} /></button></div>
        <form className="he-dialog-form" onSubmit={onSubmit}>
          <label>Deporte<select name="sport" required defaultValue="padel"><option value="padel">Pádel</option><option value="tennis">Tenis</option></select></label>
          <label>Modalidad<select name="modality" required defaultValue="doubles"><option value="doubles">Dobles</option><option value="singles">Individual</option></select></label>
          <label>Fecha y hora<input type="datetime-local" name="scheduled_at" min={localDateTimeDefault()} defaultValue={localDateTimeDefault()} required /></label>
          <label>Zona aproximada<input name="zone" maxLength={100} placeholder="Ej. Caballito, CABA" required /></label>
          <label>Nivel recomendado<select name="level" defaultValue=""><option value="">Cualquier nivel</option>{levelOptions.map((level) => <option value={level} key={level}>{level}</option>)}</select></label>
          <p className="he-dialog-note"><ShieldCheck size={16} /> La plataforma organiza jugadores; no reserva canchas ni procesa pagos.</p>
          <div className="he-dialog-actions"><button type="button" className="he-ghost" onClick={onClose}>Cancelar</button><button className="he-primary" type="submit" disabled={saving}>{saving ? "Publicando..." : "Publicar partido"} <ArrowRight size={16} /></button></div>
        </form>
      </section>
    </div>
  );
}

function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return <div className="he-empty"><span className="he-empty-icon"><CalendarDays size={23} /></span><h2>{title}</h2><p>{text}</p>{action}</div>;
}
