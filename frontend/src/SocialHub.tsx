import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  Bell,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Compass,
  Heart,
  ImagePlus,
  MessageCircle,
  MessageSquareText,
  Pencil,
  Plus,
  Mic,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  UsersRound,
  X,
} from "lucide-react";
import { supabase } from "./supabase";
import { describeSocialMedia, getVideoDurationSeconds, type SocialMediaContext, type SocialMediaKind } from "./socialMedia.js";
import "./social.css";

type Section = "wall" | "discover" | "stories" | "teams" | "tournaments" | "chats" | "activity";
type Sport = "padel" | "tennis";

interface Person {
  id: string;
  display_name: string;
  approximate_zone: string | null;
  bio: string;
  sports: string[];
}

interface Post {
  id: string;
  author_id: string;
  caption: string;
  media_path: string | null;
  media_kind: "image" | "video" | null;
  media_duration_seconds: number | null;
  created_at: string;
  media_url?: string;
}

interface Team {
  id: string;
  owner_id: string;
  name: string;
  description: string;
  sport: Sport;
  zone: string;
  is_recruiting: boolean;
}

interface TeamMember {
  team_id: string;
  player_id: string;
  role: "captain" | "member";
  status: "requested" | "accepted" | "declined";
}

interface Tournament {
  id: string;
  organizer_id: string;
  name: string;
  sport: Sport;
  zone: string;
  starts_at: string;
  team_limit: number;
  status: "open" | "finished" | "cancelled";
}

interface TournamentEntry {
  tournament_id: string;
  team_id: string;
  requested_by: string;
  status: "requested" | "accepted" | "declined";
}

interface Story {
  id: string;
  user_id: string;
  caption: string;
  media_path: string;
  media_kind: "image" | "video";
  media_duration_seconds: number | null;
  created_at: string;
  expires_at: string;
  media_url?: string;
}

interface SocialComment {
  id: string;
  post_id: string;
  user_id: string;
  body: string;
  created_at: string;
}

interface Reaction {
  post_id: string;
  user_id: string;
}

interface NotificationItem {
  id: string;
  actor_id: string | null;
  kind: string;
  entity_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
}

interface Conversation {
  id: string;
  participant_low: string;
  participant_high: string;
  updated_at: string;
}

interface DirectMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string | null;
  created_at: string;
  read_at: string | null;
  media_path: string | null;
  media_kind: SocialMediaKind | null;
  media_url?: string;
}

const sections: { id: Section; label: string }[] = [
  { id: "wall", label: "Muro" },
  { id: "discover", label: "Explorar" },
  { id: "stories", label: "Historias" },
  { id: "teams", label: "Equipos" },
  { id: "tournaments", label: "Torneos" },
  { id: "chats", label: "Chats" },
  { id: "activity", label: "Actividad" },
];

const sectionTitles: Record<Section, string> = {
  wall: "Muro de la comunidad",
  discover: "Explorar jugadores y cancha",
  stories: "Historias de cancha",
  teams: "Equipos",
  tournaments: "Torneos",
  chats: "Mensajes privados",
  activity: "Notificaciones",
};

function describeError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "No se pudo completar la operación. Revisá tu conexión e intentá nuevamente.";
}

