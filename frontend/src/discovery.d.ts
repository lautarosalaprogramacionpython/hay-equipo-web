export interface MatchSearchItem {
  sport: string;
  modality: string;
  level: string | null;
  zone: string;
  scheduled_at: string;
}

export interface MatchSearchFilters {
  sport?: string;
  modality?: string;
  level?: string;
  zone?: string;
  date?: string;
}

export interface PlayerSportSearchItem {
  sport: string;
  level: string | null;
  modality: string | null;
}

export interface PlayerSearchItem {
  display_name: string;
  bio: string;
  approximate_zone: string | null;
  sports: PlayerSportSearchItem[];
}

export interface PlayerSearchFilters {
  sport?: string;
  modality?: string;
  level?: string;
  query?: string;
}

export function filterMatches<T extends MatchSearchItem>(
  matches: T[],
  filters: MatchSearchFilters,
  now?: Date,
): T[];

export function filterPlayers<T extends PlayerSearchItem>(
  players: T[],
  filters: PlayerSearchFilters,
): T[];
