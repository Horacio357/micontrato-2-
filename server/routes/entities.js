import { Router } from 'express';
import { prisma } from '../db.js';

const router = Router();

const MODEL_MAP = {
  GeneratedContract: prisma.generatedContract,
  ContractTemplate: prisma.contractTemplate,
  ContractSignature: prisma.contractSignature,
  ContractFeedback: prisma.contractFeedback,
  ContractGenerationError: prisma.contractGenerationError,
  LegalDocument: prisma.legalDocument,
  WaitlistEmail: prisma.waitlistEmail,
  User: prisma.user,
};

const ALLOWED_FIELDS = {
  GeneratedContract: [
    'id', 'created_by_id', 'template_id', 'template_name', 'category', 'province',
    'form_data', 'generated_text', 'status', 'payment_method', 'pdf_url', 'docx_url',
    'signature_status', 'signature_part_a', 'signature_part_b', 'signing_token_a',
    'signing_token_b', 'created_at', 'updated_at'
  ],
  ContractTemplate: [
    'id', 'name', 'slug', 'category', 'price', 'description', 'input_schema',
    'template_blocks', 'is_active', 'created_at', 'updated_at'
  ],
  ContractSignature: [
    'id', 'contract_id', 'signer_name', 'signer_email', 'signer_dni', 'party_role',
    'signature_image', 'signed_at', 'ip_address', 'user_agent', 'geolocation',
    'signature_hash', 'terms_accepted', 'declaration_accepted'
  ],
  ContractFeedback: [
    'id', 'contract_id', 'user_id', 'rating', 'comment', 'created_at'
  ],
  ContractGenerationError: [
    'id', 'user_id', 'template_id', 'error_message', 'form_data', 'created_at'
  ],
  LegalDocument: [
    'id', 'document_type', 'title', 'content', 'updated_at'
  ],
  WaitlistEmail: [
    'id', 'email', 'province', 'created_at'
  ],
  User: [
    'id', 'email', 'name', 'role', 'subscription_status',
    'stripe_customer_id', 'stripe_subscription_id', 'subscription_expires_at',
    'created_at', 'updated_at'
  ]
};

// Campos de GeneratedContract que un usuario común NUNCA puede escribir directamente
// (el estado de pago y las firmas sólo se modifican desde /api/functions).
const PROTECTED_CONTRACT_FIELDS = [
  'id', 'created_by_id', 'status', 'payment_method', 'signature_status',
  'signature_part_a', 'signature_part_b', 'signing_token_a', 'signing_token_b',
  'created_at', 'updated_at',
];

// Entidades públicas de sólo lectura
const PUBLIC_READ = ['ContractTemplate', 'LegalDocument'];
// Entidades que sólo puede leer/listar un administrador
const ADMIN_READ_ONLY = ['User', 'WaitlistEmail', 'ContractGenerationError', 'ContractFeedback'];
// Entidades que sólo puede escribir un administrador
const ADMIN_WRITE_ONLY = ['User', 'ContractTemplate', 'LegalDocument', 'ContractSignature'];
// Entidades que cualquier visitante puede crear
const PUBLIC_CREATE = ['GeneratedContract', 'WaitlistEmail'];

const isAdmin = (req) => req.user?.role === 'admin';
const isGuestOwner = (createdById) =>
  !createdById || createdById === 'guest' || String(createdById).startsWith('guest_');

function canAccessContract(req, contract) {
  if (!contract) return false;
  if (isAdmin(req)) return true;
  const token = req.query?.token || req.headers?.['x-signing-token'];
  if (token && (contract.signing_token_a === token || contract.signing_token_b === token)) return true;
  if (isGuestOwner(contract.created_by_id)) return true;
  return !!req.user && contract.created_by_id === req.user.id;
}

function getModel(entityName) {
  const model = MODEL_MAP[entityName];
  if (!model) {
    const err = new Error(`Entidad "${entityName}" no válida`);
    err.status = 400;
    throw err;
  }
  return model;
}

function sanitizePayload(entityName, rawPayload = {}) {
  const allowed = ALLOWED_FIELDS[entityName];
  if (!allowed) return {};
  const clean = {};
  if (entityName === 'LegalDocument') {
    if (rawPayload.key && !rawPayload.document_type) {
      rawPayload.document_type = rawPayload.key;
    }
  }
  for (const key of Object.keys(rawPayload || {})) {
    if (allowed.includes(key)) {
      clean[key] = rawPayload[key];
    }
  }
  return clean;
}

