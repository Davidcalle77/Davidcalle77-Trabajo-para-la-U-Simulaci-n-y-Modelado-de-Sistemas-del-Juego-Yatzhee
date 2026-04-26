/**
 * ui.js
 * ─────────────────────────────────────────────
 * Maneja todo el renderizado de la interfaz:
 * dados, tabla de puntuación, barras Monte Carlo,
 * log de partida y estadísticas.
 * ─────────────────────────────────────────────
 */

// ── Renderizado de dados ─────────────────────

/**
 * Dibuja los 5 dados en el DOM.
 * Representa los puntos con SVG circular.
 */
function renderDice() {
  const row = document.getElementById('dice-row');
  row.innerHTML = '';

  state.dice.forEach((value, index) => {
    const die = document.createElement('div');
    die.className = 'die' + (state.kept[index] ? ' kept' : '');
    die.id = `die-${index}`;
    die.onclick = () => toggleKeep(index);

    // SVG con puntos (pips) según el valor del dado
    die.innerHTML = `<svg viewBox="0 0 44 44" width="44" height="44">
      ${getPipsSVG(value)}
    </svg>`;

    // Indicador de "guardado"
    if (state.kept[index]) {
      const mark = document.createElement('div');
      mark.className = 'kept-mark';
      mark.textContent = '✓';
      die.appendChild(mark);
    }

    row.appendChild(die);
  });
}

/**
 * Genera el SVG de puntos (pips) para un valor de dado.
 * @param {number} value - Valor del dado (0–6)
 * @returns {string} SVG string con los círculos de puntos
 */
