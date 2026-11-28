import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Bookmark,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  Compass,
  Flag,
  Heart,
  ImagePlus,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  MessageSquareText,
  Moon,
  MoreHorizontal,
  Plus,
  Search,
  Send,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trophy,
  Users,
  X,
  Zap,
} from "lucide-react";
import { AuthGate } from "./auth";
import { supabase } from "./supabase";
import type {
  CommunityTab,
  Conversation,
  DashboardData,
  Match,
  Page,
  Player,
  Post,
  Team,
} from "./types";

type ModalKind = "post" | "match" | "team" | "tournament" | "profile" | "story";
type Toast = { text: string; tone: "success" | "warning" };

const emptyDashboard: DashboardData = {
  profile: { name: "Jugador", bio: "", zone: "", position: "", team: "" },
  posts: [],
  teams: [],
  players: [],
  matches: [],
  tournaments: [],
  conversations: [],
};

function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

function dateLabel(value: string, options?: Intl.DateTimeFormatOptions): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Fecha a coordinar";
  return new Intl.DateTimeFormat("es-AR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...options,
  }).format(date);
}

function timeAgo(value: string): string {
  const minutes = Math.max(1, Math.floor((Date.now() - new Date(value).getTime()) / 60_000));
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  return `hace ${Math.floor(hours / 24)} d`;
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function DashboardApp({ session }: { session: Session }) {
  const [data, setData] = useState<DashboardData>({
    ...emptyDashboard,
    profile: {
      ...emptyDashboard.profile,
      name: String(session.user.user_metadata?.display_name ?? "Jugador"),
    },
  });
  const [page, setPage] = useState<Page>("home");
  const [communityTab, setCommunityTab] = useState<CommunityTab>("teams");
  const [theme, setTheme] = useState<"dark" | "light">(
    () => (localStorage.getItem("hay-equipo-theme") as "dark" | "light") || "dark",
  );
  const [apiOnline, setApiOnline] = useState(Boolean(supabase));
  const [modal, setModal] = useState<ModalKind | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [search, setSearch] = useState("");
  const [activeChat, setActiveChat] = useState<string | null>(null);
  const [chatDraft, setChatDraft] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!supabase) return;

    async function loadProfileAndContent() {
      const [{ data: profile }, { data: posts }, { data: matches }] =
        await Promise.all([
          supabase!.from("profiles").select("*").eq("id", session.user.id).maybeSingle(),
          supabase!.from("posts").select("id,caption,created_at,author_id,profiles(display_name)").order("created_at", { ascending: false }),
          supabase!.from("matches").select("id,sport,modality,zone,scheduled_at,status,invitation_token").order("scheduled_at", { ascending: true }),
        ]);

      setData((current) => ({
        ...current,
        profile: profile
          ? {
              name: profile.display_name,
              bio: profile.bio ?? "",
              zone: profile.approximate_zone ?? "",
              position: "",
              team: "",
            }
          : current.profile,
        posts: (posts ?? []).map((post: any) => ({
          id: post.id,
          author: post.profiles?.display_name ?? "Jugador",
          handle: "@jugador",
          caption: post.caption,
          createdAt: post.created_at,
          likes: 0,
          liked: false,
          saved: false,
          comments: [],
        })),
        matches: (matches ?? []).map((match: any) => ({
          id: match.id,
          homeTeam: "Jugador",
          awayTeam: "Rival por confirmar",
          format: match.modality === "dobles" ? 7 : 5,
          zone: match.zone,
          scheduledAt: match.scheduled_at,
          status: match.status === "confirmed" ? "confirmed" : "proposed",
          vacancies: 2,
          requested: false,
        })),
      }));
    }

    void loadProfileAndContent();
  }, [session.user.id]);

  useEffect(() => {
    localStorage.setItem("hay-equipo-theme", theme);
  }, [theme]);

  function notify(text: string, tone: Toast["tone"] = "success") {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 3600);
  }

  async function persist(path: string, payload: unknown, success: string) {
    if (!supabase) {
      notify("Supabase no está configurado.", "warning");
      return;
    }

    try {
      if (path === "/api/profile") {
        const profile = payload as { name: string; bio: string; zone: string };
        const { error } = await supabase.from("profiles").update({
          display_name: profile.name,
          bio: profile.bio,
          approximate_zone: profile.zone,
        }).eq("id", session.user.id);
        if (error) throw error;
      } else if (path === "/api/posts") {
        const post = payload as { caption: string };
        const { error } = await supabase.from("posts").insert({
          author_id: session.user.id,
          caption: post.caption,
        });
        if (error) throw error;
      } else {
        notify("Esta función se completará en la siguiente fase.", "warning");
        return;
      }
      setApiOnline(true);
      notify(success);
    } catch (error) {
      setApiOnline(false);
      notify(error instanceof Error ? error.message : "No se pudo guardar el cambio.", "warning");
    }
  }

  function navigate(nextPage: Page) {
    setPage(nextPage);
    setMenuOpen(false);
    if (nextPage !== "chats") setActiveChat(null);
  }

  function toggleLike(post: Post) {
    const nextLiked = !post.liked;
    setData((current) => ({
      ...current,
      posts: current.posts.map((item) =>
        item.id === post.id
          ? { ...item, liked: nextLiked, likes: item.likes + (nextLiked ? 1 : -1) }
          : item,
      ),
    }));
    void persist(`/api/posts/${post.id}/likes`, { liked: nextLiked }, nextLiked ? "Te gusta esta publicación." : "Quitaste tu reacción.");
  }

  function toggleSave(post: Post) {
    setData((current) => ({
      ...current,
      posts: current.posts.map((item) =>
        item.id === post.id ? { ...item, saved: !item.saved } : item,
      ),
    }));
    notify(post.saved ? "Publicación quitada de guardados." : "Publicación guardada.");
  }

  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);

    if (modal === "post") {
      const caption = String(values.get("caption") ?? "").trim();
      if (!caption) {
        notify("Escribí algo para compartir.", "warning");
        return;
      }
      const post: Post = {
        id: newId("post"),
        author: data.profile.name,
        handle: `@${data.profile.name.toLowerCase().replace(/\s+/g, ".")}`,
        caption,
        createdAt: new Date().toISOString(),
        likes: 0,
        liked: false,
        saved: false,
        comments: [],
      };
      setData((current) => ({ ...current, posts: [post, ...current.posts] }));
      void persist("/api/posts", { caption }, "Publicación creada.");
    }

    if (modal === "story") {
      const caption = String(values.get("caption") ?? "").trim();
      if (!caption) {
        notify("Escribí una historia antes de compartir.", "warning");
        return;
      }
      notify("La publicación de historias estará disponible en la siguiente fase.", "warning");
    }

    if (modal === "match") {
      const homeTeam = String(values.get("homeTeam") ?? "").trim();
      const awayTeam = String(values.get("awayTeam") ?? "").trim();
      const zone = String(values.get("zone") ?? "").trim();
      const localDate = String(values.get("scheduledAt") ?? "");
      const scheduledAt = new Date(localDate);
      const format = Number(values.get("format")) === 7 ? 7 : 5;
      if (!homeTeam || !awayTeam || !zone || homeTeam === awayTeam) {
        notify("Completá los datos y elegí dos equipos distintos.", "warning");
        return;
      }
      if (Number.isNaN(scheduledAt.getTime()) || scheduledAt <= new Date()) {
        notify("Elegí una fecha futura para el partido.", "warning");
        return;
      }
      const match: Match = {
        id: newId("match"),
        homeTeam,
        awayTeam,
        format,
        zone,
        scheduledAt: scheduledAt.toISOString(),
        status: "proposed",
        vacancies: Number(values.get("vacancies")) || 2,
        requested: false,
      };
      setData((current) => ({ ...current, matches: [match, ...current.matches] }));
      void persist(
        "/api/matches",
        { homeTeam, awayTeam, format, zone, scheduledAt: match.scheduledAt, vacancies: match.vacancies },
        "Propuesta publicada.",
      );
    }

    if (modal === "team") {
      const name = String(values.get("name") ?? "").trim();
      const description = String(values.get("description") ?? "").trim();
      const zone = String(values.get("zone") ?? "").trim();
      const format = Number(values.get("format")) === 7 ? 7 : 5;
      const recruiting = values.get("recruiting") === "on";
      const positionNeeded = String(values.get("positionNeeded") ?? "").trim();
      if (name.length < 3 || !zone) {
        notify("El equipo necesita un nombre y una zona.", "warning");
        return;
      }
      const team: Team = {
        id: newId("team"),
        name,
        description,
        format,
        zone,
        captain: data.profile.name,
        members: 1,
        mine: true,
        requested: false,
        recruiting,
        positionNeeded,
      };
      setData((current) => ({ ...current, teams: [team, ...current.teams] }));
      void persist("/api/teams", { name, description, format, zone, recruiting, positionNeeded }, "Equipo creado.");
    }

    if (modal === "tournament") {
      const name = String(values.get("name") ?? "").trim();
      const zone = String(values.get("zone") ?? "").trim();
      const format = Number(values.get("format")) === 7 ? 7 : 5;
      const startDate = new Date(String(values.get("startDate") ?? ""));
      if (name.length < 4 || !zone || Number.isNaN(startDate.getTime()) || startDate <= new Date()) {
        notify("Completá el torneo con una fecha futura.", "warning");
        return;
      }
      void persist(
        "/api/tournaments",
        { name, zone, format, startDate: startDate.toISOString(), teamLimit: Number(values.get("teamLimit")) || 8 },
        "Torneo creado; no se procesan cobros.",
      );
      setData((current) => ({
        ...current,
        tournaments: [
          {
            id: newId("tournament"),
            name,
            zone,
            format,
            startDate: startDate.toISOString(),
            teamsRegistered: 1,
            teamLimit: Number(values.get("teamLimit")) || 8,
          },
          ...current.tournaments,
        ],
      }));
    }

    if (modal === "profile") {
      const profile = {
        name: String(values.get("name") ?? "").trim(),
        bio: String(values.get("bio") ?? "").trim(),
        zone: String(values.get("zone") ?? "").trim(),
        position: String(values.get("position") ?? "").trim(),
        team: String(values.get("team") ?? "").trim(),
      };
      if (!profile.name) {
        notify("El nombre no puede quedar vacío.", "warning");
        return;
      }
      setData((current) => ({ ...current, profile }));
      void persist("/api/profile", profile, "Perfil actualizado.");
    }

    setModal(null);
  }

  function addComment(post: Post, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const text = String(values.get("comment") ?? "").trim();
    if (!text || text.length > 280) {
      notify("El comentario debe tener entre 1 y 280 caracteres.", "warning");
      return;
    }
    setData((current) => ({
      ...current,
      posts: current.posts.map((item) =>
        item.id === post.id ? { ...item, comments: [...item.comments, text] } : item,
      ),
    }));
    void persist(`/api/posts/${post.id}/comments`, { text }, "Comentario agregado.");
    event.currentTarget.reset();
  }

  function requestToJoin(team: Team) {
    const requested = !team.requested;
    setData((current) => ({
      ...current,
      teams: current.teams.map((item) => item.id === team.id ? { ...item, requested } : item),
    }));
    void persist(`/api/teams/${team.id}/requests`, { requested }, requested ? "Solicitud enviada." : "Solicitud cancelada.");
  }

  function requestMatch(match: Match) {
    setData((current) => ({
      ...current,
      matches: current.matches.map((item) => item.id === match.id ? { ...item, requested: !item.requested } : item),
    }));
    void persist(`/api/matches/${match.id}/join`, {}, match.requested ? "Solicitud cancelada." : "Pediste sumarte al partido.");
  }

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!chatDraft.trim()) return;
    notify("El chat en tiempo real se habilitará en la siguiente fase.", "warning");
  }

  function signOut() {
    void supabase?.auth.signOut();
  }

  const activeConversation = data.conversations.find((item) => item.id === activeChat);
  const matchingPlayers = useMemo(
    () => data.players.filter((player) =>
      `${player.name} ${player.position} ${player.zone} ${player.team}`.toLowerCase().includes(search.toLowerCase()),
    ),
    [data.players, search],
  );
  const matchingTeams = useMemo(
    () => data.teams.filter((team) =>
      `${team.name} ${team.zone} ${team.description}`.toLowerCase().includes(search.toLowerCase()),
    ),
    [data.teams, search],
  );

  return (
    <div className={`app-shell ${theme}`}>
      <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true"><span>HE</span><i /></div>
          <div><strong>hay equipo</strong><small>Pádel y tenis</small></div>
          <button className="icon-button sidebar-close" aria-label="Cerrar menú" onClick={() => setMenuOpen(false)}><X size={18} /></button>
        </div>
        <div className="workspace-switch"><span className="workspace-avatar">LS</span><span><b>Los del Sur</b><small>Tu equipo</small></span><ChevronDown size={16} /></div>
        <div className="nav-caption">MENÚ</div>
        <nav className="side-nav" aria-label="Navegación principal">
          <NavButton page="home" active={page} icon={<Compass size={18} />} label="Inicio" onClick={navigate} />
          <NavButton page="matches" active={page} icon={<CalendarDays size={18} />} label="Partidos" onClick={navigate} />
          <NavButton page="community" active={page} icon={<Users size={18} />} label="Comunidad" onClick={navigate} />
          <NavButton page="chats" active={page} icon={<MessageCircle size={18} />} label="Chats" badge="2" onClick={navigate} />
          <NavButton page="profile" active={page} icon={<Shield size={18} />} label="Mi perfil" onClick={navigate} />
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-tip">
            <div className="tip-icon"><Sparkles size={16} /></div>
            <b>El próximo partido empieza acá.</b>
            <span>Encontrá tu lugar en la cancha.</span>
          </div>
          <button className="side-link" onClick={() => notify("Centro de ayuda: escribinos desde el perfil.")}><CircleHelp size={17} /> Ayuda</button>
          <div className="sidebar-user">
            <Avatar name={data.profile.name} />
            <span><b>{data.profile.name}</b><small>{data.profile.position}</small></span>
            <button className="icon-button"             aria-label="Cerrar sesión" onClick={signOut}><LogOut size={17} /></button>
          </div>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Abrir menú" onClick={() => setMenuOpen(true)}><Menu size={21} /></button>
          <div className="breadcrumb"><span>Hay Equipo</span><ChevronRight size={15} /><b>{pageTitle(page)}</b></div>
          <div className="topbar-actions">
            <div className={`connection-pill ${apiOnline ? "online" : ""}`}><span />{apiOnline ? "Supabase conectado" : "Sin conexión"}</div>
            <button className="icon-button theme-toggle" aria-label="Cambiar tema" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}</button>
            <button className="icon-button notification-button" aria-label="Notificaciones" onClick={() => notify("No tenés notificaciones nuevas.")}><Bell size={18} /><i /></button>
            <button className="topbar-create" onClick={() => setModal("match")}><Plus size={17} /> Crear</button>
          </div>
        </header>

        <main className="page-wrap">
          {!apiOnline && <div className="demo-banner"><span><Zap size={16} /> Conexión pendiente</span><p>Configurá las variables públicas de Supabase para operar con datos reales.</p></div>}
          {page === "home" && (
            <HomePage
              data={data}
              onCreatePost={() => setModal("post")}
              onCreateStory={() => setModal("story")}
              onNavigate={navigate}
              onLike={toggleLike}
              onSave={toggleSave}
              onComment={addComment}
              onRequestMatch={requestMatch}
            />
          )}
          {page === "matches" && (
            <MatchesPage
              data={data}
              onCreate={() => setModal("match")}
              onCreateTournament={() => setModal("tournament")}
              onRequest={requestMatch}
            />
          )}
          {page === "community" && (
            <CommunityPage
              tab={communityTab}
              onTabChange={setCommunityTab}
              teams={matchingTeams}
              players={matchingPlayers}
              search={search}
              onSearch={setSearch}
              onCreateTeam={() => setModal("team")}
              onJoin={requestToJoin}
              onChat={(player) => {
                const conversation = data.conversations.find((item) => item.title === player.name);
                if (conversation) {
                  setActiveChat(conversation.id);
                  navigate("chats");
                } else {
                  notify("El chat se habilita cuando la API tenga una conversación.");
                }
              }}
            />
          )}
          {page === "chats" && (
            <ChatsPage
              conversations={data.conversations}
              active={activeConversation}
              onSelect={(conversation) => setActiveChat(conversation.id)}
              onBack={() => setActiveChat(null)}
              draft={chatDraft}
              onDraftChange={setChatDraft}
              onSend={sendMessage}
            />
          )}
          {page === "profile" && (
            <ProfilePage
              data={data}
              onEdit={() => setModal("profile")}
              onTheme={() => setTheme(theme === "dark" ? "light" : "dark")}
              onSignOut={signOut}
              theme={theme}
            />
          )}
        </main>
      </div>

      <nav className="mobile-nav" aria-label="Navegación móvil">
        <MobileNavButton active={page === "home"} label="Inicio" icon={<Compass size={20} />} onClick={() => navigate("home")} />
        <MobileNavButton active={page === "community"} label="Explorar" icon={<Search size={20} />} onClick={() => navigate("community")} />
        <button className="mobile-create" aria-label="Crear" onClick={() => setModal("match")}><Plus size={23} /></button>
        <MobileNavButton active={page === "chats"} label="Chats" icon={<MessageCircle size={20} />} onClick={() => navigate("chats")} />
        <MobileNavButton active={page === "profile"} label="Perfil" icon={<Shield size={20} />} onClick={() => navigate("profile")} />
      </nav>

      {menuOpen && <button className="scrim menu-scrim" aria-label="Cerrar menú" onClick={() => setMenuOpen(false)} />}
      {modal && (
        <Modal title={modalTitle(modal)} onClose={() => setModal(null)}>
          <ModalForm
            kind={modal}
            data={data}
            onSubmit={submitForm}
            onCancel={() => setModal(null)}
          />
        </Modal>
      )}
      {toast && <div className={`toast ${toast.tone}`} role="status">{toast.tone === "success" ? <CheckCircle2 size={17} /> : <Flag size={17} />}{toast.text}</div>}
    </div>
  );
}

