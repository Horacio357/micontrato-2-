import { buildLocalTnaFallbackReply } from '@/lib/tnaCalculator';

const API_BASE = '/api';

function getToken() {
  try {
    return localStorage.getItem('base44_token') || localStorage.getItem('token') || '';
  } catch {
    return '';
  }
}

async function request(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), options.timeout || 15000);

  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
      signal: options.signal || controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new Error(errorBody.error || `HTTP ${response.status}: ${response.statusText}`);
    }

    return response.json();
  } catch (err) {
    clearTimeout(timeoutId);
    throw err;
  }
}

const createEntityClient = (entityName) => ({
  list: async (sort, limit) => {
    const query = new URLSearchParams();
    if (sort) query.append('sort', sort);
    if (limit) query.append('limit', limit);
    return request(`/entities/${entityName}?${query.toString()}`);
  },
  filter: async (criteria = {}, sort, limit) => {
    return request(`/entities/${entityName}/filter`, {
      method: 'POST',
      body: JSON.stringify({ criteria, sort, limit }),
    });
  },
  get: async (id) => {
    return request(`/entities/${entityName}/${id}`);
  },
  create: async (payload) => {
    return request(`/entities/${entityName}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  update: async (id, payload) => {
    return request(`/entities/${entityName}/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  delete: async (id) => {
    return request(`/entities/${entityName}/${id}`, {
      method: 'DELETE',
    });
  },
});

export const base44 = {
  auth: {
    me: async () => {
      try {
        return await request('/auth/me');
      } catch {
        return null;
      }
    },
    login: async (email, password, claimContractId) => {
      const data = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, claimContractId }),
      });
      if (data.token) {
        localStorage.setItem('base44_token', data.token);
      }
      return data.user;
    },
    register: async (email, password, name, claimContractId) => {
      const data = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, name, claimContractId }),
      });
      if (data.token) {
        localStorage.setItem('base44_token', data.token);
      }
      return data.user;
    },
    logout: async (redirectTo = '/login') => {
      localStorage.removeItem('base44_token');
      localStorage.removeItem('token');
      if (typeof window !== 'undefined' && redirectTo) {
        window.location.href = redirectTo;
      }
    },
    createAdminUser: async (payload) => {
      return request('/auth/admin/users', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    redirectToLogin: () => {
      window.location.href = '/login';
    },
  },
  entities: new Proxy({}, {
    get: (target, entityName) => createEntityClient(entityName),
  }),
  functions: {
    invoke: async (functionName, payload) => {
      const data = await request(`/functions/${functionName}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return { data };
    },
  },
  integrations: {
    Core: {
      UploadFile: async ({ file }) => {
        const formData = new FormData();
        formData.append('file', file);
        const token = getToken();
        const response = await fetch(`${API_BASE}/upload`, {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body: formData,
        });
        if (!response.ok) {
          throw new Error('Error al subir archivo');
        }
        return response.json();
      },
    },
  },
  agents: {
    listeners: new Set(),
    getQuota: async () => {
      return request('/chat/quota');
    },
    createConversation: async () => {
      return {
        id: 'conv-' + Date.now(),
        messages: [
          {
            role: 'assistant',
            content:
              '¡Hola! 👋 Soy el asistente de **micontratos.com**. Respondo dudas sobre la plataforma (hasta 10 consultas por cliente) y también te ayudo a calcular el **interés mensual y la TNA** en lenguaje simple: solo pasame cuánto entregás, en cuántas cuotas y el valor de cada cuota. Por temas administrativos, escribí a **Admin@micontratos.com**.',
          },
        ],
        quota: null,
      };
    },
    appendLocalExchange: (conversation, userContent, assistantContent) => {
      if (!conversation) return conversation;
      if (!conversation.messages) conversation.messages = [];
      conversation.messages.push({ role: 'user', content: userContent });
      conversation.messages.push({ role: 'assistant', content: assistantContent });
      base44.agents.listeners.forEach((cb) => cb(conversation));
      return conversation;
    },
    addMessage: async (conversation, { role, content }) => {
      if (!conversation) return;
      if (!conversation.messages) conversation.messages = [];

      // Registrar inmediatamente el mensaje del usuario en el historial de la conversación
      conversation.messages.push({ role, content });

      try {
        const reply = await request('/chat', {
          method: 'POST',
          timeout: 20000,
          body: JSON.stringify({ messages: conversation.messages }),
        });
        if (reply?.content) {
          conversation.messages.push({ role: 'assistant', content: reply.content });
        }
        if (typeof reply?.remaining === 'number' || typeof reply?.limit_reached === 'boolean') {
          conversation.quota = {
            used: reply.used,
            remaining: reply.remaining,
            limit: reply.limit,
            limit_reached: Boolean(reply.limit_reached),
          };
        }
      } catch {
        const localFallback = buildLocalTnaFallbackReply(content);
        conversation.messages.push({
          role: 'assistant',
          content: localFallback || 'Disculpa, no pude procesar la respuesta. Por temas administrativos escribí a **Admin@micontratos.com**.',
        });
      }

      base44.agents.listeners.forEach((cb) => cb(conversation));
      return conversation;
    },
    subscribeToConversation: (id, callback) => {
      base44.agents.listeners.add(callback);
      return () => base44.agents.listeners.delete(callback);
    },
  },
};
