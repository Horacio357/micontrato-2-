// Utilidades puras para calcular TNA, interés generado, TEA y TEM (convención base 365 días).
// Sin dependencias de navegador para poder reutilizarse en React y en Node (backend).

export const DAYS_IN_YEAR = 365;

export const TNA_DIFFERENCES = [
  {
    code: 'TNA',
    name: 'Tasa Nominal Anual',
    summary: 'Expresa cuánto interés se genera en un año sin incorporar la capitalización de intereses (interés simple).',
  },
  {
    code: 'TEA',
    name: 'Tasa Efectiva Anual',
    summary: 'Contempla la capitalización periódica de los intereses (interés compuesto al reinvertir capital + intereses).',
  },
  {
    code: 'TEM',
    name: 'Tasa Efectiva Mensual',
    summary: 'Rendimiento efectivo correspondiente a un período mensual de 30 días.',
  },
];

export function parseFinanceNumber(raw) {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  if (raw === undefined || raw === null) return null;
  const trimmed = String(raw).trim().replace(/[$%\s]/g, '');
  if (!trimmed) return null;

  let normalized = trimmed;
  if (normalized.includes('.') && normalized.includes(',')) {
    // Formato "1.000.000,50"
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (normalized.includes(',')) {
    // Formato decimal con coma "36,5" o "0,03"
    normalized = normalized.replace(',', '.');
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(normalized)) {
    // Formato miles con punto sin decimales "1.000.000" o "30.000"
    normalized = normalized.replace(/\./g, '');
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function roundTo(num, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round((num + Number.EPSILON) * factor) / factor;
}

export function formatArNumber(value, maxDecimals = 2) {
  if (!Number.isFinite(value)) return '—';
  const rounded = roundTo(value, maxDecimals);
  return rounded.toLocaleString('es-AR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
}

export function formatArCurrency(value) {
  if (!Number.isFinite(value)) return '—';
  return `$${formatArNumber(value, 2)}`;
}

export function formatArPercent(value, maxDecimals = 2) {
  if (!Number.isFinite(value)) return '—';
  return `${formatArNumber(value, maxDecimals)}%`;
}

/**
 * 1. Calcula la TNA a partir de la tasa de interés (%) de un período y su duración en días.
 * Fórmula: TNA = i * (365 / n) * 100
 */
export function calculateTnaFromPeriod({ periodRatePct, days }) {
  const rate = parseFinanceNumber(periodRatePct);
  const n = parseFinanceNumber(days);

  if (!Number.isFinite(rate) || rate <= 0) {
    return { ok: false, error: 'Ingresá una tasa del período mayor a 0%.' };
  }
  if (!Number.isFinite(n) || n <= 0) {
    return { ok: false, error: 'Ingresá una cantidad de días mayor a 0.' };
  }

  const i = rate / 100;
  const tnaPct = i * (DAYS_IN_YEAR / n) * 100;
  const temPct = n === 30 ? rate : (Math.pow(1 + i, 30 / n) - 1) * 100;
  const teaPct = (Math.pow(1 + i, DAYS_IN_YEAR / n) - 1) * 100;

  return {
    ok: true,
    mode: 'tna',
    periodRatePct: rate,
    periodRateDecimal: i,
    days: n,
    tnaPct,
    temPct,
    teaPct,
  };
}

/**
 * 2. Calcula cuánto interés en dinero genera un capital dada una TNA (%) y un plazo en días.
 * Fórmula: Interés = Capital * (TNA / 100) * (días / 365)
 */
export function calculateInterestFromTna({ capital, tnaPct, days }) {
  const cap = parseFinanceNumber(capital);
  const tna = parseFinanceNumber(tnaPct);
  const n = parseFinanceNumber(days);

  if (!Number.isFinite(cap) || cap <= 0) {
    return { ok: false, error: 'Ingresá un capital mayor a 0.' };
  }
  if (!Number.isFinite(tna) || tna <= 0) {
    return { ok: false, error: 'Ingresá una TNA (%) mayor a 0.' };
  }
  if (!Number.isFinite(n) || n <= 0) {
    return { ok: false, error: 'Ingresá una cantidad de días mayor a 0.' };
  }

  const tnaDecimal = tna / 100;
  const interest = cap * tnaDecimal * (n / DAYS_IN_YEAR);
  const totalAmount = cap + interest;
  const periodRatePct = tnaDecimal * (n / DAYS_IN_YEAR) * 100;
  const temPct = tnaDecimal * (30 / DAYS_IN_YEAR) * 100;
  const teaPct = (Math.pow(1 + tnaDecimal * (n / DAYS_IN_YEAR), DAYS_IN_YEAR / n) - 1) * 100;

  return {
    ok: true,
    mode: 'interest',
    capital: cap,
    tnaPct: tna,
    tnaDecimal,
    days: n,
    interest,
    totalAmount,
    periodRatePct,
    temPct,
    teaPct,
  };
}

export function formatCalculationExchange(result) {
  if (!result?.ok) return null;

  if (result.mode === 'tna') {
    const userPrompt = `Calculá la TNA para una tasa de ${formatArPercent(result.periodRatePct)} en ${formatArNumber(result.days, 0)} días.`;
    const assistantReply = [
      `**Resultado del cálculo de TNA:**`,
      `- **TNA:** **${formatArPercent(result.tnaPct)}**`,
      `- Fórmula aplicada: \`TNA = ${formatArNumber(result.periodRateDecimal, 4)} × (365 / ${formatArNumber(result.days, 0)}) × 100\``,
      `- **TEM equivalente (30 días):** ${formatArPercent(result.temPct)}`,
      `- **TEA equivalente (con capitalización cada ${formatArNumber(result.days, 0)} días):** ${formatArPercent(result.teaPct)}`,
      ``,
      `Recordá que la **TNA** no contempla capitalización, la **TEA** sí reinvierte intereses y la **TEM** refleja la tasa efectiva mensual. Si querés probar con un monto en pesos de plazo fijo o inversión en Argentina, escribime el capital.`,
    ].join('\n');
    return { userPrompt, assistantReply };
  }

  const userPrompt = `Calculá cuánto dinero genera ${formatArCurrency(result.capital)} a una TNA del ${formatArPercent(result.tnaPct)} durante ${formatArNumber(result.days, 0)} días.`;
  const assistantReply = [
    `**Resultado de rendimiento por TNA:**`,
    `- **Interés generado:** **${formatArCurrency(result.interest)}**`,
    `- **Monto total al vencimiento:** **${formatArCurrency(result.totalAmount)}**`,
    `- Fórmula aplicada: \`Interés = ${formatArNumber(result.capital, 2)} × ${formatArNumber(result.tnaDecimal, 4)} × (${formatArNumber(result.days, 0)} / 365)\``,
    `- **Tasa del período (${formatArNumber(result.days, 0)} días):** ${formatArPercent(result.periodRatePct)} · **TEM (30 días):** ${formatArPercent(result.temPct)} · **TEA:** ${formatArPercent(result.teaPct)}`,
    ``,
    `Si querés comparar otro plazo o simular un ejemplo práctico en Argentina, consultame por acá.`,
  ].join('\n');
  return { userPrompt, assistantReply };
}

export function buildPlazoFijoExampleReply() {
  const sample = calculateInterestFromTna({ capital: 1000000, tnaPct: 36.5, days: 30 });
  const simpleYearInterest = sample.capital * sample.tnaDecimal;
  const simpleYearTotal = sample.capital + simpleYearInterest;
  const compoundYearInterest = sample.capital * (sample.teaPct / 100);
  const compoundYearTotal = sample.capital + compoundYearInterest;

  return [
    `**Ejemplo práctico de Plazo Fijo en Argentina (${formatArCurrency(sample.capital)} a TNA ${formatArPercent(sample.tnaPct)}):**`,
    ``,
    `1. **En 30 días (un período mensual):**`,
    `   - **Fórmula:** \`Interés = Capital × (TNA / 100) × (30 / 365)\``,
    `   - **Cálculo:** \`1.000.000 × 0,365 × (30 / 365) = ${formatArCurrency(sample.interest)}\``,
    `   - **Total al vencimiento:** **${formatArCurrency(sample.totalAmount)}**`,
    `   - **TEM (Tasa Efectiva Mensual de 30 días):** **${formatArPercent(sample.temPct)}**`,
    ``,
    `2. **Diferencia en 1 año (365 días): TNA vs. TEA**`,
    `   - **TNA (${formatArPercent(sample.tnaPct)}, sin capitalizar):** si retirás los intereses cada mes, en 365 días ganás **${formatArCurrency(simpleYearInterest)}** (total **${formatArCurrency(simpleYearTotal)}**).`,
    `   - **TEA (${formatArPercent(sample.teaPct)}, capitalizando cada 30 días):** si renovás capital + intereses todos los meses (\`TEA = ((1 + 0,03)^(365 / 30) - 1) × 100\`), en 365 días ganás aprox. **${formatArCurrency(compoundYearInterest)}** (total **${formatArCurrency(compoundYearTotal)}**).`,
    ``,
    `Podés calcular tu propio monto abriendo **Calcular TNA / Interés** acá abajo o escribiendo por ejemplo: *"Calculá $2.500.000 al 40% en 60 días"*.`,
  ].join('\n');
}

export function isDirectTnaCalculationOrExample(rawMessage = '') {
  const lower = String(rawMessage || '').trim().toLowerCase();
  if (!lower) return false;
  if (/\b(contrato|mutuo|cl[aá]usula|redacci[oó]n|firmar|firma|pagar|pago|stripe|word|docx|pdf|cuenta|admin|usuario|suscripci[oó]n)\b/i.test(lower)) {
    return false;
  }
  return Boolean(buildLocalTnaFallbackReply(rawMessage));
}

/**
 * Respaldo determinístico local para preguntas sobre TNA/TEA/TEM cuando el servidor
 * responde de forma directa o cuando la API externa no está disponible.
 */
export function buildLocalTnaFallbackReply(rawMessage = '') {
  const text = String(rawMessage || '').trim();
  const lower = text.toLowerCase();
  const isTnaTopic = /\b(tna|tea|tem|tasa\s+nominal|tasa\s+efectiva|tasa\s+de\s+inter[eé]s|plazo\s+fijo|inter[eé]s|intereses|capital|inversi[oó]n|rendimiento|rinde)\b/i.test(lower);
  if (!isTnaTopic) return null;

  const daysMatch = text.match(/(\d+(?:[.,]\d+)?)\s*d[ií]as?\b/i);
  const pctMatch = text.match(/(\d+(?:[.,]\d+)?)\s*%/);
  const capitalMatch =
    text.match(/\$\s*([\d.,]+)/) ||
    text.match(/\bcapital(?:\s+de)?\s+\$?\s*([\d.,]+)/i) ||
    text.match(/\b([\d]{1,3}(?:\.\d{3})+|\d{4,}(?:[.,]\d+)?)\b/);

  const days = daysMatch ? parseFinanceNumber(daysMatch[1]) : 30;
  const pct = pctMatch ? parseFinanceNumber(pctMatch[1]) : null;
  const capital = capitalMatch ? parseFinanceNumber(capitalMatch[1]) : null;

  if (capital && pct && capital > 0 && pct > 0 && days > 0) {
    const res = calculateInterestFromTna({ capital, tnaPct: pct, days });
    if (res.ok) return formatCalculationExchange(res).assistantReply;
  }

  if (pct && pct > 0 && days > 0 && !/capital|monto|\$/i.test(lower)) {
    const res = calculateTnaFromPeriod({ periodRatePct: pct, days });
    if (res.ok) return formatCalculationExchange(res).assistantReply;
  }

  if (/\b(ejemplo|pr[aá]ctic[oa]|plazo\s*fijo|inversi[oó]n|simular|simulaci[oó]n|rinde|rendimiento)\b/i.test(lower)) {
    return buildPlazoFijoExampleReply();
  }

  return [
    `Puedo ayudarte a calcular la **TNA (Tasa Nominal Anual)** y el interés que genera una inversión o un contrato de mutuo en Argentina:`,
    ``,
    `1. **Calcular la TNA desde la tasa de un período:** \`TNA = i × (365 / n) × 100\` *(ej.: 3% cada 30 días → \`0,03 × (365 / 30) × 100 = 36,5%\`)*.`,
    `2. **Calcular cuánto dinero genera una TNA:** \`Interés = Capital × (TNA / 100) × (días / 365)\` *(ej.: $1.000.000 al 36,5% en 30 días = **$30.000** de interés)*.`,
    `3. **Diferencia clave:**`,
    `   - **TNA:** tasa nominal anual (sin capitalización).`,
    `   - **TEA:** tasa efectiva anual (con capitalización de intereses).`,
    `   - **TEM:** tasa efectiva mensual.`,
    ``,
    `También podés abrir el botón **Calcular TNA / Interés** aquí abajo o pasarme tu **capital, TNA (%) y días** y lo calculamos juntos.`,
  ].join('\n');
}
