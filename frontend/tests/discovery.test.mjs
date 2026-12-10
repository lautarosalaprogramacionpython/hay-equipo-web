import assert from "node:assert/strict";
import { test } from "node:test";
import { filterMatches, filterPlayers } from "../src/discovery.js";

const now = new Date("2026-12-10T12:00:00");
const matches = [
  { id: "today-padel", sport: "padel", modality: "doubles", level: "Intermedio", zone: "Palermo", scheduled_at: "2026-12-10T19:00:00" },
  { id: "week-tennis", sport: "tennis", modality: "singles", level: "Principiante", zone: "Belgrano", scheduled_at: "2026-12-14T19:00:00" },
  { id: "later-padel", sport: "padel", modality: "singles", level: "Avanzado", zone: "Palermo", scheduled_at: "2026-12-20T19:00:00" },
];

test("match discovery combines sport, mode, level, zone, and date filters", () => {
  assert.deepEqual(filterMatches(matches, {
    sport: "padel",
    modality: "doubles",
    level: "Intermedio",
    zone: "palerm",
    date: "today",
  }, now).map((match) => match.id), ["today-padel"]);
  assert.deepEqual(filterMatches(matches, { date: "week" }, now).map((match) => match.id), ["today-padel", "week-tennis"]);
});

test("player discovery filters the selected discipline and searches public profile details", () => {
  const players = [
    { display_name: "Ana", bio: "Juego los fines de semana", approximate_zone: "Palermo", sports: [{ sport: "padel", level: "Intermedio", modality: "doubles" }] },
    { display_name: "Tomás", bio: "Tenis competitivo", approximate_zone: "Belgrano", sports: [{ sport: "tennis", level: "Avanzado", modality: "singles" }] },
    { display_name: "Luz", bio: "", approximate_zone: null, sports: [{ sport: "padel", level: "Intermedio", modality: "singles" }] },
  ];

  assert.deepEqual(filterPlayers(players, {
    sport: "padel",
    modality: "doubles",
    level: "Intermedio",
    query: "palermo",
  }).map((player) => player.display_name), ["Ana"]);
  assert.deepEqual(filterPlayers(players, { sport: "tennis", query: "competitivo" }).map((player) => player.display_name), ["Tomás"]);
  assert.deepEqual(filterPlayers(players, { query: "pádel" }).map((player) => player.display_name), ["Ana", "Luz"]);
});
