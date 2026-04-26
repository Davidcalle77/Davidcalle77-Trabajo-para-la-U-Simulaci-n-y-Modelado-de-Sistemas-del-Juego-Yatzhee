/**
 * montecarlo.js
 * ─────────────────────────────────────────────
 * Motor de Monte Carlo para Yahtzee.
 * Calcula la probabilidad de éxito de cada
 * categoría dado el estado actual de los dados.
 *
 * Método:
 *  1. Se generan N simulaciones.
 *  2. En cada simulación los dados "libres"
 *     (no guardados) se reemplazan con valores
 *     aleatorios U{1..6}.
 *  3. Se cuenta cuántas simulaciones producen
 *     un puntaje > 0 para cada categoría.
 *  4. La proporción de éxito es el estimador
 *     de Monte Carlo de la probabilidad.
 *
 * Error estándar máximo con N=10000: ±0.5%
 * ─────────────────────────────────────────────
 */

const MC_SIMULATIONS = 10000; // Número de simulaciones por cálculo

/**
 * Ejecuta la simulación de Monte Carlo.
 *
 * @param {number[]} dice     - Valores actuales de los 5 dados [1..6]
 * @param {boolean[]} kept    - true = dado guardado (fijo), false = libre
 * @param {string[]} available - IDs de categorías aún disponibles
 * @returns {Object} Mapa { categoriaId: probabilidad }
 */
function runMonteCarlo(dice, kept, available) {
  // Contadores de éxito por categoría
  const successCount = {};
  available.forEach(id => { successCount[id] = 0; });

  for (let sim = 0; sim < MC_SIMULATIONS; sim++) {
    // Generar dados simulados: fijos conservan valor, libres se relanzam
    const simDice = dice.map((val, i) =>
      kept[i] ? val : Math.floor(Math.random() * 6) + 1
    );

    // Evaluar cada categoría disponible
    available.forEach(id => {
      if (calcScore(id, simDice) > 0) {
        successCount[id]++;
      }
    });
  }

  // Convertir conteos a probabilidades [0..1]
  const probabilities = {};
  available.forEach(id => {
    probabilities[id] = successCount[id] / MC_SIMULATIONS;
  });

  return probabilities;
}

/**
 * Calcula el puntaje de una combinación de dados para una categoría.
 *
 * @param {string} catId - ID de la categoría
 * @param {number[]} dice - Arreglo de 5 valores de dados
 * @returns {number} Puntaje obtenido (0 si no aplica)
 */
function calcScore(catId, dice) {
  // Histograma de frecuencias: counts[v] = cuántos dados muestran el valor v
  const counts = Array(7).fill(0);
  dice.forEach(d => counts[d]++);

  const sum      = dice.reduce((a, b) => a + b, 0);
  const maxCount = Math.max(...counts.slice(1)); // mayor cantidad de dados iguales

  switch (catId) {
    // ── Sección superior: suma de dados con ese valor ──
    case 'ones':   return counts[1] * 1;
    case 'twos':   return counts[2] * 2;
    case 'threes': return counts[3] * 3;
    case 'fours':  return counts[4] * 4;
    case 'fives':  return counts[5] * 5;
    case 'sixes':  return counts[6] * 6;

    // ── Sección inferior ──
    case '3kind':
      return maxCount >= 3 ? sum : 0;

    case '4kind':
      return maxCount >= 4 ? sum : 0;

    case 'full':
      // Un trío + una pareja
      return (counts.some(c => c === 3) && counts.some(c => c === 2)) ? 25 : 0;

    case 'sm_str':
      // 4 dados consecutivos
      return hasSmallStraight(dice) ? 30 : 0;

    case 'lg_str':
      // 5 dados consecutivos
      return hasLargeStraight(dice) ? 40 : 0;

    case 'yahtzee':
      // Los 5 dados iguales
      return dice.every(d => d === dice[0]) ? 50 : 0;

    case 'chance':
      // Suma de todos sin condición
      return sum;

    default:
      return 0;
  }
}

/**
 * Verifica si los dados contienen una escalera menor (4 consecutivos).
 * @param {number[]} dice
 * @returns {boolean}
 */
function hasSmallStraight(dice) {
  const unique = new Set(dice);
  // Posibles escaleras menores: 1-2-3-4, 2-3-4-5, 3-4-5-6
  const straights = [
    [1,2,3,4],
    [2,3,4,5],
    [3,4,5,6]
  ];
  return straights.some(s => s.every(n => unique.has(n)));
}

/**
 * Verifica si los dados forman una escalera mayor (5 consecutivos).
 * @param {number[]} dice
 * @returns {boolean}
 */
function hasLargeStraight(dice) {
  const unique = new Set(dice);
  // Solo dos posibles escaleras mayores: 1-5 o 2-6
  return (
    ([1,2,3,4,5].every(n => unique.has(n))) ||
    ([2,3,4,5,6].every(n => unique.has(n)))
  );
}