function dateTimeMinimum(): string {
  const date = new Date(Date.now() + 60_000);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

async function uploadMedia(file: File, userId: string, folder: string, context: SocialMediaContext, conversationId?: string) {
  if (!supabase) throw new Error("Supabase no está configurado.");
  const descriptor = describeSocialMedia(file, context);
  const durationSeconds = descriptor.kind === "video" ? await getVideoDurationSeconds(file) : null;
  const directory = conversationId ? `${userId}/${folder}/${conversationId}` : `${userId}/${folder}`;
  const path = `${directory}/${crypto.randomUUID()}.${descriptor.extension}`;
  const { error } = await supabase.storage.from("community-media").upload(path, file, {
    contentType: descriptor.contentType,
    upsert: false,
  });
  if (error) throw error;
  return { path, kind: descriptor.kind, durationSeconds };
}

export function SocialHub({ session }: { session: Session }) {
  const [section, setSection] = useState<Section>("wall");
  const [people, setPeople] = useState<Person[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [comments, setComments] = useState<SocialComment[]>([]);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [tournamentEntries, setTournamentEntries] = useState<TournamentEntry[]>([]);
  const [stories, setStories] = useState<Story[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [selectedConversation, setSelectedConversation] = useState("");
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [postText, setPostText] = useState("");
  const [postMedia, setPostMedia] = useState<File | null>(null);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editingPostText, setEditingPostText] = useState("");
  const [pendingDeletePostId, setPendingDeletePostId] = useState<string | null>(null);
  const [storyText, setStoryText] = useState("");
  const [storyMedia, setStoryMedia] = useState<File | null>(null);
  const [chatMedia, setChatMedia] = useState<File | null>(null);
  const [discoverSport, setDiscoverSport] = useState<"all" | Sport>("all");
  const [recording, setRecording] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const seenNotifications = useRef(new Set<string>());
  const notificationsLoaded = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => () => {
    recorderRef.current?.stream.getTracks().forEach((track) => track.stop());
    recordingStreamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const loadData = useCallback(async () => {
    if (!supabase) return;
    if (!notificationsLoaded.current) setLoading(true);
    setError("");
    try {
      const [
        peopleResult,
        postsResult,
        teamsResult,
        teamMembersResult,
        tournamentsResult,
        entriesResult,
        storiesResult,
        notificationsResult,
        membersResult,
        playerSportsResult,
      ] = await Promise.all([
        supabase.from("profiles").select("id,display_name,approximate_zone,bio").order("display_name").limit(500),
        supabase.from("posts").select("id,author_id,caption,media_path,media_kind,media_duration_seconds,created_at").order("created_at", { ascending: false }).limit(50),
        supabase.from("teams").select("id,owner_id,name,description,sport,zone,is_recruiting").order("created_at", { ascending: false }).limit(100),
        supabase.from("team_members").select("team_id,player_id,role,status").limit(1000),
        supabase.from("tournaments").select("id,organizer_id,name,sport,zone,starts_at,team_limit,status").order("starts_at").limit(100),
        supabase.from("tournament_entries").select("tournament_id,team_id,requested_by,status").limit(1000),
        supabase.from("stories").select("id,user_id,caption,media_path,media_kind,media_duration_seconds,created_at,expires_at").gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(100),
        supabase.from("notifications").select("id,actor_id,kind,entity_id,body,created_at,read_at").order("created_at", { ascending: false }).limit(50),
        supabase.from("conversation_members").select("conversation_id,user_id"),
        supabase.from("player_sports").select("player_id,sport"),
      ]);
      for (const result of [peopleResult, postsResult, teamsResult, teamMembersResult, tournamentsResult, entriesResult, storiesResult, notificationsResult, membersResult, playerSportsResult]) {
        if (result.error) throw result.error;
      }

      const postRows = (postsResult.data ?? []) as Post[];
      const storyRows = (storiesResult.data ?? []) as Story[];
      const postIds = postRows.map((post) => post.id);
      const [commentResult, reactionResult] = postIds.length
        ? await Promise.all([
            supabase.from("post_comments").select("id,post_id,user_id,body,created_at").in("post_id", postIds).order("created_at"),
            supabase.from("post_reactions").select("post_id,user_id").in("post_id", postIds),
          ])
        : [{ data: [], error: null }, { data: [], error: null }];
      if (commentResult.error) throw commentResult.error;
      if (reactionResult.error) throw reactionResult.error;

      const memberRows = (membersResult.data ?? []) as { conversation_id: string; user_id: string }[];
      const conversationIds = [...new Set(memberRows.filter((member) => member.user_id === session.user.id).map((member) => member.conversation_id))];
      let conversationRows: Conversation[] = [];
      let messageRows: DirectMessage[] = [];
      if (conversationIds.length) {
        const [conversationResult, messageResult] = await Promise.all([
          supabase.from("direct_conversations").select("id,participant_low,participant_high,updated_at").in("id", conversationIds).order("updated_at", { ascending: false }),
          supabase.from("direct_messages").select("id,conversation_id,sender_id,body,created_at,read_at,media_path,media_kind").in("conversation_id", conversationIds).order("created_at").limit(1000),
        ]);
        if (conversationResult.error) throw conversationResult.error;
        if (messageResult.error) throw messageResult.error;
        conversationRows = (conversationResult.data ?? []) as Conversation[];
        messageRows = (messageResult.data ?? []) as DirectMessage[];
      }

      const sportsByPlayer = new Map<string, string[]>();
      for (const row of playerSportsResult.data ?? []) {
        sportsByPlayer.set(row.player_id, [...(sportsByPlayer.get(row.player_id) ?? []), row.sport]);
      }
      const mediaPaths = [...new Set([
        ...postRows.map((post) => post.media_path),
        ...storyRows.map((story) => story.media_path),
        ...messageRows.map((message) => message.media_path),
      ].filter((path): path is string => Boolean(path)))];
      const signedUrls = mediaPaths.length
        ? await supabase.storage.from("community-media").createSignedUrls(mediaPaths, 3600)
        : { data: [], error: null };
      if (signedUrls.error) throw signedUrls.error;
      const urls = Object.fromEntries((signedUrls.data ?? []).map((item) => [item.path, item.signedUrl]));
      const notificationRows = (notificationsResult.data ?? []) as NotificationItem[];
      if (notificationsLoaded.current && typeof Notification !== "undefined" && Notification.permission === "granted") {
        for (const notification of notificationRows) {
          if (!seenNotifications.current.has(notification.id) && !notification.read_at) {
            new Notification("Hay Equipo", { body: notification.body, tag: notification.id });
          }
        }
      }
      notificationRows.forEach((notification) => seenNotifications.current.add(notification.id));
      notificationsLoaded.current = true;

      setPeople(((peopleResult.data ?? []) as Omit<Person, "sports">[]).map((person) => ({
        ...person,
        sports: sportsByPlayer.get(person.id) ?? [],
      })));
      setPosts(postRows.map((post) => ({ ...post, media_url: post.media_path ? urls[post.media_path] : undefined })));
      setStories(storyRows.map((story) => ({ ...story, media_url: urls[story.media_path] })));
      setComments((commentResult.data ?? []) as SocialComment[]);
      setReactions((reactionResult.data ?? []) as Reaction[]);
      setTeams((teamsResult.data ?? []) as Team[]);
      setTeamMembers((teamMembersResult.data ?? []) as TeamMember[]);
      setTournaments((tournamentsResult.data ?? []) as Tournament[]);
      setTournamentEntries((entriesResult.data ?? []) as TournamentEntry[]);
      setNotifications(notificationRows);
      setConversations(conversationRows);
      setMessages(messageRows.map((message) => ({ ...message, media_url: message.media_path ? urls[message.media_path] : undefined })));
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setLoading(false);
    }
  }, [session.user.id]);

  const refreshActivity = useCallback(async () => {
    if (!supabase || !notificationsLoaded.current) return;
    try {
      const notificationQuery = supabase.from("notifications")
        .select("id,actor_id,kind,entity_id,body,created_at,read_at")
        .order("created_at", { ascending: false }).limit(50);
      const messageQuery = selectedConversation
        ? supabase.from("direct_messages").select("id,conversation_id,sender_id,body,created_at,read_at,media_path,media_kind")
          .eq("conversation_id", selectedConversation).order("created_at").limit(200)
        : Promise.resolve({ data: [], error: null });
      const [notificationResult, messageResult] = await Promise.all([notificationQuery, messageQuery]);
      if (notificationResult.error) throw notificationResult.error;
      if (messageResult.error) throw messageResult.error;
      const notificationRows = (notificationResult.data ?? []) as NotificationItem[];
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        for (const notification of notificationRows) {
          if (!seenNotifications.current.has(notification.id) && !notification.read_at) {
            new Notification("Hay Equipo", { body: notification.body, tag: notification.id });
          }
        }
      }
      notificationRows.forEach((notification) => seenNotifications.current.add(notification.id));
      setNotifications(notificationRows);
      if (selectedConversation) {
        const freshMessages = (messageResult.data ?? []) as DirectMessage[];
        const paths = freshMessages.map((message) => message.media_path).filter((path): path is string => Boolean(path));
        const signedUrls = paths.length
          ? await supabase.storage.from("community-media").createSignedUrls(paths, 3600)
          : { data: [], error: null };
        if (signedUrls.error) throw signedUrls.error;
        const urls = Object.fromEntries((signedUrls.data ?? []).map((item) => [item.path, item.signedUrl]));
        setMessages((current) => [
          ...current.filter((message) => message.conversation_id !== selectedConversation),
          ...freshMessages.map((message) => ({ ...message, media_url: message.media_path ? urls[message.media_path] : undefined })),
        ]);
      }
    } catch (caught) {
      setError(describeError(caught));
    }
  }, [selectedConversation]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const timer = window.setInterval(() => void refreshActivity(), 15_000);
    return () => window.clearInterval(timer);
  }, [refreshActivity]);

  useEffect(() => {
    if (!selectedConversation || !supabase) return;
    const unread = messages.filter((message) => message.conversation_id === selectedConversation && message.sender_id !== session.user.id && !message.read_at);
    if (!unread.length) return;
    const readAt = new Date().toISOString();
    const unreadIds = new Set(unread.map((message) => message.id));
    void supabase.from("direct_messages").update({ read_at: readAt }).in("id", [...unreadIds]).then(({ error: updateError }) => {
      if (updateError) {
        setError(describeError(updateError));
        return;
      }
      setMessages((current) => current.map((message) => unreadIds.has(message.id) ? { ...message, read_at: readAt } : message));
    });
  }, [messages, selectedConversation, session.user.id]);

  const peopleById = useMemo(() => Object.fromEntries(people.map((person) => [person.id, person.display_name])), [people]);
  const selectedMessages = messages.filter((message) => message.conversation_id === selectedConversation);
  const unreadCount = notifications.filter((notification) => !notification.read_at).length;
  const searchTerm = query.trim().toLocaleLowerCase("es-AR");
  const discoveredPeople = useMemo(() => people.filter((person) => {
    const sportMatches = discoverSport === "all" || person.sports.includes(discoverSport);
    const textMatches = !searchTerm || [
      person.display_name,
      person.approximate_zone ?? "",
      person.bio,
      ...person.sports,
    ].join(" ").toLocaleLowerCase("es-AR").includes(searchTerm);
    return person.id !== session.user.id && sportMatches && textMatches;
  }).slice(0, 30), [discoverSport, people, searchTerm, session.user.id]);
  const discoveredPosts = useMemo(() => posts.filter((post) => {
    const author = people.find((person) => person.id === post.author_id);
    const sportMatches = discoverSport === "all" || author?.sports.includes(discoverSport);
    const textMatches = !searchTerm || `${post.caption} ${author?.display_name ?? ""}`
      .toLocaleLowerCase("es-AR").includes(searchTerm);
    return sportMatches && textMatches;
  }), [discoverSport, people, posts, searchTerm]);

  async function submitPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const form = event.currentTarget;
    const caption = postText.trim();
    if (!caption && !postMedia) {
      setError("Escribí algo o agregá una foto antes de publicar.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    let mediaPath: string | null = null;
    try {
      const upload = postMedia ? await uploadMedia(postMedia, session.user.id, "posts", "post") : null;
      mediaPath = upload?.path ?? null;
      const { error: insertError } = await supabase.from("posts").insert({
        author_id: session.user.id,
        caption: caption || (upload?.kind === "video" ? "Compartió un video de la cancha." : "Compartió una foto de la cancha."),
        media_path: mediaPath,
        media_kind: upload?.kind ?? null,
        media_duration_seconds: upload?.durationSeconds ?? null,
      });
      if (insertError) throw insertError;
      form.reset();
      setPostText("");
      setPostMedia(null);
      setNotice("Publicación compartida con la comunidad.");
      await loadData();
    } catch (caught) {
      if (mediaPath) {
        const { error: cleanupError } = await supabase.storage.from("community-media").remove([mediaPath]);
        setError(cleanupError
          ? `${describeError(caught)} No se pudo limpiar el archivo subido (${describeError(cleanupError)}).`
          : describeError(caught));
      } else {
        setError(describeError(caught));
      }
    } finally {
      setBusy(false);
    }
  }

  async function toggleReaction(postId: string) {
    if (!supabase) return;
    const existing = reactions.find((reaction) => reaction.post_id === postId && reaction.user_id === session.user.id);
    setBusy(true);
    setError("");
    try {
      const result = existing
        ? await supabase.from("post_reactions").delete().eq("post_id", postId).eq("user_id", session.user.id)
        : await supabase.from("post_reactions").insert({ post_id: postId, user_id: session.user.id });
      if (result.error) throw result.error;
      await loadData();
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  }

  function startEditingPost(post: Post) {
    setEditingPostId(post.id);
    setEditingPostText(post.caption);
    setPendingDeletePostId(null);
    setError("");
    setNotice("");
  }

  async function savePostEdit(event: FormEvent<HTMLFormElement>, postId: string) {
    event.preventDefault();
    if (!supabase) return;
    const caption = editingPostText.trim();
    if (!caption) {
      setError("La publicación necesita tener texto.");
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { data, error: updateError } = await supabase
        .from("posts")
        .update({ caption })
        .eq("id", postId)
        .eq("author_id", session.user.id)
        .select("id")
        .maybeSingle();
      if (updateError) throw updateError;
      if (!data) throw new Error("No se pudo actualizar la publicación. Puede que ya no esté disponible.");
      setPosts((current) => current.map((post) => post.id === postId ? { ...post, caption } : post));
      setEditingPostId(null);
      setEditingPostText("");
      setNotice("Cambios guardados. Tu publicación ya está actualizada.");
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function deletePost(post: Post) {
    if (!supabase) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { data, error: deleteError } = await supabase
        .from("posts")
        .delete()
        .eq("id", post.id)
        .eq("author_id", session.user.id)
        .select("id")
        .maybeSingle();
      if (deleteError) throw deleteError;
      if (!data) throw new Error("No se pudo eliminar la publicación. Puede que ya no esté disponible.");
      setPosts((current) => current.filter((item) => item.id !== post.id));
      setComments((current) => current.filter((comment) => comment.post_id !== post.id));
      setReactions((current) => current.filter((reaction) => reaction.post_id !== post.id));
      setPendingDeletePostId(null);
      setNotice("Publicación eliminada.");
      if (post.media_path) {
        const { error: storageError } = await supabase.storage.from("community-media").remove([post.media_path]);
        if (storageError) setError(`La publicación se eliminó, pero no se pudo borrar su archivo multimedia: ${describeError(storageError)}`);
      }
      if (editingPostId === post.id) {
        setEditingPostId(null);
        setEditingPostText("");
      }
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function submitComment(event: FormEvent<HTMLFormElement>, postId: string) {
    event.preventDefault();
    if (!supabase) return;
    const body = (commentDrafts[postId] ?? "").trim();
    if (!body) return;
    setBusy(true);
    setError("");
    try {
      const { error: insertError } = await supabase.from("post_comments").insert({ post_id: postId, user_id: session.user.id, body });
      if (insertError) throw insertError;
      setCommentDrafts((current) => ({ ...current, [postId]: "" }));
      await loadData();
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function submitStory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const form = event.currentTarget;
    if (!storyMedia) {
      setError("Elegí una foto o un video para tu historia.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    let mediaPath = "";
    try {
      const upload = await uploadMedia(storyMedia, session.user.id, "stories", "story");
      mediaPath = upload.path;
      const { error: insertError } = await supabase.from("stories").insert({
        user_id: session.user.id,
        caption: storyText.trim(),
        media_path: mediaPath,
        media_kind: upload.kind,
        media_duration_seconds: upload.durationSeconds,
      });
      if (insertError) throw insertError;
      form.reset();
      setStoryText("");
      setStoryMedia(null);
      setNotice("Historia publicada. Se eliminará de la vista en 24 horas.");
      await loadData();
    } catch (caught) {
      if (mediaPath) {
        const { error: cleanupError } = await supabase.storage.from("community-media").remove([mediaPath]);
        setError(cleanupError
          ? `${describeError(caught)} No se pudo limpiar el archivo subido (${describeError(cleanupError)}).`
          : describeError(caught));
      } else {
        setError(describeError(caught));
      }
    } finally {
      setBusy(false);
    }
  }

  async function createTeam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { error: insertError } = await supabase.from("teams").insert({
        owner_id: session.user.id,
        name: String(values.get("name") ?? "").trim(),
        description: String(values.get("description") ?? "").trim(),
        sport: String(values.get("sport")) as Sport,
        zone: String(values.get("zone") ?? "").trim(),
        is_recruiting: values.get("is_recruiting") === "on",
      });
      if (insertError) throw insertError;
      form.reset();
      setNotice("Equipo creado; ya aparecés como capitán.");
      await loadData();
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function joinTeam(teamId: string) {
    if (!supabase) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const previousRequest = teamMembers.find((member) => member.team_id === teamId && member.player_id === session.user.id);
      if (previousRequest?.status === "declined") {
        const { error: deleteError } = await supabase.from("team_members").delete()
          .eq("team_id", teamId).eq("player_id", session.user.id);
        if (deleteError) throw deleteError;
      }
      const { error: insertError } = await supabase.from("team_members").insert({
        team_id: teamId,
        player_id: session.user.id,
        role: "member",
        status: "requested",
      });
      if (insertError) throw insertError;
      setNotice("Solicitud enviada al capitán del equipo.");
      await loadData();
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function decideTeamRequest(member: TeamMember, accept: boolean) {
    if (!supabase) return;
    setBusy(true);
    setError("");
    try {
      const { error: updateError } = await supabase.from("team_members").update({ status: accept ? "accepted" : "declined" })
        .eq("team_id", member.team_id).eq("player_id", member.player_id);
      if (updateError) throw updateError;
      setNotice(accept ? "Jugador sumado al equipo." : "Solicitud rechazada.");
      await loadData();
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function createTournament(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true);
    setError("");
    try {
      const { error: insertError } = await supabase.from("tournaments").insert({
        organizer_id: session.user.id,
        name: String(values.get("name") ?? "").trim(),
        sport: String(values.get("sport")) as Sport,
        zone: String(values.get("zone") ?? "").trim(),
        starts_at: new Date(String(values.get("starts_at"))).toISOString(),
        team_limit: Number(values.get("team_limit")),
      });
      if (insertError) throw insertError;
      form.reset();
      setNotice("Torneo publicado. Los capitanes podrán solicitar un lugar.");
      await loadData();
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function enterTournament(tournamentId: string, teamId: string) {
    if (!supabase) return;
    setBusy(true);
    setError("");
    try {
      const previousRequest = tournamentEntries.find((entry) => entry.tournament_id === tournamentId && entry.team_id === teamId);
      if (previousRequest?.status === "declined") {
        const { error: deleteError } = await supabase.from("tournament_entries").delete()
          .eq("tournament_id", tournamentId).eq("team_id", teamId);
        if (deleteError) throw deleteError;
      }
      const { error: rpcError } = await supabase.rpc("request_tournament_entry", {
        p_tournament_id: tournamentId,
        p_team_id: teamId,
      });
      if (rpcError) throw rpcError;
      setNotice("Solicitud enviada al organizador.");
      await loadData();
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function decideTournamentEntry(entry: TournamentEntry, accept: boolean) {
    if (!supabase) return;
    setBusy(true);
    setError("");
    try {
      const { error: rpcError } = await supabase.rpc("respond_to_tournament_entry", {
        p_tournament_id: entry.tournament_id,
        p_team_id: entry.team_id,
        p_accept: accept,
      });
      if (rpcError) throw rpcError;
      setNotice(accept ? "Equipo confirmado en el torneo." : "Solicitud rechazada.");
      await loadData();
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function openConversation(otherUserId: string) {
    if (!supabase) return;
    setBusy(true);
    setError("");
    try {
      const { data, error: rpcError } = await supabase.rpc("get_or_create_direct_conversation", { p_other_user_id: otherUserId });
      if (rpcError) throw rpcError;
      setChatMedia(null);
      setDraft("");
      setSelectedConversation(String(data));
      setQuery("");
      setNotice("");
      await loadData();
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function startVoiceRecording() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Este navegador no permite grabar audio. Podés adjuntar un archivo de audio.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordingStreamRef.current = stream;
      const preferredType = ["audio/webm;codecs=opus", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, preferredType ? { mimeType: preferredType } : undefined);
      recorderRef.current = recorder;
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.onerror = () => setError("No se pudo grabar el audio. Revisá los permisos del micrófono e intentá otra vez.");
      recorder.onstop = () => {
        const type = recorder.mimeType || "audio/webm";
        const file = new File(chunks, `nota-de-voz-${Date.now()}`, { type });
        try {
          describeSocialMedia(file, "chat");
          setChatMedia(file);
          setError("");
        } catch (caught) {
          setError(describeError(caught));
        }
        stream.getTracks().forEach((track) => track.stop());
        recordingStreamRef.current = null;
        recorderRef.current = null;
        setRecording(false);
      };
      recorder.start();
      setError("");
      setRecording(true);
    } catch (caught) {
      recordingStreamRef.current?.getTracks().forEach((track) => track.stop());
      recordingStreamRef.current = null;
      setError(describeError(caught));
    }
  }

  function stopVoiceRecording() {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !selectedConversation) return;
    const body = draft.trim();
    if (!body && !chatMedia) return;
    setBusy(true);
    setError("");
    let mediaPath: string | null = null;
    try {
      const upload = chatMedia
        ? await uploadMedia(chatMedia, session.user.id, "chats", "chat", selectedConversation)
        : null;
      mediaPath = upload?.path ?? null;
      const { error: insertError } = await supabase.from("direct_messages").insert({
        conversation_id: selectedConversation,
        sender_id: session.user.id,
        body: body || null,
        media_path: mediaPath,
        media_kind: upload?.kind ?? null,
        media_duration_seconds: upload?.durationSeconds ?? null,
      });
      if (insertError) throw insertError;
      setDraft("");
      setChatMedia(null);
      await loadData();
    } catch (caught) {
      if (mediaPath) {
        const { error: cleanupError } = await supabase.storage.from("community-media").remove([mediaPath]);
        setError(cleanupError
          ? `${describeError(caught)} No se pudo limpiar el archivo subido (${describeError(cleanupError)}).`
          : describeError(caught));
      } else {
        setError(describeError(caught));
      }
    } finally {
      setBusy(false);
    }
  }

  async function markNotificationsRead() {
    if (!supabase) return;
    const unread = notifications.filter((notification) => !notification.read_at);
    if (!unread.length) return;
    const { error: updateError } = await supabase.from("notifications").update({ read_at: new Date().toISOString() })
      .in("id", unread.map((notification) => notification.id));
    if (updateError) {
      setError(describeError(updateError));
      return;
    }
    await loadData();
  }

  async function enableBrowserNotifications() {
    if (!("Notification" in window)) {
      setError("Este navegador no admite notificaciones del sistema.");
      return;
    }
    try {
      const permission = await window.Notification.requestPermission();
      setNotice(permission === "granted" ? "Notificaciones del navegador habilitadas; la actividad nueva se revisa cada 30 segundos." : "El navegador no concedió permiso para mostrar notificaciones.");
    } catch (caught) {
      setError(describeError(caught));
    }
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>, setter: (file: File | null) => void, context: SocialMediaContext) {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    try {
      const descriptor = describeSocialMedia(file, context);
      if (descriptor.kind === "video") await getVideoDurationSeconds(file);
      setError("");
      setter(file);
    } catch (caught) {
      setError(describeError(caught));
      event.target.value = "";
    }
  }

  return (
    <section className="social-hub">
      <header className="social-heading">
        <div><p className="he-kicker"><UsersRound size={15} /> COMUNIDAD HAY EQUIPO</p><h2>{sectionTitles[section]}</h2><p>Conectá con jugadores de pádel y tenis, organizá y compartí.</p></div>
        <span className="social-live"><i /> Datos compartidos</span>
      </header>
      <nav className="social-tabs" aria-label="Funciones de comunidad">
        {sections.map((item) => (
          <button key={item.id} className={section === item.id ? "selected" : ""} onClick={() => setSection(item.id)}>
            {item.label}{item.id === "activity" && unreadCount > 0 && <span className="social-badge">{unreadCount}</span>}
          </button>
        ))}
      </nav>
      {error && <div className="social-alert error" role="alert"><span>{error}</span><button className="social-retry" onClick={() => void loadData()}>Reintentar</button><button aria-label="Cerrar aviso" onClick={() => setError("")}><X size={16} /></button></div>}
      {notice && <div className="social-alert success" role="status">{notice}<button aria-label="Cerrar aviso" onClick={() => setNotice("")}><X size={16} /></button></div>}
      {loading ? <div className="social-loading">Cargando datos compartidos...</div> : (
        <>
          {section === "wall" && (
            <div className="social-layout">
              <main>
                <form className="social-compose" onSubmit={submitPost}>
                  <label htmlFor="social-post">Compartí algo con la comunidad</label>
                  <textarea id="social-post" value={postText} onChange={(event) => setPostText(event.target.value)} maxLength={1000} rows={3} placeholder="¿Cómo estuvo la cancha hoy?" />
                  <div className="social-compose-footer"><label className="social-file"><ImagePlus size={16} />{postMedia?.name ?? "Agregar foto o video"}<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" onChange={(event) => void chooseFile(event, setPostMedia, "post")} /></label><button className="he-primary" disabled={busy || (!postText.trim() && !postMedia)}><Send size={15} /> Publicar</button></div>
                  <small className="social-media-hint"><Sparkles size={13} /> Tu próximo momento de cancha merece ser compartido · Imágenes hasta 8 MB · videos de hasta 60 s y 25 MB</small>
                </form>
                <div className="social-post-list">
                  {posts.map((post) => {
                    const postComments = comments.filter((comment) => comment.post_id === post.id);
                    const postReactions = reactions.filter((reaction) => reaction.post_id === post.id);
                    const liked = postReactions.some((reaction) => reaction.user_id === session.user.id);
                    return <article className="social-post" key={post.id}>
                      <div className="social-post-author"><span className="social-avatar">{(peopleById[post.author_id] ?? "J").slice(0, 1)}</span><div><b>{peopleById[post.author_id] ?? "Jugador"}</b><time>{new Date(post.created_at).toLocaleString("es-AR", { dateStyle: "medium", timeStyle: "short" })}</time></div>
                        {post.author_id === session.user.id && <div className="social-post-manage" aria-label="Administrar mi publicación">
                          <button type="button" onClick={() => startEditingPost(post)} disabled={busy} aria-label="Editar publicación" title="Editar publicación"><Pencil size={15} /></button>
                          <button type="button" className="delete" onClick={() => { setPendingDeletePostId(post.id); setEditingPostId(null); setEditingPostText(""); setError(""); setNotice(""); }} disabled={busy} aria-label="Eliminar publicación" title="Eliminar publicación"><Trash2 size={15} /></button>
                        </div>}
                      </div>
                      {pendingDeletePostId === post.id && <div className="social-post-delete-confirm" role="alert">
                        <div><CircleAlert size={18} /><span><b>¿Eliminar esta publicación?</b><small>También se borrarán sus comentarios y reacciones. No se puede deshacer.</small></span></div>
                        <div><button type="button" className="social-edit-cancel" onClick={() => setPendingDeletePostId(null)} disabled={busy}>Conservar</button><button type="button" className="social-delete-confirm-button" onClick={() => void deletePost(post)} disabled={busy}>{busy ? "Eliminando..." : "Sí, eliminar"}</button></div>
                      </div>}
                      {editingPostId === post.id
                        ? <form className="social-post-edit" onSubmit={(event) => void savePostEdit(event, post.id)}>
                            <label htmlFor={`edit-post-${post.id}`}>Editar texto</label>
                            <textarea id={`edit-post-${post.id}`} value={editingPostText} onChange={(event) => setEditingPostText(event.target.value)} maxLength={1000} rows={4} required autoFocus />
                            <div><button type="button" className="social-edit-cancel" onClick={() => { setEditingPostId(null); setEditingPostText(""); }} disabled={busy}>Cancelar</button><button type="submit" className="he-primary" disabled={busy || !editingPostText.trim()}><Check size={15} /> Guardar cambios</button></div>
                            <small>La foto o el video de esta publicación se conservará.</small>
                          </form>
                        : <p className="social-post-text">{post.caption}</p>}
                      {post.media_url && <MediaPreview kind={post.media_kind ?? "image"} src={post.media_url} className="social-post-image" label="Publicación" />}
                      <div className="social-post-actions"><button className={liked ? "liked" : ""} onClick={() => void toggleReaction(post.id)} disabled={busy}><Heart size={16} fill={liked ? "currentColor" : "none"} /> {postReactions.length} Me gusta</button><span><MessageCircle size={16} /> {postComments.length} comentarios</span></div>
                      {postComments.map((comment) => <div className="social-comment" key={comment.id}><b>{peopleById[comment.user_id] ?? "Jugador"}</b><span>{comment.body}</span></div>)}
                      <form className="social-comment-form" onSubmit={(event) => void submitComment(event, post.id)}><input aria-label="Escribir comentario" value={commentDrafts[post.id] ?? ""} onChange={(event) => setCommentDrafts((current) => ({ ...current, [post.id]: event.target.value }))} maxLength={500} placeholder="Sumate a la charla..." /><button aria-label="Enviar comentario" disabled={busy || !(commentDrafts[post.id] ?? "").trim()}><Send size={16} /></button></form>
                    </article>;
                  })}
                  {!posts.length && <Empty icon={<MessageSquareText />} title="Todavía no hay publicaciones" text="Compartí la primera novedad de pádel o tenis." />}
                </div>
              </main>
              <aside className="social-side-note"><ShieldCheck size={18} /><b>Una comunidad cuidada</b><p>Las publicaciones, reacciones y comentarios se guardan en Supabase y solo usuarios autenticados pueden acceder.</p></aside>
            </div>
          )}
          {section === "discover" && <div className="social-content">
            <section className="social-discover-tools">
              <label className="social-discover-search"><Compass size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar jugadores, zonas, niveles y publicaciones" aria-label="Buscar en la comunidad" /></label>
              <div className="social-discover-filters" aria-label="Filtrar por deporte">
                {(["all", "padel", "tennis"] as const).map((sport) => <button key={sport} className={discoverSport === sport ? "selected" : ""} onClick={() => setDiscoverSport(sport)}>{sport === "all" ? "Todos" : sport === "padel" ? "Pádel" : "Tenis"}</button>)}
              </div>
            </section>
            <section className="social-discover-section">
              <h3><UsersRound size={17} /> Jugadores <span>{discoveredPeople.length}</span></h3>
              <div className="social-discover-people">{discoveredPeople.map((person) => <article className="social-discover-person" key={person.id}>
                <span className="social-avatar">{person.display_name.slice(0, 1)}</span><div><b>{person.display_name}</b><small>{person.approximate_zone || "Zona sin indicar"}{person.sports.length ? ` · ${person.sports.map((sport) => sport === "padel" ? "Pádel" : "Tenis").join(" · ")}` : ""}</small>{person.bio && <p>{person.bio}</p>}</div>
                <button className="he-secondary" onClick={() => void openConversation(person.id)} disabled={busy}>Mensaje</button>
              </article>)}
              {!discoveredPeople.length && <Empty icon={<UsersRound />} title="No encontramos jugadores" text="Probá con otro nombre, zona o deporte." />}
              </div>
            </section>
            <section className="social-discover-section">
              <h3><MessageSquareText size={17} /> Publicaciones <span>{discoveredPosts.length}</span></h3>
              <div className="social-discover-posts">{discoveredPosts.slice(0, 12).map((post) => <article className="social-discover-post" key={post.id}>
                {post.media_url && <MediaPreview kind={post.media_kind ?? "image"} src={post.media_url} className="social-discover-media" label="Publicación" />}
                <b>{peopleById[post.author_id] ?? "Jugador"}</b><p>{post.caption}</p>
              </article>)}
              {!discoveredPosts.length && <Empty icon={<MessageSquareText />} title="No hay publicaciones para mostrar" text="Cuando la comunidad comparta algo, aparecerá acá." />}
              </div>
            </section>
          </div>}
          {section === "stories" && <div className="social-content">
            <form className="social-form-card" onSubmit={submitStory}><h3><ImagePlus size={18} /> Compartí una historia</h3><label>Foto o video<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" onChange={(event) => void chooseFile(event, setStoryMedia, "story")} required /></label><small className="social-media-hint">Imágenes hasta 8 MB · videos de hasta 60 s y 25 MB</small><label>Texto (opcional)<input value={storyText} onChange={(event) => setStoryText(event.target.value)} maxLength={280} placeholder="Un momento de cancha..." /></label><button className="he-primary" disabled={busy || !storyMedia}><Plus size={16} /> Publicar por 24 h</button></form>
            <div className="social-story-strip" aria-label="Historias activas">
              {stories.map((story) => <button type="button" className={`social-story-ring ${story.user_id === session.user.id ? "mine" : ""}`} key={story.id} onClick={() => setActiveStoryId(story.id)}>
                {story.media_url ? <MediaPreview kind={story.media_kind} src={story.media_url} className="social-story-avatar" label="" /> : <span className="social-avatar">{(peopleById[story.user_id] ?? "J").slice(0, 1)}</span>}
                <span>{peopleById[story.user_id] ?? "Jugador"}</span>
              </button>)}
              {!stories.length && <Empty icon={<ImagePlus />} title="No hay historias activas" text="Compartí una foto o video de cancha y aparecerá acá durante 24 horas." />}
            </div>
            {activeStoryId && (() => {
              const activeIndex = stories.findIndex((story) => story.id === activeStoryId);
              const story = activeIndex >= 0 ? stories[activeIndex] : null;
              if (!story) return null;
              const moveStory = (direction: -1 | 1) => {
                const nextIndex = activeIndex + direction;
                if (nextIndex >= 0 && nextIndex < stories.length) setActiveStoryId(stories[nextIndex].id);
              };
              return <div className="social-story-viewer" role="dialog" aria-modal="true" aria-label={`Historia de ${peopleById[story.user_id] ?? "un jugador"}`}>
                <button type="button" className="social-story-backdrop" aria-label="Cerrar historia" onClick={() => setActiveStoryId(null)} />
                <article>
                  <div className="social-story-progress"><span /></div>
                  <header><div><span className="social-avatar">{(peopleById[story.user_id] ?? "J").slice(0, 1)}</span><b>{peopleById[story.user_id] ?? "Jugador"}</b></div><button type="button" onClick={() => setActiveStoryId(null)} aria-label="Cerrar historia"><X size={18} /></button></header>
                  {story.media_url && <MediaPreview kind={story.media_kind} src={story.media_url} className="social-story-full" label={`Historia de ${peopleById[story.user_id] ?? "un jugador"}`} />}
                  {story.caption && <p>{story.caption}</p>}
                  {activeIndex > 0 && <button type="button" className="social-story-prev" onClick={() => moveStory(-1)} aria-label="Historia anterior"><ChevronLeft size={22} /></button>}
                  {activeIndex < stories.length - 1 && <button type="button" className="social-story-next" onClick={() => moveStory(1)} aria-label="Historia siguiente"><ChevronRight size={22} /></button>}
                </article>
              </div>;
            })()}
          </div>}
          {section === "teams" && <div className="social-content">
            <form className="social-form-card social-form-grid" onSubmit={createTeam}><h3><UsersRound size={18} /> Crear equipo</h3><label>Nombre<input name="name" required minLength={3} maxLength={80} placeholder="Ej. Pádel del Parque" /></label><label>Deporte<select name="sport"><option value="padel">Pádel</option><option value="tennis">Tenis</option></select></label><label>Zona aproximada<input name="zone" required maxLength={100} placeholder="Ej. Palermo, CABA" /></label><label>Descripción<input name="description" maxLength={500} placeholder="Contá qué tipo de equipo son" /></label><label className="social-checkbox"><input type="checkbox" name="is_recruiting" /> Buscamos integrantes</label><button className="he-primary" disabled={busy}><Plus size={16} /> Crear equipo</button></form>
            <div className="social-card-grid">{teams.map((team) => {
              const membership = teamMembers.find((member) => member.team_id === team.id && member.player_id === session.user.id);
              const members = teamMembers.filter((member) => member.team_id === team.id && member.status === "accepted");
              const pending = teamMembers.filter((member) => member.team_id === team.id && member.status === "requested");
              return <article className="social-card" key={team.id}><span className={`social-sport-pill ${team.sport}`}>{team.sport === "padel" ? "Pádel" : "Tenis"}</span><h3>{team.name}</h3><p>{team.description || (team.is_recruiting ? "Buscamos jugadores para sumarse." : "Equipo de la comunidad.")}</p><small>{team.zone} · {members.length} integrantes{team.is_recruiting ? " · Busca jugadores" : ""}</small>
                {team.owner_id !== session.user.id && <button className="he-secondary" onClick={() => void joinTeam(team.id)} disabled={busy || Boolean(membership && membership.status !== "declined")}>{membership?.status === "accepted" ? "Ya sos integrante" : membership?.status === "requested" ? "Solicitud enviada" : membership?.status === "declined" ? "Volver a solicitar" : "Pedir sumarme"}</button>}
                {team.owner_id === session.user.id && <div className="social-pending"><b>Solicitudes pendientes ({pending.length})</b>{pending.map((member) => <div key={member.player_id}><span>{peopleById[member.player_id] ?? "Jugador"}</span><button onClick={() => void decideTeamRequest(member, true)} disabled={busy} aria-label="Aceptar solicitud"><Check size={15} /></button><button onClick={() => void decideTeamRequest(member, false)} disabled={busy} aria-label="Rechazar solicitud"><X size={15} /></button></div>)}</div>}
              </article>;
            })}{!teams.length && <Empty icon={<UsersRound />} title="No hay equipos todavía" text="Creá uno y empezá a convocar jugadores." />}</div>
          </div>}
          {section === "tournaments" && <div className="social-content">
            <form className="social-form-card social-form-grid" onSubmit={createTournament}><h3><Trophy size={18} /> Publicar torneo gratuito</h3><label>Nombre<input name="name" required minLength={4} maxLength={100} /></label><label>Deporte<select name="sport"><option value="padel">Pádel</option><option value="tennis">Tenis</option></select></label><label>Zona aproximada<input name="zone" required maxLength={100} /></label><label>Fecha de inicio<input type="datetime-local" name="starts_at" required min={dateTimeMinimum()} /></label><label>Cupo de equipos<input type="number" name="team_limit" min={2} max={64} defaultValue={8} required /></label><button className="he-primary" disabled={busy}><Plus size={16} /> Publicar torneo</button><small>No se cobran inscripciones ni se procesan pagos.</small></form>
            <div className="social-card-grid">{tournaments.map((tournament) => {
              const entries = tournamentEntries.filter((entry) => entry.tournament_id === tournament.id);
              const ownTeam = teams.find((team) => team.owner_id === session.user.id && team.sport === tournament.sport);
              const ownEntry = ownTeam && entries.find((entry) => entry.team_id === ownTeam.id);
              const pending = entries.filter((entry) => entry.status === "requested");
              const accepted = entries.filter((entry) => entry.status === "accepted");
              return <article className="social-card" key={tournament.id}><span className={`social-sport-pill ${tournament.sport}`}>{tournament.sport === "padel" ? "Pádel" : "Tenis"}</span><h3>{tournament.name}</h3><p><CalendarDays size={15} /> {new Date(tournament.starts_at).toLocaleString("es-AR", { dateStyle: "medium", timeStyle: "short" })}</p><small>{tournament.zone} · {accepted.length}/{tournament.team_limit} equipos confirmados</small>
                {tournament.organizer_id === session.user.id ? <div className="social-pending"><b>Solicitudes pendientes ({pending.length})</b>{pending.map((entry) => <div key={entry.team_id}><span>{teams.find((team) => team.id === entry.team_id)?.name ?? "Equipo"}</span><button onClick={() => void decideTournamentEntry(entry, true)} disabled={busy}><Check size={15} /></button><button onClick={() => void decideTournamentEntry(entry, false)} disabled={busy}><X size={15} /></button></div>)}</div> : ownTeam && <button className="he-secondary" onClick={() => void enterTournament(tournament.id, ownTeam.id)} disabled={busy || Boolean(ownEntry && ownEntry.status !== "declined") || tournament.status !== "open"}>{ownEntry?.status === "accepted" ? "Equipo confirmado" : ownEntry?.status === "requested" ? "Solicitud enviada" : ownEntry?.status === "declined" ? "Volver a solicitar" : tournament.status !== "open" ? "Inscripción cerrada" : "Inscribir mi equipo"}</button>}
                {!ownTeam && tournament.organizer_id !== session.user.id && <small>Creá un equipo de {tournament.sport === "padel" ? "pádel" : "tenis"} para solicitar inscripción.</small>}
              </article>;
            })}{!tournaments.length && <Empty icon={<Trophy />} title="No hay torneos publicados" text="Organizá una competencia gratuita en tu zona." />}</div>
          </div>}
          {section === "chats" && <div className="social-chat">
            <aside className="social-chat-list"><label>Buscar jugador<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nombre..." /></label>{query.trim() && people.filter((person) => person.id !== session.user.id && person.display_name.toLocaleLowerCase("es-AR").includes(query.toLocaleLowerCase("es-AR"))).slice(0, 8).map((person) => <button key={person.id} onClick={() => void openConversation(person.id)} disabled={busy || recording}><span className="social-avatar">{person.display_name.slice(0, 1)}</span>{person.display_name}<Plus size={15} /></button>)}<b>Conversaciones</b>{conversations.map((conversation) => {const otherId = conversation.participant_low === session.user.id ? conversation.participant_high : conversation.participant_low;return <button key={conversation.id} className={selectedConversation === conversation.id ? "active" : ""} onClick={() => {setChatMedia(null);setDraft("");setSelectedConversation(conversation.id);}} disabled={recording}><span className="social-avatar">{(peopleById[otherId] ?? "J").slice(0, 1)}</span>{peopleById[otherId] ?? "Jugador"}</button>;})}{!conversations.length && <small>Todavía no hay conversaciones.</small>}</aside>
            <div className="social-chat-thread">{selectedConversation ? <><div className="social-chat-messages">{selectedMessages.map((message) => <div className={message.sender_id === session.user.id ? "mine" : ""} key={message.id}>{message.body && <p>{message.body}</p>}{message.media_url && <MediaPreview kind={message.media_kind ?? "image"} src={message.media_url} className="social-chat-media" label="Archivo compartido" />}<time>{new Date(message.created_at).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}</time></div>)}</div>{chatMedia && <div className="social-selected-file"><span>{chatMedia.name}</span><button type="button" onClick={() => setChatMedia(null)} aria-label="Quitar archivo"><X size={15} /></button></div>}<form onSubmit={sendMessage}><input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={4000} placeholder="Escribí un mensaje..." /><label className="social-chat-attach" title="Adjuntar imagen, video o audio"><ImagePlus size={17} /><input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime,audio/webm,audio/mp4,audio/mpeg,audio/ogg,audio/wav" onChange={(event) => void chooseFile(event, setChatMedia, "chat")} /></label><button type="button" className={`social-record-button ${recording ? "recording" : ""}`} onClick={() => recording ? stopVoiceRecording() : void startVoiceRecording()} title={recording ? "Finalizar nota de voz" : "Grabar nota de voz"}>{recording ? <span className="social-recording-dot" /> : <Mic size={17} />}</button><button aria-label="Enviar mensaje" disabled={busy || (!draft.trim() && !chatMedia)}><Send size={17} /></button></form>{recording && <small className="social-recording-label">Grabando... tocá el botón rojo para finalizar</small>}</> : <Empty icon={<MessageCircle />} title="Tus conversaciones" text="Buscá un jugador y abrí un chat privado. Solo los participantes pueden leer sus mensajes." />}</div>
          </div>}
          {section === "activity" && <div className="social-content"><div className="social-activity-header"><div><h3>Actividad reciente</h3><p>Las reacciones, comentarios, solicitudes y mensajes generan avisos en tu cuenta.</p></div><div><button className="he-secondary" onClick={() => void enableBrowserNotifications()}><Bell size={16} /> Notificaciones del navegador</button><button className="he-ghost" onClick={() => void markNotificationsRead()} disabled={!unreadCount}>Marcar leídas</button></div></div><div className="social-notifications">{notifications.map((notification) => <article className={!notification.read_at ? "unread" : ""} key={notification.id}><span className="social-avatar">{(notification.actor_id ? peopleById[notification.actor_id] : "H")?.slice(0, 1) ?? "H"}</span><div><b>{notification.actor_id ? peopleById[notification.actor_id] ?? "Jugador" : "Hay Equipo"}</b><p>{notification.body}</p><time>{new Date(notification.created_at).toLocaleString("es-AR", { dateStyle: "medium", timeStyle: "short" })}</time></div><i /></article>)}{!notifications.length && <Empty icon={<Bell />} title="Todo al día" text="Cuando alguien interactúe con vos, el aviso va a aparecer acá." />}</div></div>}
        </>
      )}
    </section>
  );
}

function Empty({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return <div className="social-empty"><span>{icon}</span><b>{title}</b><p>{text}</p></div>;
}

function MediaPreview({ kind, src, className, label }: {
  kind: SocialMediaKind | "image";
  src: string;
  className: string;
  label: string;
}) {
  if (kind === "video") {
    return <video className={className} src={src} controls playsInline preload="metadata" aria-label={`${label}, video`} />;
  }
  if (kind === "audio") {
    return <audio className={className} src={src} controls preload="metadata" aria-label={`${label}, audio`} />;
  }
  return <img className={className} src={src} alt={label} loading="lazy" />;
}
