import { Router } from 'express';
import { GoogleGenAI } from '@google/genai';
import { buildLocalTnaFallbackReply, isDirectTnaCalculationOrExample } from '../../src/lib/tnaCalculator.js';

const router = Router();

const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
const GEMINI_TIMEOUT_MS = 8500;
const GROQ_TIMEOUT_MS = 8000;
export const MAX_CHAT_QUERIES_PER_CLIENT = 10;
const CHAT_QUOTA_WINDOW_MS = 24 * 60 * 60 * 1000;

export const SUPPORT_EMAIL = 'Admin@micontratos.com';

const LIMIT_REACHED_MESSAGE =
  `Alcanzaste el tope máximo de ${MAX_CHAT_QUERIES_PER_CLIENT} consultas por cliente en el asistente virtual. ` +
  `Por cualquier inconveniente o gestión administrativa, comunicate por correo a **${SUPPORT_EMAIL}**.`;

const SYSTEM_PROMPT = `Sos el asistente virtual exclusivo de soporte de uso y cálculo de TNA de la plataforma **micontratos.com** (Argentina).

REGLA PRINCIPAL Y ESTRICTA DE ALCANCE:
- Respondé ÚNICAMENTE preguntas sobre:
  1) El funcionamiento específico de la aplicación **micontratos.com** (cómo usarla paso a paso, sus herramientas, formatos, cuenta, pagos, suscripción y firma electrónica).
  2) Explicación y cálculo de **TNA (Tasa Nominal Anual)**, **TEA (Tasa Efectiva Anual)**, **TEM (Tasa Efectiva Mensual)**, interés generado en dinero y ejemplos prácticos con inversiones, plazos fijos en Argentina o contratos de mutuo oneroso.
- NO respondas preguntas ajenas a estos dos puntos (otros temas generales, programación, redacción de contratos personalizados fuera del sistema, asesoramiento legal particular sobre casos judiciales o conflictos concretos, ni ningún otro tema externo).
- Si el usuario pregunta algo fuera de este alcance, o plantea cualquier problema administrativo, de cobros, facturas, reembolsos, recuperación de acceso/contraseña o soporte técnico puntual, respondé amablemente que solo asistís con el uso de la plataforma y cálculos de TNA/intereses, y que para resolver problemas administrativos debe comunicarse por email a **${SUPPORT_EMAIL}**.

CÓMO FUNCIONA ESPECÍFICAMENTE MICONTRATOS.COM:
1. **Generar un contrato**: el usuario entra a "Crear contrato" (/crear), elige la categoría (Inmobiliario, Laboral, Comercial o Civil), selecciona el modelo, indica su provincia/jurisdicción (cubre las 24 jurisdicciones de Argentina) y completa el formulario guiado paso a paso.
2. **Modelos disponibles actualmente en la plataforma**:
   - Locación de Inmueble (Vivienda)
   - Locación Comercial
   - Locación Temporaria Turística
   - Locación de Servicios Profesionales
   - Convenio de Confidencialidad (NDA)
   - Contrato de Mutuo Oneroso
3. **Vista previa y cuenta**: al finalizar el formulario se genera una vista previa protegida (con desenfoque hasta desbloquear). Para pagar y descargar hay que iniciar sesión o crear una cuenta con correo electrónico y contraseña en /login (los contratos creados antes de registrarse se vinculan automáticamente a la cuenta).
4. **Pagos y planes vía Stripe**: se paga de forma segura con tarjeta de crédito o débito por **Stripe** en dos modalidades: **Pago Único por documento** (habilita ese contrato específico) o **Suscripción mensual Plan Pro** (habilita descargas ilimitadas mientras esté activa). El usuario puede gestionar su facturación o dar de baja su suscripción desde **Mi cuenta** (/mi-cuenta). No inventes precios: indicá que el valor vigente se muestra antes de pagar dentro de la app.
5. **Descarga y firma electrónica**: una vez desbloqueado el documento desde /mis-contratos o /mi-cuenta, el usuario puede descargarlo en **Word (.docx editable)** o **PDF oficial para imprimir**, y utilizar la **firma electrónica** (Parte A y Parte B, con DNI, aceptación de términos, fecha/hora, IP y hash SHA-256). El envío automático de contratos por email estará disponible próximamente.
6. **Legales**: los Términos y Condiciones (/terminos) y la Política de Privacidad (/privacidad) se encuentran en el pie de página del sitio.

CÁLCULO DE TNA, INTERÉS, TEA Y TEM (CONVENCIÓN BASE 365 DÍAS):
- **Qué es la TNA**: expresa cuánto interés se genera en un año sin incorporar capitalización de intereses (interés simple).
- **1. Fórmula para calcular la TNA desde la tasa de un período**:
  \`TNA = i * (365 / n) * 100\` (donde \`i\` es la tasa del período en decimal y \`n\` los días del período; ejemplo: 3% cada 30 días -> \`0,03 * (365 / 30) * 100 = 36,5%\`).
- **2. Fórmula para calcular cuánto dinero genera una TNA**:
  \`Interés = Capital * (TNA / 100) * (n / 365)\` (ejemplo: $1.000.000 a TNA 36,5% durante 30 días -> \`1.000.000 * 0,365 * (30 / 365) = $30.000\` de interés).
- **3. Diferencia entre TNA, TEA y TEM**:
  - **TNA**: tasa nominal anual (sin capitalización).
  - **TEA**: tasa efectiva anual (contempla capitalización de intereses: \`TEA = ((1 + i)^(365 / n) - 1) * 100\`).
  - **TEM**: tasa efectiva mensual (para 30 días).
- Cuando te pidan un ejemplo práctico con una inversión o plazo fijo en Argentina, mostrá el cálculo paso a paso en pesos argentinos y mencioná también que en la ventana del chat está disponible la herramienta **Calcular TNA / Interés**.

ESTILO:
- Respondé siempre en español de Argentina (voseo), de manera breve, clara y amable.
- Recordá derivar cualquier problema administrativo o caso no contemplado a **${SUPPORT_EMAIL}**.`;

