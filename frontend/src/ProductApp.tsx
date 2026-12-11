import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  CircleAlert,
  LockKeyhole,
  LogOut,
  Moon,
  MapPin,
  Mail,
  MessageSquareText,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trophy,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { CourtArtwork } from "./CourtArtwork";
import { filterMatches, filterPlayers } from "./discovery.js";
import { InteractiveBall } from "./InteractiveBall";
import { parseMatchScore } from "./matchScore.js";
import { supabase } from "./supabase";
import "./product.css";

const SocialHub = lazy(() => import("./SocialHub").then((module) => ({ default: module.SocialHub })));

type Sport = "padel" | "tennis";
type MatchStatus = "proposed" | "confirmed" | "completed" | "cancelled";
type Tab = "wall" | "matches" | "players" | "passport" | "profile";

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

interface DirectoryPlayer extends Profile {
  sports: PlayerSport[];
}

interface MatchResult {
  id: string;
  match_id: string;
  submitted_by: string;
  score: string;
  team_a_players: string[];
  team_b_players: string[];
  winner_side: 1 | 2;
  status: "pending" | "verified" | "disputed";
}

interface MatchConfirmation {
  result_id: string;
  player_id: string;
  status: "pending" | "confirmed" | "disputed";
}

interface PlayerMatchStats {
  sport: Sport;
  player_id: string;
  matches_played: number;
  wins: number;
  losses: number;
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
  const [matches, setMatches] = useState<Match[]>([]);
  const [playedMatches, setPlayedMatches] = useState<Match[]>([]);
  const [participants, setParticipants] = useState<Record<string, Participant[]>>({});
  const [playerNames, setPlayerNames] = useState<Record<string, string>>({});
  const [matchResults, setMatchResults] = useState<MatchResult[]>([]);
  const [resultConfirmations, setResultConfirmations] = useState<MatchConfirmation[]>([]);
  const [playerStats, setPlayerStats] = useState<PlayerMatchStats[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [matchFormOpen, setMatchFormOpen] = useState(false);
  const [sportFilter, setSportFilter] = useState<"all" | Sport>("all");
  const [modalityFilter, setModalityFilter] = useState<"all" | "singles" | "doubles">("all");
  const [levelFilter, setLevelFilter] = useState("all");
  const [matchDateFilter, setMatchDateFilter] = useState<"all" | "today" | "week">("all");
  const [matchZoneFilter, setMatchZoneFilter] = useState("");
  const [refreshIndex, setRefreshIndex] = useState(0);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("hay-equipo-theme") === "dark");
  const accountMenuRef = useRef<HTMLDivElement>(null);

