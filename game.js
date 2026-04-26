/**
 * game.js
 * ─────────────────────────────────────────────
 * Lógica principal del juego Yahtzee.
 * Maneja el estado, los turnos, la puntuación
 * y el flujo completo de la partida.
 * ─────────────────────────────────────────────
 */

// ── Definición de categorías ──────────────────
const CATEGORIES = [
  { id: 'ones',    name: 'Unos',           section: 'upper' },
  { id: 'twos',    name: 'Doses',          section: 'upper' },
  { id: 'threes',  name: 'Treses',         section: 'upper' },
  { id: 'fours',   name: 'Cuatros',        section: 'upper' },
  { id: 'fives',   name: 'Cincos',         section: 'upper' },
  { id: 'sixes',   name: 'Seises',         section: 'upper' },
  { id: '3kind',   name: 'Tres iguales',   section: 'lower' },
  { id: '4kind',   name: 'Cuatro iguales', section: 'lower' },
  { id: 'full',    name: 'Full House',     section: 'lower' },
  { id: 'sm_str',  name: 'Escalera menor', section: 'lower' },
  { id: 'lg_str',  name: 'Escalera mayor', section: 'lower' },
  { id: 'yahtzee', name: 'YAHTZEE',        section: 'lower' },
  { id: 'chance',  name: 'Chance',         section: 'lower' },
];

// ── Estado global del juego ───────────────────
let state = {};

/**
 * Inicializa o reinicia el estado completo del juego.
 */
function newGame() {
  state = {
    currentPlayer: 0,           // 0 = Jugador 1, 1 = Jugador 2
    dice: [0, 0, 0, 0, 0],      // Valores de los 5 dados
    kept: [false,false,false,false,false], // Dados guardados
    rollsLeft: 3,               // Lanzamientos disponibles este turno
    hasRolled: false,           // ¿Ya lanzó al menos una vez este turno?
    scores: [{}, {}],           // Puntuaciones por jugador: { catId: valor }
    gameOver: false,
    stats: {
      totalRolls:   0,
      yahtzees:     0,
      diceValueSum: 0,          // Para calcular promedio
      diceCounted:  0,          // Total de dados sumados
      turns:        0,
    }
  };

  buildScoreTable();
  renderDice();
  updateUI();
  clearLog();
  addLog('🎲 Nuevo juego iniciado — ¡Buena suerte!', 'gold');
}

// ── Acciones del jugador ─────────────────────

/**
 * Lanza los dados libres (no guardados).
 * Aplica distribución uniforme discreta U{1..6}.
 */
function rollDice() {
  if (state.rollsLeft <= 0 || state.gameOver) return;

  const firstRoll = !state.hasRolled;
  state.hasRolled = true;
  state.rollsLeft--;
  state.stats.totalRolls++;
  if (firstRoll) state.stats.turns++;

  // Lanzar dados libres con distribución U{1..6}
  state.dice = state.dice.map((val, i) => {
    if (state.kept[i]) return val;
    return Math.floor(Math.random() * 6) + 1; // U{1..6}
  });

  // Actualizar estadísticas de dados
  state.dice.forEach(v => {
    state.stats.diceValueSum += v;
    state.stats.diceCounted++;
  });

  // Detectar Yahtzee
  const isYahtzee = state.dice.every(d => d === state.dice[0]);
  if (isYahtzee && state.dice[0] !== 0) state.stats.yahtzees++;

  // Renderizar y actualizar
  animateDice();
  updateUI();
  updateMonteCarlo();
  updateStats();

  const rollLabel = `[${state.dice.join(', ')}]`;
  addLog(`J${state.currentPlayer + 1} lanzó: ${rollLabel}${isYahtzee ? ' 🎊 YAHTZEE!' : ''}`);
}

/**
 * Alterna el estado "guardado" de un dado.
 * Solo disponible después del primer lanzamiento.
 */