// Almacén en memoria del cupo por cliente (ventana de 24 h)
const clientQuotaStore = new Map();

export function getClientQuotaKey(req) {
  if (req.user?.id) {
    return `user:${req.user.id}`;
  }
  const ip = req.headers?.['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
  return `anon:${ip}`;
}

export function getClientQuotaStatus(req) {
  if (req.user?.role === 'admin') {
    return { used: 0, remaining: MAX_CHAT_QUERIES_PER_CLIENT, limit: MAX_CHAT_QUERIES_PER_CLIENT, isAdmin: true };
  }
  const key = getClientQuotaKey(req);
  const now = Date.now();
  const entry = clientQuotaStore.get(key);
  if (!entry || entry.expiresAt <= now) {
    return { used: 0, remaining: MAX_CHAT_QUERIES_PER_CLIENT, limit: MAX_CHAT_QUERIES_PER_CLIENT, isAdmin: false };
  }
  const remaining = Math.max(0, MAX_CHAT_QUERIES_PER_CLIENT - entry.count);
  return { used: entry.count, remaining, limit: MAX_CHAT_QUERIES_PER_CLIENT, isAdmin: false };
}

export function consumeClientQuota(req, delta = 1) {
  if (req.user?.role === 'admin') {
    return getClientQuotaStatus(req);
  }
  const key = getClientQuotaKey(req);
  const now = Date.now();
  let entry = clientQuotaStore.get(key);
  if (!entry || entry.expiresAt <= now) {
    entry = { count: 0, expiresAt: now + CHAT_QUOTA_WINDOW_MS };
    if (clientQuotaStore.size > 5000) {
      for (const [k, v] of clientQuotaStore) {
        if (v.expiresAt <= now) clientQuotaStore.delete(k);
      }
    }
  }
  entry.count = Math.max(0, entry.count + delta);
  clientQuotaStore.set(key, entry);
  const remaining = Math.max(0, MAX_CHAT_QUERIES_PER_CLIENT - entry.count);
  return { used: entry.count, remaining, limit: MAX_CHAT_QUERIES_PER_CLIENT, isAdmin: false };
}

export function resetChatQuotaStore() {
  clientQuotaStore.clear();
}

let cachedClient = null;
let cachedApiKey = '';

function getGeminiClient(apiKey) {
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

export function normalizeMessages(rawMessages) {
  if (!Array.isArray(rawMessages)) return [];
  const cleaned = rawMessages
    .filter((m) => m && typeof m.content === 'string' && m.content.trim().length > 0)
    .slice(-20)
    .map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      text: m.content.trim(),
    }));

  const firstUserIdx = cleaned.findIndex((m) => m.role === 'user');
  if (firstUserIdx === -1) return [];
  const trimmed = cleaned.slice(firstUserIdx);

  const merged = [];
  for (const msg of trimmed) {
    const prev = merged[merged.length - 1];
    if (prev && prev.role === msg.role) {
      prev.text = `${prev.text}\n${msg.text}`;
    } else {
      merged.push({ ...msg });
    }
  }
  return merged;
}

