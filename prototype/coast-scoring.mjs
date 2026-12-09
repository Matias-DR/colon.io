export function longestRoadLength(board, roads, buildings, player) {
  const incidentEdges = Array.from({ length: board.vertices.length }, () => []);
  for (const edge of board.edges) {
    if (roads[edge.id] !== player) continue;
    incidentEdges[edge.a].push(edge.id);
    incidentEdges[edge.b].push(edge.id);
  }

  let longest = 0;
  function search(vertex, usedEdges) {
    longest = Math.max(longest, usedEdges.size);
    for (const edgeId of incidentEdges[vertex]) {
      if (usedEdges.has(edgeId)) continue;
      const edge = board.edges[edgeId];
      const nextVertex = edge.a === vertex ? edge.b : edge.a;
      usedEdges.add(edgeId);
      longest = Math.max(longest, usedEdges.size);
      const nextBuilding = buildings[nextVertex];
      if (!nextBuilding || nextBuilding.owner === player) search(nextVertex, usedEdges);
      usedEdges.delete(edgeId);
    }
  }

  for (const vertex of board.vertices) search(vertex.id, new Set());
  return longest;
}

export function updateAwards(board, state, roads = state.roads, buildings = state.buildings) {
  const lengths = state.players.map(player =>
    longestRoadLength(board, roads, buildings, player.id));
  const longestLength = Math.max(...lengths);
  const roadLeaders = lengths
    .map((length, playerId) => length === longestLength ? playerId : -1)
    .filter(playerId => playerId >= 0);

  if (longestLength < 5) {
    state.longestRoad = null;
  } else if (roadLeaders.length === 1) {
    state.longestRoad = roadLeaders[0];
  } else if (state.longestRoad === null || !roadLeaders.includes(state.longestRoad)) {
    state.longestRoad = null;
  }

  const armySizes = state.players.map(player => player.knights ?? 0);
  const largestArmySize = Math.max(...armySizes);
  const armyLeaders = armySizes
    .map((size, playerId) => size === largestArmySize ? playerId : -1)
    .filter(playerId => playerId >= 0);

  if (largestArmySize < 3) {
    state.largestArmy = null;
  } else if (armyLeaders.length === 1) {
    state.largestArmy = armyLeaders[0];
  } else if (state.largestArmy === null || !armyLeaders.includes(state.largestArmy)) {
    state.largestArmy = null;
  }

  for (const player of state.players) {
    const buildingPoints = buildings
      .filter(building => building?.owner === player.id)
      .reduce((points, building) => points + (building.kind === 'city' ? 2 : 1), 0);
    const awardPoints = (state.longestRoad === player.id ? 2 : 0)
      + (state.largestArmy === player.id ? 2 : 0);
    const hiddenVictoryPoints = player.development?.vp ?? 0;
    player.points = buildingPoints + awardPoints + hiddenVictoryPoints;
    player.publicPoints = player.points - hiddenVictoryPoints;
  }
}
