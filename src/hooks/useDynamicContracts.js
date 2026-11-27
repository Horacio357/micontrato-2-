import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { CONTRACTS } from "@/lib/contractsData";

export const BUILT_IN_STRICT_SLUGS = new Set([
  "locacion-vivienda",
  "locacion-comercial",
  "locacion-temporaria-turistica",
  "mutuo-oneroso",
  "locacion-servicios-profesionales",
  "convenio-confidencialidad",
]);

export function useDynamicContracts() {
  const { data: dbTemplates = [], isLoading } = useQuery({
    queryKey: ["public-contract-templates"],
    queryFn: async () => {
      try {
        const templates = await base44.entities.ContractTemplate.list("name", 200);
        return Array.isArray(templates) ? templates : [];
      } catch (err) {
        console.warn("No se pudieron cargar plantillas dinámicas, usando base estática:", err);
        return [];
      }
    },
    staleTime: 60 * 1000, // 1 minuto
  });

  const templatesBySlug = new Map(dbTemplates.map((t) => [t.slug, t]));
  const staticSlugs = new Set(CONTRACTS.map((c) => c.slug));

  // 1. Combinar los contratos base con los datos dinámicos guardados por el admin
  const mergedBuiltIns = CONTRACTS.map((contract) => {
    const dbTmpl = templatesBySlug.get(contract.slug);
    if (!dbTmpl) return contract;

    return {
      ...contract,
      id: dbTmpl.id || contract.id,
      name: dbTmpl.name || contract.name,
      description: dbTmpl.description || contract.description,
      whenToUse: dbTmpl.when_to_use || contract.whenToUse,
      time: typeof dbTmpl.estimated_time === "number" && dbTmpl.estimated_time > 0 ? dbTmpl.estimated_time : contract.time,
      price: typeof dbTmpl.price === "number" ? dbTmpl.price : contract.price,
      available: dbTmpl.is_active !== undefined ? Boolean(dbTmpl.is_active) : contract.available,
      available_provinces: Array.isArray(dbTmpl.available_provinces) ? dbTmpl.available_provinces : contract.available_provinces,
      form_steps: Array.isArray(dbTmpl.form_steps) ? dbTmpl.form_steps : undefined,
      template_text: dbTmpl.template_text || undefined,
    };
  });

  // 2. Incorporar los modelos nuevos creados desde /admin/plantillas
  const customContracts = dbTemplates
    .filter((dbTmpl) => dbTmpl?.slug && !staticSlugs.has(dbTmpl.slug))
    .map((dbTmpl) => ({
      id: dbTmpl.id,
      slug: dbTmpl.slug,
      name: dbTmpl.name || dbTmpl.slug,
      category: dbTmpl.category || "civil",
      description: dbTmpl.description || "",
      whenToUse: dbTmpl.when_to_use || dbTmpl.description || "",
      time: typeof dbTmpl.estimated_time === "number" && dbTmpl.estimated_time > 0 ? dbTmpl.estimated_time : 5,
      price: typeof dbTmpl.price === "number" ? dbTmpl.price : 4990,
      available: dbTmpl.is_active !== false,
      available_provinces: Array.isArray(dbTmpl.available_provinces) ? dbTmpl.available_provinces : undefined,
      form_steps: Array.isArray(dbTmpl.form_steps) ? dbTmpl.form_steps : [],
      template_text: dbTmpl.template_text || "",
      isCustom: true,
    }));

  return { contracts: [...mergedBuiltIns, ...customContracts], isLoading };
}

export function useProSubscriptionPrice() {
  const { data = 9990 } = useQuery({
    queryKey: ["public-pro-price"],
    queryFn: async () => {
      try {
        const res = await base44.functions.invoke("publicConfig", {});
        const val = Number(res?.data?.pro_subscription_price);
        return Number.isFinite(val) && val > 0 ? val : 9990;
      } catch {
        return 9990;
      }
    },
    staleTime: 60 * 1000,
  });
  return data;
}
