import { prisma } from '../db.js';

export const DEFAULT_PRO_SUBSCRIPTION_PRICE = 9990;
const PRO_PRICE_SETTING_KEY = 'pro_subscription_price';

let cachedProPrice = null;

export async function getProSubscriptionPrice() {
  try {
    const row = await prisma.appSetting?.findUnique({ where: { key: PRO_PRICE_SETTING_KEY } });
    const val = Number(row?.value?.price ?? row?.value);
    if (Number.isFinite(val) && val > 0) {
      cachedProPrice = val;
      return val;
    }
  } catch {
    // Si AppSetting aún no existe en la DB conectada, usar respaldo en memoria o default
  }
  return cachedProPrice && cachedProPrice > 0 ? cachedProPrice : DEFAULT_PRO_SUBSCRIPTION_PRICE;
}

export async function setProSubscriptionPrice(nextPrice) {
  const parsed = Number(nextPrice);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error('El precio de la suscripción debe ser mayor a 0.');
  }
  cachedProPrice = parsed;
  try {
    await prisma.appSetting?.upsert({
      where: { key: PRO_PRICE_SETTING_KEY },
      update: { value: { price: parsed } },
      create: { key: PRO_PRICE_SETTING_KEY, value: { price: parsed } },
    });
  } catch (err) {
    console.warn('Aviso al persistir precio de Plan Pro en AppSetting:', err?.message || err);
  }
  return parsed;
}
