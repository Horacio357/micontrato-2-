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
  const trimmed = String(raw).trim().replace(/[$%\s]/g, '').replace(/[.,;:]+$/, '');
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

export function formatMoneyWithCurrency(value, currency = 'ARS') {
  if (!Number.isFinite(value)) return '—';
  if (currency === 'USD') {
    return `${formatArNumber(value, 2)} USD`;
  }
  return formatArCurrency(value);
}

/**
 * 3. Calcula interés compensatorio mensual y TNA a partir de 3 datos simples:
 *    monto_entregado, cantidad_cuotas y monto_cuota.
 *    Resuelve la tasa efectiva mensual sobre saldo decreciente (Sistema Francés / TIR,
 *    coherente con la Cláusula Tercera del Mutuo Oneroso) y la referencia simple directa.
 */
export function calculateLoanRatesFromInstallments({ montoEntregado, cantidadCuotas, montoCuota }) {
  const capital = parseFinanceNumber(montoEntregado);
  const cuotas = parseFinanceNumber(cantidadCuotas);
  const cuota = parseFinanceNumber(montoCuota);

  if (!Number.isFinite(capital) || capital <= 0) {
    return { ok: false, error: 'Ingresá un monto entregado mayor a 0.' };
  }
  if (!Number.isFinite(cuotas) || cuotas < 1 || !Number.isInteger(cuotas)) {
    return { ok: false, error: 'Ingresá una cantidad entera de cuotas (mínimo 1).' };
  }
  if (!Number.isFinite(cuota) || cuota <= 0) {
    return { ok: false, error: 'Ingresá un monto por cuota mayor a 0.' };
  }

  const totalToReturn = cuota * cuotas;
  if (totalToReturn + 1e-6 < capital) {
    return {
      ok: false,
      error: `El total de las cuotas (${formatArNumber(totalToReturn, 2)}) es menor al monto entregado (${formatArNumber(capital, 2)}). Revisá los valores ingresados.`,
    };
  }

  const totalInterest = Math.max(0, totalToReturn - capital);

  let monthlyRate = 0;
  if (totalInterest > 1e-9) {
    let lo = 0;
    let hi = 1;
    const presentValue = (rate) => {
      let pv = 0;
      for (let t = 1; t <= cuotas; t += 1) {
        pv += cuota / Math.pow(1 + rate, t);
      }
      return pv;
    };
    let guard = 0;
    while (presentValue(hi) > capital && guard < 20) {
      hi *= 2;
      guard += 1;
    }
    for (let i = 0; i < 100; i += 1) {
      const mid = (lo + hi) / 2;
      if (presentValue(mid) > capital) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    monthlyRate = (lo + hi) / 2;
  }

  const monthlyRatePct = monthlyRate * 100;
  const tnaPct = monthlyRatePct * 12;
  const directMonthlyRatePct = (totalInterest / capital / cuotas) * 100;
  const directTnaPct = directMonthlyRatePct * 12;

  return {
    ok: true,
    mode: 'loan_installments',
    montoEntregado: capital,
    cantidadCuotas: cuotas,
    montoCuota: cuota,
    totalToReturn,
    totalInterest,
    monthlyRatePct,
    tnaPct,
    directMonthlyRatePct,
    directTnaPct,
  };
}

/**
 * 4. Modo inverso (secundario): dado un % mensual deseado, calcula cuánto cobrar por cuota.
 */
export function calculateInstallmentFromMonthlyRate({ montoEntregado, cantidadCuotas, monthlyRatePct }) {
  const capital = parseFinanceNumber(montoEntregado);
  const cuotas = parseFinanceNumber(cantidadCuotas);
  const ratePct = parseFinanceNumber(monthlyRatePct);

  if (!Number.isFinite(capital) || capital <= 0) {
    return { ok: false, error: 'Ingresá un monto entregado mayor a 0.' };
  }
  if (!Number.isFinite(cuotas) || cuotas < 1 || !Number.isInteger(cuotas)) {
    return { ok: false, error: 'Ingresá una cantidad entera de cuotas (mínimo 1).' };
  }
  if (!Number.isFinite(ratePct) || ratePct < 0) {
    return { ok: false, error: 'Ingresá un interés mensual mayor o igual a 0%.' };
  }

  const r = ratePct / 100;
  const installmentAmount =
    r === 0 ? capital / cuotas : (capital * r) / (1 - Math.pow(1 + r, -cuotas));
  const totalToReturn = installmentAmount * cuotas;
  const totalInterest = Math.max(0, totalToReturn - capital);
  const tnaPct = ratePct * 12;
  const directInstallmentAmount = (capital * (1 + r * cuotas)) / cuotas;

  return {
    ok: true,
    mode: 'loan_inverse',
    montoEntregado: capital,
    cantidadCuotas: cuotas,
    monthlyRatePct: ratePct,
    tnaPct,
    installmentAmount,
    totalToReturn,
    totalInterest,
    directInstallmentAmount,
  };
}

export function formatCalculationExchange(result, currency = 'ARS') {
  if (!result?.ok) return null;

  if (result.mode === 'loan_installments') {
    const userPrompt = `Entregué ${formatMoneyWithCurrency(result.montoEntregado, currency)} en ${formatArNumber(result.cantidadCuotas, 0)} cuotas de ${formatMoneyWithCurrency(result.montoCuota, currency)}.`;
    const zeroInterestNote =
      result.totalInterest <= 1e-6
        ? `\n\nComo devolvés exactamente el mismo monto entregado, el préstamo no tiene intereses (**0%**).`
        : '';
    const assistantReply = [
      `Con esos datos (**${formatMoneyWithCurrency(result.montoEntregado, currency)}** entregados en **${formatArNumber(result.cantidadCuotas, 0)} cuotas** de **${formatMoneyWithCurrency(result.montoCuota, currency)}**):`,
      ``,
      `- **Interés compensatorio mensual:** **${formatArPercent(result.monthlyRatePct)}** *(tasa real sobre el saldo que se va cancelando mes a mes)*`,
      `- **TNA equivalente:** **${formatArPercent(result.tnaPct)}** *(12 meses)*`,
      `- **Total a devolver:** **${formatMoneyWithCurrency(result.totalToReturn, currency)}** *(**${formatMoneyWithCurrency(result.totalInterest, currency)}** de interés total)*`,
      result.totalInterest > 1e-6
        ? `\n*Referencia simple (sin descontar lo que baja la deuda cada mes):* equivale a un **${formatArPercent(result.directMonthlyRatePct)} mensual directo** (**${formatArPercent(result.directTnaPct)} TNA**).${zeroInterestNote}`
        : zeroInterestNote,
      ``,
      `Si necesitás calcular al revés (elegir vos un porcentaje mensual para saber de cuánto queda cada cuota), decime el monto, las cuotas y el % mensual.`,
    ]
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n');
    return { userPrompt, assistantReply };
  }

  if (result.mode === 'loan_inverse') {
    const userPrompt = `Para prestar ${formatMoneyWithCurrency(result.montoEntregado, currency)} en ${formatArNumber(result.cantidadCuotas, 0)} cuotas al ${formatArPercent(result.monthlyRatePct)} mensual.`;
    const assistantReply = [
      `Con un **${formatArPercent(result.monthlyRatePct)} mensual** (**TNA ${formatArPercent(result.tnaPct)}**) sobre **${formatMoneyWithCurrency(result.montoEntregado, currency)}** en **${formatArNumber(result.cantidadCuotas, 0)} cuotas**:`,
      ``,
      `- **Valor de cada cuota (calculado sobre saldo):** **${formatMoneyWithCurrency(result.installmentAmount, currency)}**`,
      `- **Total a devolver:** **${formatMoneyWithCurrency(result.totalToReturn, currency)}** *(**${formatMoneyWithCurrency(result.totalInterest, currency)}** de interés total)*`,
      `- *Referencia con interés directo fijo sobre el capital inicial:* **${formatMoneyWithCurrency(result.directInstallmentAmount, currency)}** por cuota.`,
    ].join('\n');
    return { userPrompt, assistantReply };
  }

  if (result.mode === 'tna') {
    const userPrompt = `Calculá la TNA para una tasa de ${formatArPercent(result.periodRatePct)} en ${formatArNumber(result.days, 0)} días.`;
    const assistantReply = [
      `**Resultado del cálculo de TNA:**`,
      `- **TNA:** **${formatArPercent(result.tnaPct)}**`,
      `- Fórmula aplicada: \`TNA = ${formatArNumber(result.periodRateDecimal, 4)} × (365 / ${formatArNumber(result.days, 0)}) × 100\``,
      `- **TEM equivalente (30 días):** ${formatArPercent(result.temPct)}`,
      `- **TEA equivalente (con capitalización cada ${formatArNumber(result.days, 0)} días):** ${formatArPercent(result.teaPct)}`,
      ``,
      `Recordá que la **TNA** no contempla capitalización, la **TEA** sí reinvierte intereses y la **TEM** refleja la tasa efectiva mensual.`,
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
    `Si querés simular otro plazo o préstamo en cuotas, escribime los valores por acá.`,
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
    `Si querés calcular un préstamo en cuotas, pasame **monto entregado, cantidad de cuotas y monto de cada cuota** (ej.: *"Presté 1000 USD en 6 cuotas de 250 USD"*).`,
  ].join('\n');
}

export function extractLoanQueryFromText(rawMessage = '') {
  const text = String(rawMessage || '').trim();
  if (!text) return null;

  const currency = /\b(usd|u\$s|d[oó]lar(?:es)?)\b/i.test(text) ? 'USD' : 'ARS';

  // Patrón natural directo: "1000 USD en 6 cuotas de 250 USD"
  const compactMatch = text.match(
    /(\d+(?:[.,]\d+)*)\s*(?:usd|u\$s|d[oó]lares?|pesos|\$)?\s*(?:en|,|y|a\s+devolver\s+en|devolver\s+en)?\s*(\d+)\s*(?:cuotas?|pagos?|mes(?:es)?)\s*(?:mensuales?\s*)?(?:de|por|a\s+raz[oó]n\s+de|cuota\s*de)\s*(?:usd|u\$s|\$)?\s*(\d+(?:[.,]\d+)*)/i
  );
  if (compactMatch) {
    return {
      kind: 'loan_installments',
      currency,
      montoEntregado: compactMatch[1],
      cantidadCuotas: compactMatch[2],
      montoCuota: compactMatch[3],
    };
  }

  const cuotasMatch =
    text.match(/cantidad[_\s]*cuotas\s*[:=]?\s*(\d+)/i) ||
    text.match(/\b(\d+)\s*(?:cuotas?|pagos?|mes(?:es)?)\b/i) ||
    text.match(/\bcuotas?\s*[:=]\s*(\d+)/i);

  const montoCuotaMatch =
    text.match(/monto[_\s]*cuota\s*[:=]?\s*(?:usd|u\$s|\$)?\s*(\d+(?:[.,]\d+)*)/i) ||
    text.match(/(?:cada\s+cuota|valor(?:\s+de\s+cada)?\s+cuota|cuotas?\s+(?:mensuales?\s+)?(?:de|por))\s*[:=]?\s*(?:usd|u\$s|\$)?\s*(\d+(?:[.,]\d+)*)/i);

  const montoEntregadoMatch =
    text.match(/monto[_\s]*entregado\s*[:=]?\s*(?:usd|u\$s|\$)?\s*(\d+(?:[.,]\d+)*)/i) ||
    text.match(/(?:prest[eéo]|prestar|entregu[eé]|entrego|entregar|doy|dar|capital|monto(?!\s*cuota)(?:\s+(?:inicial|a\s+prestar))?|pr[eé]stamo(?:\s+de)?)\s*[:=]?\s*(?:usd|u\$s|\$)?\s*(\d+(?:[.,]\d+)*)/i) ||
    text.match(/(?:usd|u\$s|\$)\s*(\d+(?:[.,]\d+)*)/i) ||
    text.match(/\b(\d+(?:[.,]\d+)*)\s*(?:usd|u\$s|d[oó]lares?|pesos)\b/i) ||
    text.match(/\b(\d+(?:[.,]\d+)*)\s*(?:en|,|y)\s*\d+\s*(?:cuotas?|pagos?|mes(?:es)?)\b/i);

  if (montoEntregadoMatch && cuotasMatch && montoCuotaMatch) {
    return {
      kind: 'loan_installments',
      currency,
      montoEntregado: montoEntregadoMatch[1],
      cantidadCuotas: cuotasMatch[1],
      montoCuota: montoCuotaMatch[1],
    };
  }

  // Modo inverso secundario: monto + cantidad de cuotas + % mensual (o TNA explícita)
  const pctMatch = text.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if (montoEntregadoMatch && cuotasMatch && pctMatch && !/d[ií]as?\b/i.test(text)) {
    const rawPct = parseFinanceNumber(pctMatch[1]);
    const isAnnualOnly = /\b(?:tna|tasa\s+nominal|anual)\b/i.test(text) && !/\bmensual\b/i.test(text);
    const monthlyRatePct =
      rawPct !== null && isAnnualOnly ? rawPct / 12 : pctMatch[1];
    return {
      kind: 'loan_inverse',
      currency,
      montoEntregado: montoEntregadoMatch[1],
      cantidadCuotas: cuotasMatch[1],
      monthlyRatePct,
    };
  }

  return null;
}

export function isDirectTnaCalculationOrExample(rawMessage = '') {
  const lower = String(rawMessage || '').trim().toLowerCase();
  if (!lower) return false;
  const parsedLoan = extractLoanQueryFromText(rawMessage);
  if (parsedLoan) {
    return true;
  }
  if (/\b(contrato|mutuo|cl[aá]usula|redacci[oó]n|firmar|firma|pagar|pago|stripe|word|docx|pdf|cuenta|admin|usuario|suscripci[oó]n)\b/i.test(lower)) {
    return false;
  }
  return Boolean(buildLocalTnaFallbackReply(rawMessage));
}

/**
 * Respaldo determinístico local para preguntas sobre cuotas, interés compensatorio mensual y TNA/TEA/TEM.
 */
export function buildLocalTnaFallbackReply(rawMessage = '') {
  const text = String(rawMessage || '').trim();
  const lower = text.toLowerCase();

  // 1. Nuevo flujo principal simple de 3 datos (o modo inverso secundario)
  const loanQuery = extractLoanQueryFromText(text);
  if (loanQuery) {
    if (loanQuery.kind === 'loan_installments') {
      const res = calculateLoanRatesFromInstallments(loanQuery);
      return res.ok ? formatCalculationExchange(res, loanQuery.currency).assistantReply : res.error;
    }
    const res = calculateInstallmentFromMonthlyRate(loanQuery);
    return res.ok ? formatCalculationExchange(res, loanQuery.currency).assistantReply : res.error;
  }

  const isTnaTopic = /\b(tna|tea|tem|tasa\s+nominal|tasa\s+efectiva|tasa\s+de\s+inter[eé]s|plazo\s+fijo|inter[eé]s|intereses|compensatorio|cuota|cuotas|capital|inversi[oó]n|rendimiento|rinde)\b/i.test(lower);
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

  if (/\b(plazo\s*fijo|inversi[oó]n|tea|tem|rinde|rendimiento)\b/i.test(lower)) {
    return buildPlazoFijoExampleReply();
  }

  if (/\b(ejemplo)\b/i.test(lower)) {
    const sampleLoan = calculateLoanRatesFromInstallments({
      montoEntregado: 1000,
      cantidadCuotas: 6,
      montoCuota: 250,
    });
    return formatCalculationExchange(sampleLoan, 'USD').assistantReply;
  }

  return [
    `Para calcular el **interés compensatorio mensual** y la **TNA** de forma simple, escribime solo **3 datos**:`,
    ``,
    `1. **Cuánto dinero entregás** *(ej.: 1.000 USD)*`,
    `2. **En cuántas cuotas se devuelve** *(ej.: 6 cuotas)*`,
    `3. **Valor de cada cuota** *(ej.: 250 USD)*`,
    ``,
    `Escribime por ejemplo: *"Presté 1000 USD en 6 cuotas de 250 USD"* y te devuelvo las tasas listas en lenguaje simple.`,
  ].join('\n');
}