function pageTitle(page: Page): string {
  return { home: "Inicio", matches: "Partidos", community: "Comunidad", chats: "Chats", profile: "Mi perfil" }[page];
}

function NavButton({
  page, active, icon, label, badge, onClick,
}: {
  page: Page; active: Page; icon: ReactNode; label: string; badge?: string; onClick: (page: Page) => void;
}) {
  return (
    <button className={`nav-item ${active === page ? "active" : ""}`} onClick={() => onClick(page)}>
      {icon}<span>{label}</span>{badge && <small>{badge}</small>}
    </button>
  );
}

function MobileNavButton({ active, label, icon, onClick }: { active: boolean; label: string; icon: ReactNode; onClick: () => void }) {
  return <button className={`mobile-nav-item ${active ? "active" : ""}`} onClick={onClick}>{icon}<span>{label}</span></button>;
}

function Avatar({ name, size = "normal" }: { name: string; size?: "normal" | "small" | "large" }) {
  return <div className={`avatar ${size}`} aria-label={name}>{initials(name)}</div>;
}

function HomePage({
  data, onCreatePost, onCreateStory, onNavigate, onLike, onSave, onComment, onRequestMatch,
}: {
  data: DashboardData;
  onCreatePost: () => void;
  onCreateStory: () => void;
  onNavigate: (page: Page) => void;
  onLike: (post: Post) => void;
  onSave: (post: Post) => void;
  onComment: (post: Post, event: FormEvent<HTMLFormElement>) => void;
  onRequestMatch: (match: Match) => void;
}) {
  return (
    <>
      <div className="page-heading">
        <div><div className="eyebrow"><span className="live-dot" /> TU COMUNIDAD, EN JUEGO</div><h1>Buenas, {data.profile.name.split(" ")[0]} <span className="heading-ball">✳</span></h1><p>Un buen partido empieza encontrando a la gente indicada.</p></div>
        <button className="button primary" onClick={() => onNavigate("matches")}><CalendarDays size={17} /> Encontrar partido</button>
      </div>
      <Stories data={data} onCreate={onCreateStory} />
      <div className="content-grid">
        <section className="feed-column">
          <div className="composer-card">
            <Avatar name={data.profile.name} />
            <button className="composer-placeholder" onClick={onCreatePost}>¿Qué pasa en la cancha?</button>
            <button className="composer-action" aria-label="Agregar foto" onClick={onCreatePost}><ImagePlus size={18} /></button>
            <button className="composer-submit" onClick={onCreatePost}><Plus size={18} /><span>Publicar</span></button>
          </div>
          <div className="section-title-row"><div><h2>El muro</h2><p>Lo que está pasando cerca tuyo</p></div><button className="text-button"><SlidersHorizontal size={15} /> Para vos</button></div>
          {data.posts.map((post) => <PostCard key={post.id} post={post} onLike={onLike} onSave={onSave} onComment={onComment} />)}
          {data.posts.length === 0 && <EmptyCard icon={<MessageSquareText size={22} />} title="El muro está tranquilo" text="Compartí una jugada para empezar la conversación." />}
        </section>
        <aside className="right-rail">
          <NextMatchCard match={data.matches[0]} onNavigate={onNavigate} onRequest={onRequestMatch} />
          <div className="rail-card">
            <div className="rail-title"><div><span className="icon-tile lime"><Users size={17} /></span><div><h3>Equipos cerca</h3><p>Encontrá tu lugar</p></div></div><button className="icon-button" aria-label="Ver comunidad" onClick={() => onNavigate("community")}><ArrowRight size={17} /></button></div>
            <div className="mini-team-list">
              {data.teams.filter((team) => !team.mine).slice(0, 3).map((team) => <div className="mini-team" key={team.id}><TeamCrest team={team} /><span><b>{team.name}</b><small>{team.zone} · Fútbol {team.format}</small></span><ChevronRight size={16} /></div>)}
            </div>
            <button className="rail-link" onClick={() => onNavigate("community")}>Explorar todos <ArrowRight size={14} /></button>
          </div>
          <div className="sponsor-card"><div className="sponsor-label">ESPACIO PARA LA COMUNIDAD</div><h3>Tu cancha, tu barrio.</h3><p>¿Tenés un comercio o armás torneos? Consultá por un espacio patrocinado.</p><button className="sponsor-link" onClick={() => onNavigate("profile")}>Consultar al equipo <ArrowUpRight size={15} /></button></div>
          <p className="rail-footnote">Comunidad deportiva real · Pádel y tenis.</p>
        </aside>
      </div>
    </>
  );
}