function stripProtectedContractFields(payload) {
  for (const key of PROTECTED_CONTRACT_FIELDS) delete payload[key];
  return payload;
}

async function prepareContractTemplatePayload(rawPayload, payload, existing = null) {
  if (payload.slug !== undefined) {
    const cleanSlug = String(payload.slug || '')
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '')
      .slice(0, 80);
    if (!cleanSlug) {
      const err = new Error('El slug de la plantilla es obligatorio');
      err.status = 400;
      throw err;
    }
    const conflict = await prisma.contractTemplate.findUnique({ where: { slug: cleanSlug } });
    if (conflict && (!existing || conflict.id !== existing.id)) {
      const err = new Error(`Ya existe una plantilla con el slug "${cleanSlug}"`);
      err.status = 400;
      throw err;
    }
    payload.slug = cleanSlug;
  }

  if (payload.price !== undefined) {
    const parsedPrice = Number(payload.price);
    payload.price = Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : (existing?.price ?? 4990);
  }

  const hasSchemaMeta =
    'form_steps' in rawPayload ||
    'when_to_use' in rawPayload ||
    'estimated_time' in rawPayload ||
    'available_provinces' in rawPayload ||
    'input_schema' in rawPayload;

  if (hasSchemaMeta) {
    const prevSchema = existing?.input_schema && typeof existing.input_schema === 'object' ? existing.input_schema : {};
    const incomingSchema = rawPayload.input_schema && typeof rawPayload.input_schema === 'object' ? rawPayload.input_schema : {};
    const nextSchema = { ...prevSchema, ...incomingSchema };

    if ('form_steps' in rawPayload) {
      nextSchema.steps = Array.isArray(rawPayload.form_steps) ? rawPayload.form_steps : [];
    }
    if ('when_to_use' in rawPayload) {
      nextSchema.when_to_use = String(rawPayload.when_to_use || '');
    }
    if ('estimated_time' in rawPayload) {
      const parsedTime = Number(rawPayload.estimated_time);
      nextSchema.estimated_time = Number.isFinite(parsedTime) && parsedTime > 0 ? parsedTime : null;
    }
    if ('available_provinces' in rawPayload) {
      nextSchema.available_provinces = Array.isArray(rawPayload.available_provinces) ? rawPayload.available_provinces : [];
    }
    payload.input_schema = nextSchema;
  }

  if ('template_text' in rawPayload || 'template_blocks' in rawPayload) {
    const prevBlocks = existing?.template_blocks && typeof existing.template_blocks === 'object' ? existing.template_blocks : {};
    const incomingBlocks = rawPayload.template_blocks && typeof rawPayload.template_blocks === 'object' ? rawPayload.template_blocks : {};
    const nextBlocks = { ...prevBlocks, ...incomingBlocks };
    if ('template_text' in rawPayload) {
      nextBlocks.text = String(rawPayload.template_text || '');
    }
    payload.template_blocks = nextBlocks;
  }

  return payload;
}

function formatEntityOutput(entityName, item) {
  if (!item) return item;
  if (entityName === 'User') {
    const { password: _, ...safeUser } = item;
    return safeUser;
  }
  if (entityName === 'LegalDocument') {
    return {
      ...item,
      key: item.document_type || item.key,
      document_type: item.document_type || item.key,
    };
  }
  if (entityName === 'ContractTemplate') {
    const schema = item.input_schema && typeof item.input_schema === 'object' ? item.input_schema : {};
    const blocks = item.template_blocks && typeof item.template_blocks === 'object' ? item.template_blocks : {};
    return {
      ...item,
      when_to_use: schema.when_to_use ?? item.when_to_use ?? '',
      estimated_time: schema.estimated_time ?? item.estimated_time ?? null,
      available_provinces: Array.isArray(schema.available_provinces)
        ? schema.available_provinces
        : (Array.isArray(item.available_provinces) ? item.available_provinces : undefined),
      form_steps: Array.isArray(schema.steps)
        ? schema.steps
        : (Array.isArray(item.form_steps) ? item.form_steps : []),
      template_text: typeof blocks.text === 'string'
        ? blocks.text
        : (typeof item.template_text === 'string' ? item.template_text : ''),
    };
  }
  return item;
}