function toggleKeep(index) {
  if (!state.hasRolled || state.rollsLeft === 3 || state.gameOver) return;
  state.kept[index] = !state.kept[index];
  renderDice();
}

/**
 * Guarda todos los dados (no lanzar más).
 */
function keepAll() {
  state.kept = state.kept.map(() => true);
  renderDice();
}

/**
 * Anota el puntaje de una categoría para el jugador actual.
 * Después del registro, pasa el turno.
 */
function pickCategory(catId) {
  if (!state.hasRolled || state.gameOver) return;

  const p = state.currentPlayer;

  // Validar que la categoría esté disponible
  if (state.scores[p][catId] !== undefined) return;

  // Calcular y registrar puntaje
  const score = calcScore(catId, state.dice);
  state.scores[p][catId] = score;

  const catName = getCategoryName(catId);
  addLog(`J${p + 1} anotó "${catName}": ${score} pts`, score > 0 ? 'green' : 'normal');

  // Verificar fin de partida
  if (isGameOver()) {
    endGame();
    return;
  }

  // Pasar al siguiente turno
  nextTurn();
}

// ── Lógica de turnos ──────────────────────────

/**
 * Prepara el turno del siguiente jugador.
 */
function nextTurn() {
  // Alternar jugador
  state.currentPlayer = state.currentPlayer === 0 ? 1 : 0;

  // Reiniciar estado del turno
  state.dice    = [0, 0, 0, 0, 0];
  state.kept    = [false, false, false, false, false];
  state.rollsLeft = 3;
  state.hasRolled = false;

  renderDice();
  updateUI();
  clearMonteCarlo();
}

/**
 * Verifica si todos los jugadores han completado sus 13 categorías.
 */
function isGameOver() {
  return [0, 1].every(p =>
    CATEGORIES.every(c => state.scores[p][c.id] !== undefined)
  );
}

/**
 * Finaliza la partida y muestra al ganador.
 */
function endGame() {
  state.gameOver = true;

  const totals = [0, 1].map(p => getTotalScore(p));
  const [s0, s1] = totals;

  let winTitle, winSub;
  if (s0 > s1)      { winTitle = '¡Jugador 1 gana!'; winSub = '¡Felicitaciones!'; }
  else if (s1 > s0) { winTitle = '¡Jugador 2 gana!'; winSub = '¡Felicitaciones!'; }
  else              { winTitle = '¡Empate!';          winSub = 'Partida muy pareja.'; }

  document.getElementById('win-title').textContent  = winTitle;
  document.getElementById('win-sub').textContent    = winSub;
  document.getElementById('win-scores').innerHTML   =
    `Jugador 1: <strong>${s0} pts</strong><br>Jugador 2: <strong>${s1} pts</strong>`;
  document.getElementById('win-screen').classList.add('show');

  addLog(`🏁 Partida terminada — ${winTitle}`, 'gold');
}

// ── Puntuación ────────────────────────────────

/**
 * Calcula el puntaje total de un jugador incluyendo bono superior.
 */
function getTotalScore(player) {
  const upperCats = ['ones','twos','threes','fours','fives','sixes'];
  const upperSum  = upperCats.reduce((acc, id) => acc + (state.scores[player][id] || 0), 0);
  const bonus     = upperSum >= 63 ? 35 : 0;
  const lower     = CATEGORIES
    .filter(c => c.section === 'lower')
    .reduce((acc, c) => acc + (state.scores[player][c.id] || 0), 0);
  return upperSum + bonus + lower;
}

/**
 * Retorna el puntaje superior (sin bono) de un jugador.
 */
function getUpperSum(player) {
  const upperCats = ['ones','twos','threes','fours','fives','sixes'];
  return upperCats.reduce((acc, id) => acc + (state.scores[player][id] || 0), 0);
}

/**
 * Retorna el nombre legible de una categoría.
 */
function getCategoryName(id) {
  return CATEGORIES.find(c => c.id === id)?.name || id;
}
