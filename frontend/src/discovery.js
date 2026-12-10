function normalize(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("es-AR");
}

/**
 * @param {Array<{sport: string, modality: string, level: string | null, zone: string, scheduled_at: string}>} matches
 * @param {{sport?: string, modality?: string, level?: string, zone?: string, date?: string}} filters
 * @param {Date} [now]
 */
export function filterMatches(matches, filters, now = new Date()) {
  const weekLimit = now.getTime() + 7 * 24 * 60 * 60 * 1000;
  return matches.filter((match) => {
    const startsAt = new Date(match.scheduled_at);
    if (filters.sport && filters.sport !== "all" && match.sport !== filters.sport) return false;
    if (filters.modality && filters.modality !== "all" && match.modality !== filters.modality) return false;
    if (filters.level && filters.level !== "all" && match.level !== filters.level) return false;
    if (filters.zone && !normalize(match.zone).includes(normalize(filters.zone))) return false;
    if (filters.date === "today" && startsAt.toDateString() !== now.toDateString()) return false;
    if (filters.date === "week" && (startsAt < now || startsAt.getTime() > weekLimit)) return false;
    return true;
  });
}

/**
 * @param {Array<{display_name: string, bio: string, approximate_zone: string | null, sports: Array<{sport: string, level: string | null, modality: string | null}>}>} players
 * @param {{sport?: string, modality?: string, level?: string, query?: string}} filters
 */
export function filterPlayers(players, filters) {
  const query = normalize(filters.query);
  return players.filter((player) => {
    const sports = filters.sport && filters.sport !== "all"
      ? player.sports.filter((item) => item.sport === filters.sport)
      : player.sports;
    if (filters.sport && filters.sport !== "all" && !sports.length) return false;
    if (filters.modality && filters.modality !== "all" && !sports.some((item) => item.modality === filters.modality)) return false;
    if (filters.level && filters.level !== "all" && !sports.some((item) => item.level === filters.level)) return false;
    if (!query) return true;
    return normalize([
      player.display_name,
      player.bio,
      player.approximate_zone,
      ...sports.map((item) => `${item.sport === "padel" ? "pádel " : item.sport === "tennis" ? "tenis " : ""}${item.sport} ${item.level ?? ""} ${item.modality ?? ""}`),
    ].join(" ")).includes(query);
  });
}