function checkAccess(req, entityName, method) {
  if (!MODEL_MAP[entityName]) return true; // getModel devolverá 400
  if (isAdmin(req)) return true;
  const user = req.user;

  if (method === 'GET' || method === 'POST_FILTER') {
    if (PUBLIC_READ.includes(entityName)) return true;
    if (ADMIN_READ_ONLY.includes(entityName)) return false;
    if (entityName === 'GeneratedContract') return true; // filtrado por dueño más abajo
    return !!user;
  }

  if (method === 'POST') {
    if (PUBLIC_CREATE.includes(entityName)) return true;
    if (!user) return false;
    return !ADMIN_WRITE_ONLY.includes(entityName);
  }

  if (method === 'PUT') {
    if (entityName === 'GeneratedContract') return true; // validado por dueño más abajo
    return false;
  }

  if (method === 'DELETE') {
    return entityName === 'GeneratedContract' && !!user;
  }

  return false;
}

function buildOrderBy(sort) {
  if (!sort) return undefined;
  const field = sort.startsWith('-') ? sort.slice(1) : sort;
  const direction = sort.startsWith('-') ? 'desc' : 'asc';
  const mappedField = field === 'created_date' ? 'created_at' : field;
  return { [mappedField]: direction };
}

function parseTake(limit) {
  const n = parseInt(limit, 10);
  return Number.isFinite(n) && n > 0 ? Math.min(n, 500) : undefined;
}

async function filterSignaturesForUser(req, criteria) {
  // Un usuario común sólo puede ver las firmas de un contrato propio
  if (!criteria.contract_id) return null;
  const contract = await prisma.generatedContract.findUnique({ where: { id: criteria.contract_id } });
  if (!canAccessContract(req, contract)) return null;
  return { contract_id: criteria.contract_id };
}

// List
router.get('/:entity', async (req, res) => {
  try {
    const entityName = req.params.entity;
    if (!checkAccess(req, entityName, 'GET')) {
      return res.status(403).json({ error: 'Acceso denegado' });
    }
    const model = getModel(entityName);
    const where = {};

    if (entityName === 'GeneratedContract' && !isAdmin(req)) {
      if (!req.user) return res.json([]);
      where.created_by_id = req.user.id;
    }
    if (entityName === 'ContractSignature' && !isAdmin(req)) {
      return res.status(403).json({ error: 'Acceso denegado' });
    }

    let items = await model.findMany({ where, orderBy: buildOrderBy(req.query.sort), take: parseTake(req.query.limit) });
    items = items.map((it) => formatEntityOutput(entityName, it));
    res.json(items);
  } catch (error) {
    console.error(`Error list ${req.params.entity}:`, error);
    res.status(error.status || 500).json({ error: error.message });
  }
});

// Filter
router.post('/:entity/filter', async (req, res) => {
  try {
    const entityName = req.params.entity;
    if (!checkAccess(req, entityName, 'POST_FILTER')) {
      return res.status(403).json({ error: 'Acceso denegado' });
    }
    const model = getModel(entityName);
    const { criteria = {}, sort, limit } = req.body || {};
    let where = sanitizePayload(entityName, criteria);

    if (entityName === 'GeneratedContract' && !isAdmin(req)) {
      // Búsqueda puntual por ID: se permite si es del usuario o es un contrato de invitado
      if (where.id) {
        const item = await model.findUnique({ where: { id: where.id } });
        return res.json(canAccessContract(req, item) ? [formatEntityOutput(entityName, item)] : []);
      }
      if (!req.user) return res.json([]);
      where.created_by_id = req.user.id;
    }

    if (entityName === 'ContractSignature' && !isAdmin(req)) {
      where = await filterSignaturesForUser(req, where);
      if (!where) return res.json([]);
    }

    let items = await model.findMany({ where, orderBy: buildOrderBy(sort), take: parseTake(limit) });
    items = items.map((it) => formatEntityOutput(entityName, it));
    res.json(items);
  } catch (error) {
    console.error(`Error filter ${req.params.entity}:`, error);
    res.status(error.status || 500).json({ error: error.message });
  }
});