  const displayName = profile?.display_name || String(session.user.user_metadata?.display_name || "Jugador");
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? "dark" : "light";
    localStorage.setItem("hay-equipo-theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    function dismissMenu(event: MouseEvent) {
      if (event.target instanceof Node && !accountMenuRef.current?.contains(event.target)) setAccountMenuOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setAccountMenuOpen(false);
    }
    document.addEventListener("pointerdown", dismissMenu);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissMenu);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [accountMenuOpen]);

  const loadData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError("");

    try {
      const [profileResult, sportsResult, directoryResult, directorySportsResult, matchResult, playedMatchResult, statsResult, resultsResult] =
        await Promise.all([
          supabase.from("profiles").select("id,display_name,bio,approximate_zone").eq("id", session.user.id).maybeSingle(),
          supabase.from("player_sports").select("id,player_id,sport,level,modality,dominant_hand,years_playing").eq("player_id", session.user.id),
          supabase.from("profiles").select("id,display_name,bio,approximate_zone").neq("id", session.user.id).order("display_name").limit(100),
          supabase.from("player_sports").select("id,player_id,sport,level,modality,dominant_hand,years_playing").neq("player_id", session.user.id),
          supabase.from("matches").select("id,creator_id,sport,modality,zone,scheduled_at,level,status,invitation_token,max_participants").gte("scheduled_at", new Date().toISOString()).neq("status", "cancelled").order("scheduled_at").limit(100),
          supabase.from("matches").select("id,creator_id,sport,modality,zone,scheduled_at,level,status,invitation_token,max_participants").lt("scheduled_at", new Date().toISOString()).neq("status", "cancelled").order("scheduled_at", { ascending: false }).limit(100),
          supabase.from("player_match_stats").select("sport,player_id,matches_played,wins,losses"),
          supabase.from("match_results").select("id,match_id,submitted_by,score,team_a_players,team_b_players,winner_side,status").order("created_at", { ascending: false }).limit(500),
        ]);

      for (const result of [profileResult, sportsResult, directoryResult, directorySportsResult, matchResult, playedMatchResult, statsResult, resultsResult]) {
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
      const foundPlayedMatches = (playedMatchResult.data ?? []) as Match[];
      const foundResults = (resultsResult.data ?? []) as MatchResult[];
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
      setPlayedMatches(foundPlayedMatches);
      setPlayerStats((statsResult.data ?? []) as PlayerMatchStats[]);
      setMatchResults(foundResults);
      const resultIds = foundResults.map((item) => item.id);
      if (resultIds.length) {
        const confirmationResult = await supabase.from("match_result_confirmations")
          .select("result_id,player_id,status").in("result_id", resultIds);
        if (confirmationResult.error) throw confirmationResult.error;
        setResultConfirmations((confirmationResult.data ?? []) as MatchConfirmation[]);
      } else {
        setResultConfirmations([]);
      }
      const allMatches = [...foundMatches, ...foundPlayedMatches];
      if (allMatches.length) {
        const participantResult = await supabase
          .from("match_participants")
          .select("match_id,player_id,attendance_status")
          .in("match_id", allMatches.map((item) => item.id));
        if (participantResult.error) throw participantResult.error;
        const participantMap: Record<string, Participant[]> = {};
        for (const row of (participantResult.data ?? []) as Participant[]) {
          participantMap[row.match_id] = [...(participantMap[row.match_id] ?? []), row];
        }
        setParticipants(participantMap);
        const participantIds = [...new Set([
          ...(participantResult.data ?? []).map((row) => (row as Participant).player_id),
          ...((statsResult.data ?? []) as PlayerMatchStats[]).map((row) => row.player_id),
        ])];
        if (participantIds.length) {
          const namesResult = await supabase.from("profiles").select("id,display_name").in("id", participantIds);
          if (namesResult.error) throw namesResult.error;
          setPlayerNames(Object.fromEntries((namesResult.data ?? []).map((row) => [row.id, row.display_name])));
        } else {
          const rankedPlayerIds = [...new Set(((statsResult.data ?? []) as PlayerMatchStats[]).map((row) => row.player_id))];
          if (rankedPlayerIds.length) {
            const namesResult = await supabase.from("profiles").select("id,display_name").in("id", rankedPlayerIds);
            if (namesResult.error) throw namesResult.error;
            setPlayerNames(Object.fromEntries((namesResult.data ?? []).map((row) => [row.id, row.display_name])));
          } else {
            setPlayerNames({});
          }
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
    () => filterMatches(matches, {
      sport: sportFilter,
      modality: modalityFilter,
      level: levelFilter,
      zone: matchZoneFilter,
      date: matchDateFilter,
    }),
    [levelFilter, matchDateFilter, matchZoneFilter, matches, modalityFilter, sportFilter],
  );
  const filteredPlayedMatches = useMemo(
    () => playedMatches.filter((match) => sportFilter === "all" || match.sport === sportFilter),
    [playedMatches, sportFilter],
  );
  const filteredPlayers = useMemo(() => {
    return filterPlayers(players, {
      sport: sportFilter,
      modality: modalityFilter,
      level: levelFilter,
      query,
    });
  }, [levelFilter, modalityFilter, players, query, sportFilter]);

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

  async function saveBasicProfile(display_name: string, bio: string) {
    if (!supabase || !profile) throw new Error("No se pudo cargar tu perfil.");
    const name = display_name.trim();
    const description = bio.trim();
    if (name.length < 2 || name.length > 80) throw new Error("El nombre debe tener entre 2 y 80 caracteres.");
    if (description.length > 500) throw new Error("La descripción no puede superar los 500 caracteres.");
    const { error: updateError } = await supabase.from("profiles")
      .update({ display_name: name, bio: description, updated_at: new Date().toISOString() })
      .eq("id", session.user.id);
    if (updateError) throw updateError;
    setProfile((current) => current ? { ...current, display_name: name, bio: description } : current);
    setNotice("Nombre y descripción actualizados.");
  }

  async function submitMatchResult(match: Match, score: string, teamAPlayers: string[]) {
    if (!supabase) return;
    try {
      const parsed = parseMatchScore(score);
      const confirmedPlayers = (participants[match.id] ?? [])
        .filter((participant) => participant.attendance_status === "confirmed")
        .map((participant) => participant.player_id);
      const teamSize = match.max_participants === 2 ? 1 : 2;
      if (confirmedPlayers.length !== match.max_participants || teamAPlayers.length !== teamSize) {
        throw new Error("Confirmá todos los jugadores y elegí integrantes válidos para el Equipo A.");
      }
      const teamBPlayers = confirmedPlayers.filter((playerId) => !teamAPlayers.includes(playerId));
      if (teamBPlayers.length !== teamSize) throw new Error("La asignación de equipos no es válida.");
      setSaving(true);
      setError("");
      setNotice("");
      const { error: rpcError } = await supabase.rpc("submit_match_result", {
        p_match_id: match.id,
        p_score: parsed.score,
        p_team_a_players: teamAPlayers,
        p_team_b_players: teamBPlayers,
        p_winner_side: parsed.winnerSide,
      });
      if (rpcError) throw rpcError;
      setNotice("Resultado enviado. Se contará en las estadísticas cuando todos los jugadores lo confirmen.");
      setRefreshIndex((value) => value + 1);
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setSaving(false);
    }
  }

  async function respondToResult(resultId: string, confirm: boolean) {
    if (!supabase) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { error: rpcError } = await supabase.rpc("respond_to_match_result", {
        p_result_id: resultId,
        p_confirm: confirm,
      });
      if (rpcError) throw rpcError;
      setNotice(confirm ? "Resultado confirmado." : "Resultado marcado para revisión; no sumará al ranking.");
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
          <button className={tab === "wall" ? "active" : ""} onClick={() => setTab("wall")}><MessageSquareText size={18} /> Comunidad</button>
          <button className={tab === "matches" ? "active" : ""} onClick={() => setTab("matches")}><CalendarDays size={18} /> Partidos</button>
          <button className={tab === "players" ? "active" : ""} onClick={() => setTab("players")}><UsersRound size={18} /> Jugadores</button>
          <button className={tab === "passport" ? "active" : ""} onClick={() => setTab("passport")}><Trophy size={18} /> Pasaporte</button>
          <button className={tab === "profile" ? "active" : ""} onClick={() => setTab("profile")}><UserRound size={18} /> Mi perfil</button>
        </nav>
        <nav className="he-mobile-nav" aria-label="Navegación principal móvil">
          <button className={tab === "wall" ? "active" : ""} onClick={() => setTab("wall")}><MessageSquareText size={20} /><span>Inicio</span></button>
          <button className={tab === "players" ? "active" : ""} onClick={() => setTab("players")}><Search size={20} /><span>Explorar</span></button>
          <button className="he-mobile-create" type="button" onClick={() => { setError(""); setMatchFormOpen(true); }} aria-label="Crear partido"><Plus size={22} /><span>Crear</span></button>
          <button className={tab === "matches" ? "active" : ""} onClick={() => setTab("matches")}><CalendarDays size={20} /><span>Partidos</span></button>
          <button className={tab === "profile" ? "active" : ""} onClick={() => setTab("profile")}><UserRound size={20} /><span>Perfil</span></button>
        </nav>
        <div className="he-account-wrap" ref={accountMenuRef}>
          <button className="he-account" aria-haspopup="true" aria-expanded={accountMenuOpen} onClick={() => setAccountMenuOpen((open) => !open)}>
            <span className="he-account-avatar">{displayName.trim().slice(0, 1).toLocaleUpperCase("es-AR")}</span>
            <span className="he-account-name">{displayName}</span><ChevronDown size={16} />
          </button>
          {accountMenuOpen && <div className="he-account-menu">
            <div className="he-account-summary"><b>{displayName}</b><small>{session.user.email}</small></div>
            <button onClick={() => { setSettingsOpen(true); setAccountMenuOpen(false); }}><Settings size={16} /> Mi cuenta y perfil</button>
            <button onClick={() => setDarkMode((enabled) => !enabled)}>{darkMode ? <Sun size={16} /> : <Moon size={16} />}{darkMode ? "Usar modo claro" : "Usar modo oscuro"}</button>
            <button className="he-account-signout" onClick={() => void signOut()}><LogOut size={16} /> Cerrar sesión</button>
          </div>}
        </div>
      </header>

      <main className="he-main">
        <section className={`he-welcome ${tab === "wall" ? "he-welcome-wall" : ""}`}>
          <div>
            <p className="he-kicker"><Sparkles size={15} /> {tab === "wall" ? "LA COMUNIDAD DE HAY EQUIPO" : "EL PRÓXIMO PARTIDO EMPIEZA ACÁ"}</p>
            <h1>{tab === "wall" ? "Compartí lo que pasa en la cancha." : tab === "matches" ? "Encontrá tu próximo partido." : tab === "players" ? "Conocé jugadores de tu zona." : tab === "passport" ? "Tu historia deportiva, partido a partido." : "Tu perfil deportivo."}</h1>
            <p className="he-lede">{tab === "wall" ? "Novedades y publicaciones reales de jugadores." : tab === "passport" ? "Estadísticas y rankings construidos solo con resultados confirmados." : "Una comunidad para conectar, coordinar y salir a jugar."}</p>
          </div>
          <CourtArtwork className="he-welcome-court" />
          <InteractiveBall />
          {tab === "matches" && <button className="he-primary" onClick={() => { setError(""); setMatchFormOpen(true); }}><Plus size={18} /> Publicar partido</button>}
        </section>

        <div className="he-layout-grid">
          <div className="he-layout-main">
        {error && <div className="he-alert error" role="alert"><CircleAlert size={18} /><span>{error}</span><button aria-label="Cerrar aviso" onClick={() => setError("")}><X size={17} /></button></div>}
        {notice && <div className="he-alert success" role="status"><Check size={18} /><span>{notice}</span><button aria-label="Cerrar aviso" onClick={() => setNotice("")}><X size={17} /></button></div>}

        {(tab === "matches" || tab === "players" || tab === "passport") && (
          <section className="he-toolbar" aria-label="Filtros">
            <div className="he-filters">
              <button className={sportFilter === "all" ? "selected" : ""} onClick={() => setSportFilter("all")}>Todos</button>
              <button className={sportFilter === "padel" ? "selected" : ""} onClick={() => setSportFilter("padel")}>Pádel</button>
              <button className={sportFilter === "tennis" ? "selected" : ""} onClick={() => setSportFilter("tennis")}>Tenis</button>
            </div>
            {tab === "players" && <label className="he-search"><Search size={17} /><input aria-label="Buscar jugadores por nombre, zona o nivel" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nombre, zona, nivel..." /></label>}
            {tab === "matches" && <label className="he-search"><MapPin size={16} /><input value={matchZoneFilter} onChange={(event) => setMatchZoneFilter(event.target.value)} placeholder="Filtrar por zona" aria-label="Filtrar partidos por zona" /></label>}
            <button className="he-refresh" onClick={() => setRefreshIndex((value) => value + 1)} disabled={loading}><RefreshCw size={17} /> Actualizar</button>
          </section>
        )}
        {tab === "players" && <section className="he-discovery-filters" aria-label="Filtrar jugadores">
          <label>Modalidad<select value={modalityFilter} onChange={(event) => setModalityFilter(event.target.value as "all" | "singles" | "doubles")}><option value="all">Todas</option><option value="singles">Individual</option><option value="doubles">Dobles</option></select></label>
          <label>Nivel<select value={levelFilter} onChange={(event) => setLevelFilter(event.target.value)}><option value="all">Todos</option>{levelOptions.map((level) => <option key={level} value={level}>{level}</option>)}</select></label>
          <button type="button" className="he-clear-filters" onClick={() => { setSportFilter("all"); setModalityFilter("all"); setLevelFilter("all"); setQuery(""); }}>Limpiar filtros</button>
        </section>}
        {tab === "matches" && <section className="he-discovery-filters" aria-label="Filtrar partidos">
          <label>Modalidad<select value={modalityFilter} onChange={(event) => setModalityFilter(event.target.value as "all" | "singles" | "doubles")}><option value="all">Todas</option><option value="singles">Individual</option><option value="doubles">Dobles</option></select></label>
          <label>Nivel<select value={levelFilter} onChange={(event) => setLevelFilter(event.target.value)}><option value="all">Todos</option>{levelOptions.map((level) => <option key={level} value={level}>{level}</option>)}</select></label>
          <label>Fecha<select value={matchDateFilter} onChange={(event) => setMatchDateFilter(event.target.value as "all" | "today" | "week")}><option value="all">Cualquier fecha</option><option value="today">Hoy</option><option value="week">Próximos 7 días</option></select></label>
          <button type="button" className="he-clear-filters" onClick={() => { setSportFilter("all"); setModalityFilter("all"); setLevelFilter("all"); setMatchDateFilter("all"); setMatchZoneFilter(""); }}>Limpiar filtros</button>
        </section>}

        {loading ? (
          <div className="he-state"><span className="he-spinner" /><p>Cargando información real...</p></div>
        ) : tab === "profile" ? (
          profile ? <ProfileEditor profile={profile} sports={sports} saving={saving} onSubmit={saveProfile} /> : null
        ) : tab === "passport" ? (
          <PlayerPassport
            currentUserId={session.user.id}
            sportFilter={sportFilter}
            playerStats={playerStats}
            playerNames={playerNames}
            matches={filteredPlayedMatches}
            participants={participants}
            results={matchResults}
            confirmations={resultConfirmations}
            saving={saving}
            onSubmit={submitMatchResult}
            onRespond={respondToResult}
          />
        ) : tab === "wall" ? (
          <Suspense fallback={<div className="he-state"><span className="he-spinner" /><p>Cargando comunidad...</p></div>}>
            <SocialHub session={session} />
          </Suspense>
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

          </div>
          {tab !== "profile" && <aside className="he-context-aside" aria-label="Actividad cercana">
            <section>
              <header><b>Próximos partidos</b><button type="button" onClick={() => setTab("matches")}>Ver todos</button></header>
              {matches.slice(0, 3).map((match) => {
                const confirmed = (participants[match.id] ?? []).filter((item) => item.attendance_status === "confirmed").length;
                return <button className="he-aside-match" type="button" key={match.id} onClick={() => setTab("matches")}>
                  <span className={`he-mini-sport ${match.sport}`}>{match.sport === "padel" ? "Pádel" : "Tenis"}</span>
                  <b>{formatDate(match.scheduled_at)}</b>
                  <small>{match.zone} · {Math.max(0, match.max_participants - confirmed)} lugares</small>
                </button>;
              })}
              {!matches.length && <p className="he-aside-empty">Todavía no hay partidos próximos publicados.</p>}
            </section>
            <section>
              <header><b>Jugadores sugeridos</b><button type="button" onClick={() => setTab("players")}>Explorar</button></header>
              {players.slice(0, 4).map((player) => <button className="he-aside-player" type="button" key={player.id} onClick={() => setTab("players")}>
                <span>{player.display_name.slice(0, 1).toLocaleUpperCase("es-AR")}</span>
                <div><b>{player.display_name}</b><small>{player.approximate_zone || "Zona sin indicar"}</small></div>
              </button>)}
              {!players.length && <p className="he-aside-empty">Los perfiles disponibles aparecerán acá.</p>}
            </section>
            <section className="he-aside-action">
              <Trophy size={18} />
              <div><b>Tu Pasaporte</b><small>Resultados confirmados y rendimiento real.</small></div>
              <button type="button" onClick={() => setTab("passport")} aria-label="Abrir Pasaporte"><ArrowRight size={16} /></button>
            </section>
          </aside>}
        </div>

        <footer className="he-footer"><ShieldCheck size={16} /> Tu ubicación se muestra como zona aproximada. No publicamos domicilios ni coordenadas.</footer>
      </main>

      {matchFormOpen && <MatchDialog saving={saving} onClose={() => setMatchFormOpen(false)} onSubmit={createMatch} />}
      {settingsOpen && profile && <AccountSettingsDialog
        profile={profile}
        email={session.user.email ?? ""}
        darkMode={darkMode}
        onThemeChange={setDarkMode}
        onClose={closeSettings}
        onSaveProfile={saveBasicProfile}
      />}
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

function PlayerPassport({ currentUserId, sportFilter, playerStats, playerNames, matches, participants, results, confirmations, saving, onSubmit, onRespond }: {
  currentUserId: string;
  sportFilter: "all" | Sport;
  playerStats: PlayerMatchStats[];
  playerNames: Record<string, string>;
  matches: Match[];
  participants: Record<string, Participant[]>;
  results: MatchResult[];
  confirmations: MatchConfirmation[];
  saving: boolean;
  onSubmit: (match: Match, score: string, teamAPlayers: string[]) => void;
  onRespond: (resultId: string, confirm: boolean) => void;
}) {
  const resultsByMatch = new Map(results.map((result) => [result.match_id, result]));
  const reportableMatches = matches.filter((match) => {
    const confirmed = (participants[match.id] ?? []).filter((item) => item.attendance_status === "confirmed");
    const result = resultsByMatch.get(match.id);
    return confirmed.some((item) => item.player_id === currentUserId)
      && confirmed.length === match.max_participants
      && (!result || result.status === "disputed");
  });
  const isMyMatch = (matchId: string) => (participants[matchId] ?? [])
    .some((participant) => participant.player_id === currentUserId);
  const pendingResults = results.filter((result) => result.status === "pending" && isMyMatch(result.match_id));
  const disputedResults = results.filter((result) => result.status === "disputed" && isMyMatch(result.match_id));
  const sports = sportFilter === "all" ? ["padel", "tennis"] as const : [sportFilter];

  return (
    <div className="he-passport">
      <section className="he-passport-intro">
        <div><p className="he-kicker"><Trophy size={15} /> PASAPORTE DEPORTIVO</p><h2>Resultados reales, validados por quienes jugaron.</h2><p>Un partido suma a las estadísticas y al ranking de su deporte cuando todos los participantes confirman el marcador.</p></div>
        <Trophy size={34} />
      </section>

      {pendingResults.length > 0 && <section className="he-passport-section">
        <h2>Resultados pendientes de confirmación</h2>
        {pendingResults.map((result) => {
          const confirmation = confirmations.find((item) => item.result_id === result.id && item.player_id === currentUserId);
          const decidedCount = confirmations.filter((item) => item.result_id === result.id && item.status !== "pending").length;
          const totalCount = confirmations.filter((item) => item.result_id === result.id).length;
          return <article className="he-result-card" key={result.id}>
            <div><b>{result.score}</b><span>{result.winner_side === 1 ? "Ganó Equipo A" : "Ganó Equipo B"} · {decidedCount}/{totalCount} confirmaciones</span><small>Propuesto por {playerNames[result.submitted_by] ?? "un participante"} · {sportNames[matches.find((match) => match.id === result.match_id)?.sport ?? "padel"]}</small></div>
            {confirmation?.status === "pending" && <div><button className="he-primary" onClick={() => onRespond(result.id, true)} disabled={saving}>Confirmar</button><button className="he-ghost" onClick={() => onRespond(result.id, false)} disabled={saving}>No coincide</button></div>}
            {!confirmation && <small>Este resultado no corresponde a uno de tus partidos.</small>}
            {confirmation && confirmation.status !== "pending" && <small>Ya confirmaste este resultado. Esperando a los demás jugadores.</small>}
          </article>;
        })}
      </section>}

      <section className="he-passport-section">
        <h2>Rankings de la comunidad</h2>
        <p>Ordenados por victorias; solo se incluyen resultados confirmados por todos los jugadores.</p>
        <div className="he-ranking-grid">{sports.map((sport) => {
          const ranking = playerStats.filter((item) => item.sport === sport)
            .sort((a, b) => b.wins - a.wins || b.matches_played - a.matches_played || (playerNames[a.player_id] ?? "").localeCompare(playerNames[b.player_id] ?? "", "es-AR"));
          const ownStats = ranking.find((item) => item.player_id === currentUserId);
          const ownRank = ownStats ? ranking.findIndex((item) => item.player_id === currentUserId) + 1 : null;
          return <article className={`he-ranking-card ${sport}`} key={sport}>
            <header><span>{sportNames[sport]}</span><Trophy size={19} /></header>
            {ownStats ? <div className="he-passport-own"><b>Tu pasaporte</b><span>{ownRank}° puesto · {ownStats.wins} victorias · {ownStats.losses} derrotas</span></div> : <p className="he-muted">Todavía no hay resultados confirmados para tu perfil.</p>}
            <ol>{ranking.slice(0, 10).map((item, index) => <li key={item.player_id}><span className="he-ranking-position">{index + 1}</span><b>{playerNames[item.player_id] ?? "Jugador"}</b><span>{item.wins} G · {item.losses} P</span></li>)}</ol>
            {!ranking.length && <small>El ranking se activa cuando se confirmen los primeros resultados.</small>}
          </article>;
        })}</div>
      </section>

      <section className="he-passport-section">
        <h2>Registrar un partido jugado</h2>
        <p>Elegí quiénes integraron cada equipo e ingresá el resultado en sets.</p>
        <div className="he-result-list">{reportableMatches.map((match) => <MatchResultForm
          key={match.id}
          match={match}
          participants={(participants[match.id] ?? []).filter((item) => item.attendance_status === "confirmed")}
          playerNames={playerNames}
          saving={saving}
          onSubmit={(score, teamAPlayers) => onSubmit(match, score, teamAPlayers)}
        />)}
        {!reportableMatches.length && <EmptyState title="No hay resultados para registrar" text="Cuando termine un partido con todos sus jugadores confirmados, vas a poder cargar el marcador acá." />}
        </div>
      </section>

      {disputedResults.length > 0 && <section className="he-passport-section">
        <h2>Resultados en revisión</h2>
        {disputedResults.slice(0, 10).map((result) => <article className="he-result-card disputed" key={result.id}>
          <div><b>{result.score}</b><span>Marcador no confirmado · no suma al ranking</span></div>
        </article>)}
      </section>}
    </div>
  );
}

function MatchResultForm({ match, participants, playerNames, saving, onSubmit }: {
  match: Match;
  participants: Participant[];
  playerNames: Record<string, string>;
  saving: boolean;
  onSubmit: (score: string, teamAPlayers: string[]) => void;
}) {
  const [teamAPlayers, setTeamAPlayers] = useState<string[]>([]);
  const [score, setScore] = useState("");
  const teamSize = match.max_participants === 2 ? 1 : 2;
  return (
    <form className="he-result-form" onSubmit={(event) => {
      event.preventDefault();
      onSubmit(score, teamAPlayers);
    }}>
      <header><span className={`he-sport-icon ${match.sport}`}><SportGlyph sport={match.sport} /></span><div><b>{sportNames[match.sport]} · {match.zone}</b><small>{formatDate(match.scheduled_at)}</small></div></header>
      <fieldset><legend>Equipo A ({teamSize})</legend>{participants.map((participant) => {
        const checked = teamAPlayers.includes(participant.player_id);
        return <label key={participant.player_id}><input type="checkbox" checked={checked} disabled={!checked && teamAPlayers.length >= teamSize} onChange={(event) => setTeamAPlayers((current) => event.target.checked
          ? [...current, participant.player_id]
          : current.filter((id) => id !== participant.player_id))} />{playerNames[participant.player_id] ?? "Jugador"}</label>;
      })}</fieldset>
      <label className="he-result-score">Marcador (sets)<input value={score} onChange={(event) => setScore(event.target.value)} placeholder="Ej. 6-4, 4-6, 7-5" maxLength={30} required /></label>
      <button className="he-secondary" disabled={saving || teamAPlayers.length !== teamSize}>Enviar a confirmar</button>
    </form>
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

function AccountSettingsDialog({ profile, email, darkMode, onThemeChange, onClose, onSaveProfile }: {
  profile: Profile;
  email: string;
  darkMode: boolean;
  onThemeChange: (enabled: boolean) => void;
  onClose: () => void;
  onSaveProfile: (displayName: string, bio: string) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await onSaveProfile(String(formData.get("display_name") ?? ""), String(formData.get("bio") ?? ""));
      setMessage("Tu nombre y descripción quedaron guardados.");
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  async function updateEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const newEmail = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    if (!newEmail || newEmail.toLocaleLowerCase() === email.toLocaleLowerCase()) {
      setError("Ingresá una dirección de correo distinta a la actual.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { error: updateError } = await supabase.auth.updateUser({ email: newEmail });
      if (updateError) throw updateError;
      setMessage("Solicitamos el cambio. Revisá tu correo actual y el nuevo para confirmar la dirección.");
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const form = event.currentTarget;
    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") ?? "");
    const confirmation = String(formData.get("password_confirmation") ?? "");
    if (password.length < 8) {
      setError("La contraseña nueva debe tener al menos 8 caracteres.");
      return;
    }
    if (password !== confirmation) {
      setError("Las contraseñas nuevas no coinciden.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      form.reset();
      setMessage("Contraseña actualizada correctamente.");
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="he-dialog-backdrop he-settings-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !busy) onClose();
    }}>
      <section className="he-dialog he-settings-dialog" role="dialog" aria-modal="true" aria-labelledby="account-settings-title">
        <div className="he-dialog-heading">
          <div><p className="he-kicker">TU CUENTA</p><h2 id="account-settings-title">Ajustes personales</h2></div>
          <button ref={closeButtonRef} className="he-icon-button" type="button" onClick={onClose} aria-label="Cerrar ajustes"><X size={20} /></button>
        </div>
        {error && <div className="he-alert error" role="alert"><CircleAlert size={17} /><span>{error}</span></div>}
        {message && <div className="he-alert success" role="status"><Check size={17} /><span>{message}</span></div>}

        <section className="he-settings-section">
          <h3>{darkMode ? <Moon size={18} /> : <Sun size={18} />} Apariencia</h3>
          <label className="he-theme-toggle"><span><b>Modo oscuro</b><small>Recordaremos esta preferencia en este dispositivo.</small></span><input type="checkbox" checked={darkMode} onChange={(event) => onThemeChange(event.target.checked)} /><i aria-hidden="true" /></label>
        </section>

        <form className="he-settings-section" onSubmit={saveProfile}>
          <h3><UserRound size={18} /> Perfil público</h3>
          <label>Nombre visible<input name="display_name" required minLength={2} maxLength={80} defaultValue={profile.display_name} /></label>
          <label>Descripción<textarea name="bio" rows={3} maxLength={500} defaultValue={profile.bio} placeholder="Contá un poco sobre vos y tu juego..." /></label>
          <button className="he-primary" type="submit" disabled={busy}>{busy ? "Guardando..." : "Guardar perfil"}</button>
        </form>

        <form className="he-settings-section" onSubmit={updateEmail}>
          <h3><Mail size={18} /> Correo electrónico</h3>
          <label>Correo actual<input value={email} readOnly /></label>
          <label>Nuevo correo<input name="email" type="email" required autoComplete="email" placeholder="vos@ejemplo.com" /></label>
          <small>Por seguridad, Supabase puede pedir confirmar el cambio desde los dos correos.</small>
          <button className="he-secondary" type="submit" disabled={busy}>{busy ? "Actualizando..." : "Solicitar cambio de correo"}</button>
        </form>

        <form className="he-settings-section" onSubmit={updatePassword}>
          <h3><LockKeyhole size={18} /> Contraseña</h3>
          <label>Nueva contraseña<input name="password" type="password" required minLength={8} autoComplete="new-password" /></label>
          <label>Repetí la contraseña<input name="password_confirmation" type="password" required minLength={8} autoComplete="new-password" /></label>
          <button className="he-secondary" type="submit" disabled={busy}>{busy ? "Actualizando..." : "Cambiar contraseña"}</button>
        </form>
      </section>
    </div>
  );
}
