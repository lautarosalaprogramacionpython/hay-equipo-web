/**
 * @param {string} input
 */
export function parseMatchScore(input) {
  const score = input.trim().replace(/\s*,\s*/g, ", ");
  const sets = score.split(", ");
  if (sets.length < 1 || sets.length > 3) {
    throw new Error("Ingresá entre uno y tres sets, por ejemplo 6-4, 6-3.");
  }

  let teamAWins = 0;
  let teamBWins = 0;
  for (const set of sets) {
    if (teamAWins === 2 || teamBWins === 2) {
      throw new Error("Un partido al mejor de tres no puede continuar después de dos sets ganados.");
    }
    const match = /^([0-7])-([0-7])$/.exec(set);
    if (!match) throw new Error("Usá un marcador por set como 6-4, 6-3.");
    const teamA = Number(match[1]);
    const teamB = Number(match[2]);
    if (teamA === teamB) throw new Error("Un set no puede terminar empatado.");
    const winner = Math.max(teamA, teamB);
    const loser = Math.min(teamA, teamB);
    if (!((winner === 6 && loser <= 4) || (winner === 7 && (loser === 5 || loser === 6)))) {
      throw new Error("Revisá el marcador: un set debe terminar 6-x, 7-5 o 7-6.");
    }
    if (teamA > teamB) teamAWins += 1;
    else teamBWins += 1;
  }

  if (teamAWins === teamBWins) {
    throw new Error("El resultado debe definir un equipo ganador.");
  }

  return { score, winnerSide: teamAWins > teamBWins ? 1 : 2 };
}
