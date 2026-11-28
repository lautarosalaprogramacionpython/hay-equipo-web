export type Page = "home" | "matches" | "community" | "chats" | "profile";
export type CommunityTab = "teams" | "players";
export type MatchStatus = "proposed" | "confirmed" | "closed";

export interface Post {
  id: string;
  author: string;
  handle: string;
  caption: string;
  createdAt: string;
  likes: number;
  liked: boolean;
  saved: boolean;
  comments: string[];
  artwork?: "match" | "recruitment" | "night";
}

export interface Team {
  id: string;
  name: string;
  description: string;
  format: 5 | 7;
  zone: string;
  captain: string;
  members: number;
  mine: boolean;
  requested: boolean;
  recruiting: boolean;
  positionNeeded: string;
}

export interface Player {
  id: string;
  name: string;
  position: string;
  zone: string;
  team: string;
  available: boolean;
}

export interface Match {
  id: string;
  homeTeam: string;
  awayTeam: string;
  format: 5 | 7;
  zone: string;
  scheduledAt: string;
  status: MatchStatus;
  vacancies: number;
  requested: boolean;
}

export interface Tournament {
  id: string;
  name: string;
  zone: string;
  format: 5 | 7;
  startDate: string;
  teamsRegistered: number;
  teamLimit: number;
}

export interface Message {
  author: string;
  text: string;
  createdAt: string;
  mine: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  subtitle: string;
  updatedAt: string;
  messages: Message[];
  unread: number;
}

export interface Profile {
  name: string;
  bio: string;
  zone: string;
  position: string;
  team: string;
}

export interface DashboardData {
  profile: Profile;
  posts: Post[];
  teams: Team[];
  players: Player[];
  matches: Match[];
  tournaments: Tournament[];
  conversations: Conversation[];
}
