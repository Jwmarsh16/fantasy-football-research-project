export function getPlayerHeadshot(playerName) {
  const formattedName = playerName.toLowerCase().replace(/ /g, '_');
  return `/images/players/${formattedName}.png`;
}