function getPipsSVG(value) {
  // Posiciones [cx, cy] de los puntos para cada valor
  const pipPositions = {
    0: [],           // Sin valor (inicio de turno)
    1: [[22,22]],
    2: [[13,13],[31,31]],
    3: [[13,13],[22,22],[31,31]],
    4: [[13,13],[31,13],[13,31],[31,31]],
    5: [[13,13],[31,13],[22,22],[13,31],[31,31]],
    6: [[13,11],[31,11],[13,22],[31,22],[13,33],[31,33]]
  };

  const positions = pipPositions[value] || [];
  return positions
    .map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="4" fill="#1a1a1a"/>`)
    .join('');
}

/**
 * Aplica animación CSS de lanzamiento a los dados libres.
 */
function animateDice() {
  state.dice.forEach((_, i) => {
    if (!state.kept[i]) {
      const el = document.getElementById(`die-${i}`);
      if (el) {
        el.classList.remove('rolling');
        // Forzar reflow para reiniciar animación
        void el.offsetWidth;
        el.classList.add('rolling');
        setTimeout(() => {
          el.classList.remove('rolling');
          renderDice();
        }, 420);
      }
    }
  });
}

// ── Tabla de puntuación ──────────────────────

/**
 * Construye la tabla de puntuación completa en el DOM.
 * Se llama una sola vez al iniciar el juego.
 */
function buildScoreTable() {
  const tbody = document.getElementById('score-body');
  let html = '';
  let lastSection = '';

  CATEGORIES.forEach(cat => {
    // Encabezado de sección
    if (cat.section !== lastSection) {
      const label = cat.section === 'upper' ? 'SECCIÓN SUPERIOR' : 'SECCIÓN INFERIOR';
      html += `<tr><td colspan="3" class="section-header">${label}</td></tr>`;
      lastSection = cat.section;
    }

    html += `
      <tr id="row-${cat.id}">
        <td class="score-cat" id="cat-${cat.id}" onclick="pickCategory('${cat.id}')">
          ${cat.name}
        </td>
        <td class="score-val" id="p0-${cat.id}">—</td>
        <td class="score-val" id="p1-${cat.id}">—</td>
      </tr>`;
  });

  // Fila de bono superior
  html += `
    <tr class="bonus-row">
      <td>Bono sup. (+35)</td>
      <td id="p0-bonus">0</td>
      <td id="p1-bonus">0</td>
    </tr>
    <tr class="total-row">
      <td>TOTAL</td>
      <td id="p0-total">0</td>
      <td id="p1-total">0</td>
    </tr>`;

  tbody.innerHTML = html;
}

/**
 * Actualiza los valores en la tabla de puntuación.
 * Muestra: puntajes registrados, puntajes potenciales del turno actual,
 * y celdas vacías para categorías no disponibles.
 */
function updateScoreTable() {
  const p = state.currentPlayer;

  CATEGORIES.forEach(cat => {
    const catEl = document.getElementById(`cat-${cat.id}`);
    const cell0 = document.getElementById(`p0-${cat.id}`);
    const cell1 = document.getElementById(`p1-${cat.id}`);
    if (!catEl) return;

    // Renderizar celdas de ambos jugadores
    [0, 1].forEach(player => {
      const cell = player === 0 ? cell0 : cell1;
      const recorded = state.scores[player][cat.id];

      if (recorded !== undefined) {
        // Puntaje registrado (definitivo)
        cell.textContent = recorded;
        cell.className   = 'score-val filled';
      } else if (state.hasRolled && player === p) {
        // Puntaje potencial para el jugador en turno
        const potential = calcScore(cat.id, state.dice);
        cell.textContent = potential;
        cell.className   = 'score-val pending';
      } else {
        cell.textContent = '—';
        cell.className   = 'score-val';
      }
    });

    // Estilo del nombre de categoría
    const isAvailable = state.scores[p][cat.id] === undefined;
    catEl.className = 'score-cat' +
      (isAvailable && state.hasRolled ? ' available' : '') +
      (!isAvailable ? ' taken' : '');
  });

  // Actualizar totales y bonos
  [0, 1].forEach(player => {
    const upperSum = getUpperSum(player);
    const bonus    = upperSum >= 63 ? '+35' : `${upperSum}/63`;
    const total    = getTotalScore(player);

    document.getElementById(`p${player}-bonus`).textContent = upperSum >= 63 ? '+35' : '0';
    document.getElementById(`p${player}-total`).textContent = total;
  });

  // Puntaje visible en panel lateral
  document.getElementById('p1-score-display').textContent = getTotalScore(0) + ' pts';
  document.getElementById('p2-score-display').textContent = getTotalScore(1) + ' pts';

  // Lista de categorías del J2
  updateP2List();
}

/**
 * Muestra las categorías ya anotadas por el Jugador 2.
 */
function updateP2List() {
  const list = document.getElementById('p2-cat-list');
  const filled = CATEGORIES.filter(c => state.scores[1][c.id] !== undefined);

  if (filled.length === 0) {
    list.innerHTML = '<span class="empty-msg">Sin puntos aún</span>';
    return;
  }

  list.innerHTML = filled
    .map(c => `
      <div class="p2-row">
        <span style="color:rgba(255,255,255,0.6)">${c.name}</span>
        <span class="p2-val">${state.scores[1][c.id]}</span>
      </div>`)
    .join('');
}

// ── Análisis Monte Carlo ─────────────────────

/**
 * Calcula y muestra las probabilidades Monte Carlo
 * para el estado actual de los dados.
 */
function updateMonteCarlo() {
  const p = state.currentPlayer;

  // Categorías disponibles para el jugador actual
  const available = CATEGORIES
    .filter(c => state.scores[p][c.id] === undefined)
    .map(c => c.id);

  if (available.length === 0) return;

  // ── Ejecutar Monte Carlo ──
  const probs = runMonteCarlo(state.dice, state.kept, available);

  // Construir lista de resultados con puntaje actual y probabilidad
  const results = available.map(id => ({
    id,
    name:  getCategoryName(id),
    prob:  probs[id],
    score: calcScore(id, state.dice),
  }))
  .filter(r => r.score > 0 || r.prob > 0.04)  // filtrar resultados irrelevantes
  .sort((a, b) => b.score - a.score);           // ordenar por puntaje potencial

  // Renderizar barras de probabilidad
  const container = document.getElementById('prob-content');
  if (results.length === 0) {
    container.innerHTML = '<p class="empty-msg">No hay combinaciones prometedoras</p>';
  } else {
    container.innerHTML = results.slice(0, 6).map(r => {
      const pct = Math.round(r.prob * 100);
      return `
        <div class="prob-row">
          <div class="prob-label">${r.name}</div>
          <div class="prob-bar-bg">
            <div class="prob-bar-fill" style="width:${pct}%"></div>
          </div>
          <div class="prob-val">${pct}%</div>
        </div>`;
    }).join('');
  }

  // ── Recomendación inteligente ──
  generateHint(results, state.rollsLeft);
}

/**
 * Genera un consejo estratégico basado en las probabilidades calculadas.
 */
function generateHint(results, rollsLeft) {
  const hintBox = document.getElementById('hint-box');
  const best = results.filter(r => r.score > 0)[0];

  if (!best) {
    hintBox.textContent = 'No hay combinaciones disponibles. Considera anotar Chance o cero en alguna categoría.';
    return;
  }

  let hint = '';

  if (best.score === 50) {
    hint = `🏆 ¡YAHTZEE! Anota 50 pts ahora mismo.`;
  } else if (best.score >= 40) {
    hint = `✨ Excelente jugada: "${best.name}" por ${best.score} pts.`;
  } else if (rollsLeft > 0 && best.prob < 0.45) {
    const kept = state.kept.filter(Boolean).length;
    hint = `🎲 Quedan ${rollsLeft} lanzamiento(s). ` +
           (kept > 0 ? `Conserva los ${kept} dados guardados y vuelve a lanzar.`
                     : `Considera guardar los dados con el valor más repetido.`);
  } else if (rollsLeft === 0) {
    hint = `📝 Sin lanzamientos. Mejor opción: "${best.name}" por ${best.score} pts.`;
  } else {
    hint = `💡 Mejor ahora: "${best.name}" por ${best.score} pts (${Math.round(best.prob * 100)}% de prob.).`;
  }

  hintBox.textContent = hint;
}

/**
 * Limpia el panel de Monte Carlo (inicio de turno).
 */
function clearMonteCarlo() {
  document.getElementById('prob-content').innerHTML =
    '<p class="empty-msg">Lanza los dados para ver las probabilidades</p>';
  document.getElementById('hint-box').textContent =
    'Presiona Lanzar para comenzar el turno.';
}

// ── Controles de UI ──────────────────────────

/**
 * Actualiza todos los elementos de control de la interfaz.
 */
function updateUI() {
  const p = state.currentPlayer;

  // Badge del jugador actual
  const badge = document.getElementById('cur-player-badge');
  badge.textContent = `Jugador ${p + 1}`;
  badge.className   = `player-badge ${p === 0 ? 'p1-badge' : 'p2-badge'}`;

  // Botones
  document.getElementById('roll-btn').disabled     = state.rollsLeft <= 0 || state.gameOver;
  document.getElementById('keep-all-btn').disabled = !state.hasRolled || state.gameOver;

  // Indicadores de lanzamientos
  for (let i = 0; i < 3; i++) {
    document.getElementById(`dot${i}`).classList.toggle('active', i < state.rollsLeft);
  }

  // Tabla de puntuación
  updateScoreTable();
}

// ── Estadísticas ─────────────────────────────

/**
 * Actualiza el panel de estadísticas de sesión.
 */
function updateStats() {
  const s = state.stats;
  const avg = s.diceCounted > 0
    ? (s.diceValueSum / s.diceCounted).toFixed(2)
    : '0.00';

  document.getElementById('stat-rolls').textContent    = s.totalRolls;
  document.getElementById('stat-yahtzees').textContent = s.yahtzees;
  document.getElementById('stat-avg').textContent      = avg;
  document.getElementById('stat-turns').textContent    = s.turns;
}

// ── Log de partida ────────────────────────────

/**
 * Agrega una entrada al registro de la partida.
 * @param {string} msg   - Mensaje a mostrar
 * @param {string} type  - 'gold' | 'green' | 'normal'
 */
function addLog(msg, type = 'normal') {
  const log = document.getElementById('game-log');
  const entry = document.createElement('div');
  entry.className = 'log-entry';

  const colors = { gold: '#e8c86d', green: '#7fe87f', normal: 'rgba(255,255,255,0.6)' };
  entry.innerHTML = `<span style="color:${colors[type] || colors.normal}">${msg}</span>`;

  // Insertar al inicio para mostrar lo más reciente primero
  log.insertBefore(entry, log.firstChild);
}

/**
 * Limpia el log de partida.
 */
function clearLog() {
  document.getElementById('game-log').innerHTML = '';
}