function Stories({ data, onCreate }: { data: DashboardData; onCreate: () => void }) {
  const stories = [
    { name: "Tu historia", own: true },
    ...data.players.slice(0, 4).map((player) => ({ name: player.name, own: false })),
  ];
  return (
    <div className="stories-row">
      {stories.map((story, index) => <button className="story" key={`${story.name}-${index}`} onClick={story.own ? onCreate : () => onCreate()}>
        <span className={`story-ring ${story.own ? "own" : ""}`}><Avatar name={story.name} size="large" />{story.own && <i><Plus size={13} /></i>}</span><span>{story.name}</span>
      </button>)}
      <button className="story-more" onClick={onCreate}>Compartí un momento <ArrowRight size={15} /></button>
    </div>
  );
}

function PostCard({ post, onLike, onSave, onComment }: {
  post: Post; onLike: (post: Post) => void; onSave: (post: Post) => void; onComment: (post: Post, event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <article className="post-card">
      <div className="post-head"><Avatar name={post.author} /><div className="post-author"><b>{post.author}</b><span>{post.handle} · {timeAgo(post.createdAt)}</span></div><button className="icon-button" aria-label="Más opciones"><MoreHorizontal size={20} /></button></div>
      <p className="post-caption">{post.caption}</p>
      {post.artwork && <PostArtwork variant={post.artwork} />}
      <div className="post-counts"><span>{post.likes} me gusta</span><span>{post.comments.length} comentarios</span></div>
      <div className="post-actions">
        <button className={post.liked ? "liked" : ""} onClick={() => onLike(post)}><Heart size={18} fill={post.liked ? "currentColor" : "none"} /> Me gusta</button>
        <button onClick={() => document.getElementById(`comment-${post.id}`)?.focus()}><MessageCircle size={18} /> Comentar</button>
        <button className={`save-action ${post.saved ? "saved" : ""}`} aria-label={post.saved ? "Quitar de guardados" : "Guardar"} onClick={() => onSave(post)}><Bookmark size={18} fill={post.saved ? "currentColor" : "none"} /><span>Guardar</span></button>
      </div>
      {post.comments.slice(-2).map((comment, index) => <div className="comment-preview" key={`${post.id}-${index}`}><b>{index === post.comments.length - 1 ? "Jugador" : "Comunidad"}</b> {comment}</div>)}
      <form className="comment-form" onSubmit={(event) => onComment(post, event)}><Avatar name="Alex Fernández" size="small" /><input id={`comment-${post.id}`} name="comment" maxLength={280} placeholder="Sumate a la charla..." aria-label="Escribir comentario" /><button aria-label="Enviar comentario"><Send size={16} /></button></form>
    </article>
  );
}

function PostArtwork({ variant }: { variant: NonNullable<Post["artwork"]> }) {
  const content = {
    match: { label: "DOMINGO DE FÚTBOL", title: "CANCHA\nY AMIGOS", meta: "EL TERCER TIEMPO TAMBIÉN CUENTA", icon: <Zap size={20} /> },
    recruitment: { label: "BUSCAMOS JUGADORA", title: "UNA MÁS\nAL EQUIPO", meta: "JUEVES · PALERMO · FÚTBOL 7", icon: <Users size={20} /> },
    night: { label: "NOCHE DE CANCHA", title: "NO SE\nNEGOCIA", meta: "JUEVES 21:00 · EQUIPO COMPLETO", icon: <Sparkles size={20} /> },
  }[variant];
  return <div className={`post-artwork ${variant}`}><div className="art-lines" /><span className="art-label">{content.icon}{content.label}</span><strong>{content.title.split("\n").map((line) => <span key={line}>{line}</span>)}</strong><span className="art-meta">{content.meta}</span><div className="art-ball">⚽</div></div>;
}

function NextMatchCard({ match, onNavigate, onRequest }: { match?: Match; onNavigate: (page: Page) => void; onRequest: (match: Match) => void }) {
  if (!match) return <div className="rail-card"><h3>Tu próximo partido</h3><p>Creá una propuesta para empezar a organizarlo.</p><button className="button primary full" onClick={() => onNavigate("matches")}><Plus size={16} /> Crear partido</button></div>;
  return <div className="next-match-card"><div className="match-card-top"><span className="pill lime">PRÓXIMO CRUCE</span><button className="icon-button" aria-label="Ver partidos" onClick={() => onNavigate("matches")}><ArrowRight size={17} /></button></div><div className="match-date"><CalendarDays size={15} /> {dateLabel(match.scheduledAt, { weekday: "long", day: "numeric", month: "long" })}</div><div className="scoreboard"><TeamCrest /><b>{match.homeTeam}</b><span>VS</span><b>{match.awayTeam}</b><TeamCrest /></div><div className="match-meta"><span><MapPin size={14} />{match.zone}</span><span><Users size={14} />Partido organizado</span></div><button className="button primary full" onClick={() => onRequest(match)}>{match.requested ? <><Check size={16} /> Solicitud enviada</> : <><Plus size={16} /> Pedir un lugar</>}</button></div>;
}

function MatchesPage({ data, onCreate, onCreateTournament, onRequest }: {
  data: DashboardData; onCreate: () => void; onCreateTournament: () => void; onRequest: (match: Match) => void;
}) {
  return <>
    <PageHeader eyebrow="ORGANIZÁ EL ENCUENTRO" title="Partidos" description="Encontrá rival, elegí cancha y pongan fecha." action={<button className="button primary" onClick={onCreate}><Plus size={17} /> Proponer partido</button>} />
    <div className="match-toolbar"><div className="filter-chips"><button className="filter-chip active">Todos <span>{data.matches.length}</span></button><button className="filter-chip">Fútbol 5</button><button className="filter-chip">Fútbol 7</button></div><button className="text-button"><SlidersHorizontal size={15} /> Filtrar</button></div>
    <div className="matches-layout"><section className="match-list">
      {data.matches.map((match) => <MatchCard key={match.id} match={match} onRequest={onRequest} />)}
      {data.matches.length === 0 && <EmptyCard icon={<CalendarDays size={22} />} title="Todavía no hay cruces" text="Armá una propuesta para ordenar el próximo encuentro." action={<button className="button primary" onClick={onCreate}><Plus size={16} /> Crear propuesta</button>} />}
    </section><aside className="matches-aside">
      <div className="rail-card tournament-callout"><span className="icon-tile orange"><Trophy size={18} /></span><div className="eyebrow">MODO ORGANIZADOR</div><h3>¿Sale un torneo?</h3><p>Armá una competencia para tu zona y coordiná los equipos.</p><button className="button secondary full" onClick={onCreateTournament}>Crear torneo <ArrowRight size={16} /></button><small>Sin cobros ni inscripciones pagas en esta versión.</small></div>
      <div className="rail-card"><div className="section-title-row compact"><div><h3>Torneos cerca</h3><p>Actividad de la comunidad</p></div><Trophy size={18} className="muted-icon" /></div>
        {data.tournaments.map((tournament) => <div className="tournament-row" key={tournament.id}><div className="crest-small"><Trophy size={16} /></div><div><b>{tournament.name}</b><small>{tournament.zone} · Fútbol {tournament.format}</small><div className="progress-track"><span style={{ width: `${Math.min(100, tournament.teamsRegistered / tournament.teamLimit * 100)}%` }} /></div><small>{tournament.teamsRegistered}/{tournament.teamLimit} equipos</small></div></div>)}
        {data.tournaments.length === 0 && <p className="muted-text">Todavía no hay torneos publicados.</p>}
      </div>
    </aside></div>
  </>;
}

function MatchCard({ match, onRequest }: { match: Match; onRequest: (match: Match) => void }) {
  return <article className="match-card"><div className="match-date-block"><span>{new Date(match.scheduledAt).toLocaleDateString("es-AR", { day: "2-digit" })}</span><b>{new Date(match.scheduledAt).toLocaleDateString("es-AR", { month: "short" }).replace(".", "").toUpperCase()}</b></div><div className="match-card-content"><div className="match-card-label"><span className={`status-dot ${match.status}`} />{match.status === "confirmed" ? "Confirmado" : "Propuesta abierta"}<span>·</span><span>Fútbol {match.format}</span></div><div className="match-teams"><b>{match.homeTeam}</b><span>vs.</span><b>{match.awayTeam}</b></div><div className="match-card-meta"><span><Clock3 size={14} />{new Date(match.scheduledAt).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}</span><span><MapPin size={14} />{match.zone}</span><span><Users size={14} />{match.vacancies} lugares</span></div></div><button className={`button ${match.requested ? "secondary" : "outline"}`} onClick={() => onRequest(match)}>{match.requested ? <><Check size={15} /> Pedido enviado</> : "Ver detalles"}</button></article>;
}

function CommunityPage({ tab, onTabChange, teams, players, search, onSearch, onCreateTeam, onJoin, onChat }: {
  tab: CommunityTab; onTabChange: (tab: CommunityTab) => void; teams: Team[]; players: Player[]; search: string; onSearch: (value: string) => void; onCreateTeam: () => void; onJoin: (team: Team) => void; onChat: (player: Player) => void;
}) {
  return <>
    <PageHeader eyebrow="LA GENTE HACE AL EQUIPO" title="Comunidad" description="Equipos y jugadores para que el próximo partido salga." action={<button className="button primary" onClick={onCreateTeam}><Plus size={17} /> Crear equipo</button>} />
    <div className="community-toolbar"><div className="segmented-control"><button className={tab === "teams" ? "selected" : ""} onClick={() => onTabChange("teams")}><Users size={16} /> Equipos</button><button className={tab === "players" ? "selected" : ""} onClick={() => onTabChange("players")}><Compass size={16} /> Jugadores</button></div><label className="search-field"><Search size={17} /><input value={search} onChange={(event) => onSearch(event.target.value)} placeholder={tab === "teams" ? "Buscar equipos o zonas" : "Nombre, posición o zona"} /><kbd>/</kbd></label><button className="icon-button filter-button" aria-label="Filtros"><SlidersHorizontal size={18} /></button></div>
    {tab === "teams" ? <div className="team-grid">
      {teams.map((team) => <TeamCard key={team.id} team={team} onJoin={onJoin} />)}
      {teams.length === 0 && <EmptyCard icon={<Users size={22} />} title="No encontramos equipos" text="Probá con otra zona o nombre." />}
    </div> : <div className="player-grid">
      {players.map((player) => <PlayerCard key={player.id} player={player} onChat={onChat} />)}
      {players.length === 0 && <EmptyCard icon={<Search size={22} />} title="No encontramos jugadores" text="Probá con otro nombre, posición o zona." />}
    </div>}
  </>;
}

function TeamCard({ team, onJoin }: { team: Team; onJoin: (team: Team) => void }) {
  return <article className="team-card"><div className="team-card-cover"><div className="cover-lines" /><TeamCrest team={team} large /><span className="format-tag">FÚTBOL {team.format}</span></div><div className="team-card-body"><div className="team-card-heading"><h3>{team.name}</h3>{team.mine && <span className="pill lime">TU EQUIPO</span>}</div><p>{team.description}</p><div className="team-meta"><span><MapPin size={14} />{team.zone}</span><span><Users size={14} />{team.members} jugadores</span></div>{team.recruiting && <div className="recruiting-note"><Zap size={14} /> Busca {team.positionNeeded || "jugadores"}</div>}<button className={`button ${team.mine ? "outline" : team.requested ? "secondary" : "primary"} full`} onClick={() => onJoin(team)} disabled={team.mine}>{team.mine ? "Capitán" : team.requested ? <><Check size={15} /> Solicitud enviada</> : "Pedir sumarme"}</button></div></article>;
}

function PlayerCard({ player, onChat }: { player: Player; onChat: (player: Player) => void }) {
  return <article className="player-card"><div className="player-card-head"><Avatar name={player.name} size="large" /><span className={`availability ${player.available ? "available" : ""}`}>{player.available ? "Disponible" : "En equipo"}</span><button className="icon-button" aria-label={`Más opciones para ${player.name}`}><MoreHorizontal size={18} /></button></div><h3>{player.name}</h3><p>{player.position} <span>·</span> {player.zone}</p><div className="player-team"><TeamCrest /><span>{player.team}</span></div><button className="button outline full" onClick={() => onChat(player)}><MessageCircle size={16} /> Enviar mensaje</button></article>;
}

function ChatsPage({ conversations, active, onSelect, onBack, draft, onDraftChange, onSend }: {
  conversations: Conversation[]; active?: Conversation; onSelect: (conversation: Conversation) => void; onBack: () => void; draft: string; onDraftChange: (value: string) => void; onSend: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return <>
    <PageHeader eyebrow="CONVERSACIONES" title="Chats" description="Coordiná con jugadores, equipos y rivales." />
    <div className={`chat-layout ${active ? "conversation-open" : ""}`}>
      <section className="chat-list-panel"><div className="chat-panel-heading"><h2>Mensajes</h2><button className="icon-button" aria-label="Nuevo mensaje"><Plus size={18} /></button></div><label className="search-field chat-search"><Search size={16} /><input placeholder="Buscar conversación" /></label>
        {conversations.map((conversation) => <button key={conversation.id} className={`conversation-row ${active?.id === conversation.id ? "selected" : ""}`} onClick={() => onSelect(conversation)}><Avatar name={conversation.title} /><span className="conversation-copy"><b>{conversation.title}</b><small>{conversation.messages.at(-1)?.text ?? conversation.subtitle}</small></span><span className="conversation-time">{timeAgo(conversation.updatedAt).replace("hace ", "")}{conversation.unread > 0 && <i>{conversation.unread}</i>}</span></button>)}
        {conversations.length === 0 && <EmptyCard icon={<MessageCircle size={20} />} title="Todavía no hay chats" text="Abrí un perfil para iniciar una conversación." />}
      </section>
      <section className="conversation-panel">
        {active ? <>
          <div className="conversation-header"><button className="icon-button chat-back" aria-label="Volver a conversaciones" onClick={onBack}><ArrowLeft size={18} /></button><Avatar name={active.title} /><div><b>{active.title}</b><small>{active.subtitle}</small></div><button className="icon-button" aria-label="Información del chat"><MoreHorizontal size={19} /></button></div>
          <div className="chat-context"><CalendarDays size={15} /><span>Conversación deportiva</span><button>Ver partido</button></div>
          <div className="message-list">{active.messages.map((message, index) => <div key={`${message.createdAt}-${index}`} className={`message-row ${message.mine ? "mine" : ""}`}>{!message.mine && <Avatar name={active.title} size="small" />}<div className="message-content">{!message.mine && <small>{message.author}</small>}<div className="message-bubble">{message.text}</div><time>{new Date(message.createdAt).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}</time></div></div>)}</div>
          <form className="chat-composer" onSubmit={onSend}><button type="button" className="icon-button" aria-label="Adjuntar archivo" disabled><Plus size={19} /></button><input value={draft} onChange={(event) => onDraftChange(event.target.value)} placeholder="Escribí un mensaje..." aria-label="Mensaje" /><button className="send-button" aria-label="Enviar mensaje" disabled={!draft.trim()}><Send size={17} /></button></form>
        </> : <div className="chat-empty"><div className="empty-illustration"><MessageCircle size={29} /></div><h3>Elegí una conversación</h3><p>Los chats reales se habilitarán en la siguiente fase.</p></div>}
      </section>
    </div>
  </>;
}

function ProfilePage({ data, onEdit, onTheme, onSignOut, theme }: { data: DashboardData; onEdit: () => void; onTheme: () => void; onSignOut: () => void; theme: "dark" | "light" }) {
  return <>
    <PageHeader eyebrow="TU IDENTIDAD EN LA CANCHA" title="Mi perfil" description="Contales quién sos y qué lugar ocupás en el equipo." action={<button className="button outline" onClick={onEdit}><Users size={16} /> Editar perfil</button>} />
    <div className="profile-layout"><section className="profile-main">
      <div className="profile-hero"><div className="profile-cover"><div className="cover-lines" /><span className="profile-label"><Shield size={14} /> PERFIL DE JUGADOR</span></div><div className="profile-details"><Avatar name={data.profile.name} size="large" /><div className="profile-name"><h2>{data.profile.name}</h2><p>{data.profile.bio || "Sumá una descripción para tu perfil."}</p><div className="profile-meta"><span><MapPin size={14} />{data.profile.zone}</span><span><Users size={14} />{data.profile.team}</span></div></div><button className="button outline profile-edit-mobile" onClick={onEdit}>Editar</button></div></div>
      <div className="stats-grid"><Stat label="Partidos jugados" value="—" detail="Se muestra con datos reales" /><Stat label="Equipos" value={String(data.teams.filter((team) => team.mine).length)} detail="Tu comunidad" /><Stat label="Publicaciones" value={String(data.posts.length)} detail="Contenido publicado" /></div>
      <div className="rail-card profile-activity"><div className="section-title-row compact"><div><h3>Actividad reciente</h3><p>Lo que compartiste con la comunidad</p></div><ArrowDownRight size={18} className="muted-icon" /></div>{data.posts.slice(0, 2).map((post) => <div className="activity-row" key={post.id}><span className="activity-icon"><MessageSquareText size={16} /></span><span><b>Publicaste en el muro</b><small>{post.caption}</small></span><time>{timeAgo(post.createdAt)}</time></div>)}</div>
    </section><aside className="profile-side"><div className="rail-card"><h3>Preferencias</h3><p>Una experiencia que se siente tuya.</p><button className="preference-row" onClick={onTheme}>{theme === "dark" ? <Moon size={17} /> : <Sun size={17} />}<span><b>Apariencia</b><small>{theme === "dark" ? "Tema oscuro" : "Tema claro"}</small></span><span className="preference-value">Cambiar</span></button><div className="preference-row disabled"><Bell size={17} /><span><b>Notificaciones</b><small>Configuración en desarrollo</small></span><span className="preference-value">Pronto</span></div></div><div className="rail-card privacy-card"><Shield size={18} /><h3>Tu privacidad, primero.</h3><p>Los datos deportivos se protegen con autenticación y políticas de acceso.</p><button className="text-button" onClick={() => window.alert("Tus datos se almacenan en Supabase. Las políticas RLS controlan quién puede leer o modificar cada registro.")}>Cómo se guardan los datos <ArrowRight size={14} /></button></div><button className="button outline full logout-button" onClick={onSignOut}><LogOut size={16} /> Cerrar sesión</button></aside></div>
  </>;
}

function Stat({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="stat-card"><span>{label}</span><b>{value}</b><small>{detail}</small></div>;
}

function PageHeader({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <div className="page-heading inner-page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

function TeamCrest({ team, large = false }: { team?: Team; large?: boolean }) {
  const initialsText = team ? initials(team.name) : "FC";
  return <div className={`team-crest ${large ? "large" : ""}`} aria-label={team?.name ?? "Equipo"}><span>{initialsText}</span><i /></div>;
}

function EmptyCard({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return <div className="empty-card"><span className="empty-icon">{icon}</span><h3>{title}</h3><p>{text}</p>{action}</div>;
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-head"><div><span className="eyebrow">HAY EQUIPO</span><h2 id="modal-title">{title}</h2></div><button className="icon-button" aria-label="Cerrar" onClick={onClose}><X size={19} /></button></div>{children}</section></div>;
}

function ModalForm({ kind, data, onSubmit, onCancel }: { kind: ModalKind; data: DashboardData; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void }) {
  const teamOptions = data.teams.map((team) => <option value={team.name} key={team.id}>{team.name}</option>);
  const inTwoDays = new Date(Date.now() + 2 * 24 * 60 * 60_000).toISOString().slice(0, 16);
  const inTwoWeeks = new Date(Date.now() + 14 * 24 * 60 * 60_000).toISOString().slice(0, 16);
  return <form className="modal-form" onSubmit={onSubmit}>
    {kind === "post" && <><p className="form-intro">Compartí una jugada, una convocatoria o un momento de equipo.</p><label className="field-label">¿Qué querés contar?<textarea name="caption" rows={4} maxLength={500} required placeholder="Hoy la cancha estuvo..." autoFocus /></label><div className="form-footnote"><ImagePlus size={16} /> Las fotos se habilitan cuando conectemos el almacenamiento.</div></>}
    {kind === "story" && <><p className="form-intro">Una historia breve para tu comunidad.</p><label className="field-label">Tu historia<textarea name="caption" rows={3} maxLength={100} required placeholder="¿Qué pasa en la cancha?" autoFocus /></label></>}
    {kind === "match" && <><p className="form-intro">Completá los datos para publicar una propuesta de partido.</p><div className="form-row"><label className="field-label">Tu equipo<select name="homeTeam" defaultValue={data.profile.team}>{teamOptions}</select></label><label className="field-label">Equipo rival<input name="awayTeam" placeholder="Elegí o invitá un equipo" required /></label></div><div className="form-row"><label className="field-label">Formato<select name="format" defaultValue="5"><option value="5">Fútbol 5</option><option value="7">Fútbol 7</option></select></label><label className="field-label">Lugares disponibles<select name="vacancies" defaultValue="2"><option value="1">1 lugar</option><option value="2">2 lugares</option><option value="3">3 lugares</option><option value="4">4 o más</option></select></label></div><div className="form-row"><label className="field-label">Fecha y hora<input type="datetime-local" name="scheduledAt" defaultValue={inTwoDays} required /></label><label className="field-label">Zona / cancha<input name="zone" defaultValue={data.profile.zone} required /></label></div><div className="form-footnote"><Shield size={15} /> Coordinar una cancha no reserva el lugar ni procesa pagos.</div></>}
    {kind === "team" && <><p className="form-intro">Creá un equipo para encontrar jugadores y organizar partidos.</p><label className="field-label">Nombre del equipo<input name="name" minLength={3} required placeholder="Ej. Los del Parque" autoFocus /></label><label className="field-label">Descripción<input name="description" placeholder="Una línea sobre el equipo" /></label><div className="form-row"><label className="field-label">Formato<select name="format"><option value="5">Fútbol 5</option><option value="7">Fútbol 7</option></select></label><label className="field-label">Zona<input name="zone" defaultValue={data.profile.zone} required /></label></div><label className="checkbox-field"><input type="checkbox" name="recruiting" /><span>Estamos buscando jugadores</span></label><label className="field-label">Posición que buscan<input name="positionNeeded" placeholder="Ej. Arquera" /></label></>}
    {kind === "tournament" && <><p className="form-intro">Organizá una competencia gratuita en tu zona.</p><label className="field-label">Nombre del torneo<input name="name" minLength={4} required placeholder="Ej. Copa Barrial" autoFocus /></label><div className="form-row"><label className="field-label">Formato<select name="format"><option value="5">Fútbol 5</option><option value="7">Fútbol 7</option></select></label><label className="field-label">Zona<input name="zone" defaultValue={data.profile.zone} required /></label></div><div className="form-row"><label className="field-label">Fecha de inicio<input type="datetime-local" name="startDate" defaultValue={inTwoWeeks} required /></label><label className="field-label">Máximo de equipos<input type="number" name="teamLimit" min={2} max={64} defaultValue={8} required /></label></div><div className="form-footnote"><Shield size={15} /> No se cobran inscripciones ni se procesan pagos.</div></>}
    {kind === "profile" && <><p className="form-intro">Estos datos forman parte de tu perfil deportivo.</p><label className="field-label">Nombre<input name="name" defaultValue={data.profile.name} required autoFocus /></label><label className="field-label">Descripción<input name="bio" defaultValue={data.profile.bio} maxLength={120} /></label><div className="form-row"><label className="field-label">Zona<input name="zone" defaultValue={data.profile.zone} /></label><label className="field-label">Posición<select name="position" defaultValue={data.profile.position}><option>Arquera</option><option>Defensora</option><option>Mediocampista</option><option>Delantera</option><option>Jugador/a polivalente</option></select></label></div><label className="field-label">Equipo<input name="team" defaultValue={data.profile.team} /></label></>}
    <div className="modal-actions"><button type="button" className="button outline" onClick={onCancel}>Cancelar</button><button className="button primary">{modalSubmitLabel(kind)} <ArrowRight size={16} /></button></div>
  </form>;
}

function modalTitle(kind: ModalKind): string {
  return { post: "Nueva publicación", story: "Nueva historia", match: "Proponer un partido", team: "Crear equipo", tournament: "Crear torneo", profile: "Editar perfil" }[kind];
}

function modalSubmitLabel(kind: ModalKind): string {
  return { post: "Publicar", story: "Compartir", match: "Publicar propuesta", team: "Crear equipo", tournament: "Crear torneo", profile: "Guardar cambios" }[kind];
}

export default function App() {
  return <AuthGate>{(session) => <DashboardApp session={session} />}</AuthGate>;
}