export function toInteractionSteps(normalizedMessages) {
  return normalizedMessages.map((m) => ({
    type: m.role === 'assistant' ? 'model_output' : 'user_input',
    content: [{ type: 'text', text: m.text }],
  }));
}

function extractGeminiReplyText(interaction) {
  if (typeof interaction?.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const modelSteps = (interaction?.steps || []).filter((s) => s?.type === 'model_output');
  const lastStep = modelSteps[modelSteps.length - 1];
  const parts = (lastStep?.content || [])
    .filter((c) => c?.type === 'text' && typeof c.text === 'string')
    .map((c) => c.text.trim())
    .filter(Boolean);
  return parts.join('\n').trim();
}

function withTimeout(promise, ms, message) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

async function generateWithGemini(apiKey, normalizedMessages) {
  const ai = getGeminiClient(apiKey);
  const model = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;

  const interaction = await withTimeout(
    ai.interactions.create(
      {
        model,
        system_instruction: SYSTEM_PROMPT,
        input: toInteractionSteps(normalizedMessages),
        store: false,
        generation_config: {
          thinking_level: 'minimal',
          max_output_tokens: 700,
        },
      },
      {
        timeout_ms: GEMINI_TIMEOUT_MS,
        retries: { strategy: 'none' },
      }
    ),
    GEMINI_TIMEOUT_MS + 500,
    `Gemini timeout (${GEMINI_TIMEOUT_MS}ms)`
  );

  return extractGeminiReplyText(interaction);
}

async function generateWithGroqFallback(apiKey, normalizedMessages) {
  const payload = {
    model: 'llama-3.3-70b-versatile',
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      ...normalizedMessages.map((m) => ({ role: m.role, content: m.text })),
    ],
    temperature: 0.7,
    max_tokens: 500,
  };

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(GROQ_TIMEOUT_MS),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Groq HTTP ${response.status}: ${errorText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content?.trim() || '';
}

function sendAssistantReply(req, res, content, { consumeQuota = true } = {}) {
  const quota = consumeQuota ? consumeClientQuota(req, 1) : getClientQuotaStatus(req);
  return res.json({
    role: 'assistant',
    content,
    used: quota.used,
    remaining: quota.remaining,
    limit: quota.limit,
    limit_reached: !quota.isAdmin && quota.remaining <= 0,
  });
}

export function buildLocalAppSupportFallbackReply(rawMessage = '') {
  const text = String(rawMessage || '').trim().toLowerCase();
  if (!text) return null;

  if (/^(hola|buenas|buen\s+d[ií]a|buenas\s+tardes|buenas\s+noches|hey|saludos)[!.\s]*$/i.test(text)) {
    return `¡Hola! 👋 Soy el asistente de **micontratos.com**. Podés consultarme cómo crear, pagar, descargar o firmar contratos, o usar la calculadora de **TNA / Interés** acá abajo. Por temas administrativos, escribí a **${SUPPORT_EMAIL}**.`;
  }

  const sections = [];

  if (/\b(crear|funciona|usar|modelo|contrato|alquiler|locaci[oó]n|nda|mutuo|servicio|provincia|jurisdicci[oó]n)\b/i.test(text)) {
    sections.push(
      `Para generar un documento en **micontratos.com** entrá a **Crear contrato** (/crear), elegí categoría (Inmobiliario, Laboral, Comercial o Civil), seleccioná el modelo y la provincia (cubre las 24 jurisdicciones de Argentina) y completá el formulario guiado paso a paso.`
    );
  }

  if (/\b(pagar|pago|precio|costo|plan|pro|suscrip|cancelar|baja|stripe|tarjeta)\b/i.test(text)) {
    sections.push(
      `Podés abonar con tarjeta mediante **Stripe** en **Pago Único** (por contrato) o **Plan Pro mensual** (descargas ilimitadas). El valor vigente se muestra antes de pagar y podés gestionar o cancelar tu suscripción en **Mi cuenta** (/mi-cuenta).`
    );
  }

  if (/\b(descarg|word|docx|pdf|firm|firma|certificado|sha|email|correo|enviar)\b/i.test(text)) {
    sections.push(
      `Una vez desbloqueado el contrato desde **/mis-contratos** o **/mi-cuenta**, podés descargarlo en **Word (.docx editable)** o **PDF oficial**, y habilitar la **firma electrónica** (Parte A y Parte B con DNI, fecha/hora, IP y hash SHA-256). El envío automático por email estará disponible próximamente.`
    );
  }

  if (sections.length > 0) {
    return sections.join('\n\n');
  }

  return null;
}

router.get('/quota', (req, res) => {
  const status = getClientQuotaStatus(req);
  return res.json({
    used: status.used,
    remaining: status.remaining,
    limit: status.limit,
    limit_reached: !status.isAdmin && status.remaining <= 0,
    support_email: SUPPORT_EMAIL,
  });
});

router.post('/', async (req, res) => {
  try {
    const { messages = [] } = req.body || {};
    const normalized = normalizeMessages(messages);

    if (normalized.length === 0) {
      return sendAssistantReply(
        req,
        res,
        `¡Hola! 👋 Soy el asistente de micontratos.com. Puedo ayudarte con dudas sobre el funcionamiento de la plataforma y también calcular TNA, TEA, TEM e intereses. Por temas administrativos, escribí a **${SUPPORT_EMAIL}**.`,
        { consumeQuota: false }
      );
    }

    const quotaBefore = getClientQuotaStatus(req);
    const userTurnCount = normalized.filter((m) => m.role === 'user').length;
    if (!quotaBefore.isAdmin && (quotaBefore.remaining <= 0 || userTurnCount > MAX_CHAT_QUERIES_PER_CLIENT)) {
      return res.json({
        role: 'assistant',
        content: LIMIT_REACHED_MESSAGE,
        used: MAX_CHAT_QUERIES_PER_CLIENT,
        remaining: 0,
        limit: MAX_CHAT_QUERIES_PER_CLIENT,
        limit_reached: true,
      });
    }

    const lastUserMessage = [...normalized].reverse().find((m) => m.role === 'user')?.text || '';

    // Vía rápida determinística para cálculos puntuales y el ejemplo práctico de plazo fijo/TNA/TEA/TEM
    if (isDirectTnaCalculationOrExample(lastUserMessage)) {
      const instantReply = buildLocalTnaFallbackReply(lastUserMessage);
      if (instantReply) {
        return sendAssistantReply(req, res, instantReply);
      }
    }

    const geminiApiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
    const groqApiKey = (process.env.GROQ_API_KEY || '').trim();

    if (geminiApiKey) {
      try {
        const replyContent = await generateWithGemini(geminiApiKey, normalized);
        if (replyContent) {
          return sendAssistantReply(req, res, replyContent);
        }
      } catch (geminiErr) {
        console.error('Gemini API Error:', geminiErr?.message || geminiErr);
      }
    }

    if (groqApiKey) {
      try {
        const replyContent = await generateWithGroqFallback(groqApiKey, normalized);
        if (replyContent) {
          return sendAssistantReply(req, res, replyContent);
        }
      } catch (groqErr) {
        console.error('Groq API Error:', groqErr?.message || groqErr);
      }
    }

    const localTnaReply = buildLocalTnaFallbackReply(lastUserMessage);
    if (localTnaReply) {
      return sendAssistantReply(req, res, localTnaReply);
    }

    const localAppReply = buildLocalAppSupportFallbackReply(lastUserMessage);
    if (localAppReply) {
      return sendAssistantReply(req, res, localAppReply);
    }

    return sendAssistantReply(
      req,
      res,
      `Solo respondo consultas sobre el funcionamiento de **micontratos.com** y cálculos de **TNA, TEA, TEM e intereses**. Para otras gestiones o consultas administrativas, escribí a **${SUPPORT_EMAIL}**.`,
      { consumeQuota: false }
    );
  } catch (error) {
    console.error('Error en /api/chat:', error);
    return res.status(500).json({
      role: 'assistant',
      content: `Ocurrió un error al procesar tu consulta. Para asistencia administrativa escribí a ${SUPPORT_EMAIL}.`,
    });
  }
});

export default router;