// Get single
router.get('/:entity/:id', async (req, res) => {
  try {
    const entityName = req.params.entity;
    if (!checkAccess(req, entityName, 'GET')) {
      return res.status(403).json({ error: 'Acceso denegado' });
    }
    const model = getModel(entityName);
    const item = await model.findUnique({ where: { id: req.params.id } });
    if (!item) {
      return res.status(404).json({ error: 'Item no encontrado' });
    }
    if (entityName === 'GeneratedContract' && !canAccessContract(req, item)) {
      return res.status(403).json({ error: 'Acceso denegado' });
    }
    if (entityName === 'ContractSignature' && !isAdmin(req)) {
      const contract = await prisma.generatedContract.findUnique({ where: { id: item.contract_id } });
      if (!canAccessContract(req, contract)) return res.status(403).json({ error: 'Acceso denegado' });
    }
    res.json(formatEntityOutput(entityName, item));
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message });
  }
});

// Create
router.post('/:entity', async (req, res) => {
  try {
    const entityName = req.params.entity;
    if (!checkAccess(req, entityName, 'POST')) {
      return res.status(403).json({ error: 'Acceso denegado' });
    }
    const model = getModel(entityName);
    const payload = sanitizePayload(entityName, req.body);

    if (entityName === 'GeneratedContract') {
      if (!isAdmin(req)) stripProtectedContractFields(payload);
      payload.created_by_id = req.user ? req.user.id : `guest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      if (!payload.status) payload.status = 'pending_payment';
      if (!payload.signing_token_a) {
        payload.signing_token_a = `sigA_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      }
      if (!payload.signing_token_b) {
        payload.signing_token_b = `sigB_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      }
      if (typeof payload.form_data === 'string') {
        try {
          payload.form_data = JSON.parse(payload.form_data);
        } catch (_) {
          payload.form_data = {};
        }
      }
      if (!payload.form_data) payload.form_data = {};
    } else if (!isAdmin(req)) {
      delete payload.id;
      if (entityName === 'ContractFeedback' && req.user) payload.user_id = req.user.id;
    }

    if (entityName === 'ContractTemplate') {
      await prepareContractTemplatePayload(req.body || {}, payload, null);
      if (payload.is_active === undefined) payload.is_active = true;
    }

    const created = await model.create({ data: payload });
    res.json(formatEntityOutput(entityName, created));
  } catch (error) {
    console.error(`Error al crear entidad ${req.params.entity}:`, error);
    res.status(error.status || 500).json({ error: error.message || 'Error al guardar en la base de datos' });
  }
});

// Update
router.put('/:entity/:id', async (req, res) => {
  try {
    const entityName = req.params.entity;
    if (!checkAccess(req, entityName, 'PUT')) {
      return res.status(403).json({ error: 'Acceso denegado' });
    }
    const model = getModel(entityName);
    const payload = sanitizePayload(entityName, req.body);

    if (entityName === 'GeneratedContract' && !isAdmin(req)) {
      const existing = await model.findUnique({ where: { id: req.params.id } });
      if (!existing) return res.status(404).json({ error: 'Item no encontrado' });
      if (!canAccessContract(req, existing)) {
        return res.status(403).json({ error: 'Acceso denegado' });
      }
      stripProtectedContractFields(payload);
    }

    if (entityName === 'ContractTemplate') {
      const existing = await model.findUnique({ where: { id: req.params.id } });
      if (!existing) return res.status(404).json({ error: 'Plantilla no encontrada' });
      await prepareContractTemplatePayload(req.body || {}, payload, existing);
    }

    if (entityName === 'User' && req.params.id === req.user?.id && payload.role && payload.role !== 'admin') {
      return res.status(400).json({ error: 'No podés quitarte el rol de administrador a vos mismo.' });
    }

    delete payload.id;

    const updated = await model.update({
      where: { id: req.params.id },
      data: payload,
    });
    if (!updated) return res.status(404).json({ error: 'Item no encontrado' });
    res.json(formatEntityOutput(entityName, updated));
  } catch (error) {
    console.error(`Error update ${req.params.entity}:`, error);
    res.status(error.status || 500).json({ error: error.message });
  }
});

// Delete
router.delete('/:entity/:id', async (req, res) => {
  try {
    const entityName = req.params.entity;
    if (!checkAccess(req, entityName, 'DELETE')) {
      return res.status(403).json({ error: 'Acceso denegado' });
    }
    const model = getModel(entityName);

    if (entityName === 'GeneratedContract' && !isAdmin(req)) {
      const existing = await model.findUnique({ where: { id: req.params.id } });
      if (!existing || existing.created_by_id !== req.user.id) {
        return res.status(403).json({ error: 'Acceso denegado' });
      }
    }
    await model.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message });
  }
});

export default router;
