import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Save, Info } from "lucide-react";
import { CATEGORIES, PROVINCES } from "@/lib/contractsData";
import { BUILT_IN_STRICT_SLUGS } from "@/hooks/useDynamicContracts";
import StepsEditor from "@/components/admin/StepsEditor";
import TemplateTextEditor from "@/components/admin/TemplateTextEditor";
import { toast } from "sonner";

const TABS = ["General", "Formulario", "Texto base"];

function slugifyTemplate(val = "") {
  return String(val)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 80);
}

export default function TemplateEditor({ template, onClose, onSaved }) {
  const isNew = !template?.id;
  const [activeTab, setActiveTab] = useState("General");
  const [saving, setSaving] = useState(false);

  const [data, setData] = useState({
    name: template?.name || "",
    slug: template?.slug || "",
    category: template?.category || "civil",
    description: template?.description || "",
    when_to_use: template?.when_to_use || "",
    estimated_time: template?.estimated_time || 5,
    price: template?.price ?? 4990,
    is_active: template?.is_active !== undefined ? Boolean(template.is_active) : true,
    available_provinces:
      Array.isArray(template?.available_provinces) && template.available_provinces.length > 0
        ? template.available_provinces
        : PROVINCES.map((p) => p.slug),
    form_steps: Array.isArray(template?.form_steps) ? template.form_steps : [],
    template_text: template?.template_text || "",
  });

  const isBuiltIn = !isNew && BUILT_IN_STRICT_SLUGS.has(template?.slug);
  const set = (key, value) => setData((d) => ({ ...d, [key]: value }));

  const handleSave = async () => {
    const cleanSlug = slugifyTemplate(data.slug);
    if (!data.name.trim() || !cleanSlug || !data.category) {
      toast.error("Nombre, slug y categoría son obligatorios.");
      setActiveTab("General");
      return;
    }

    if (!isBuiltIn && data.is_active) {
      const hasNamedField = (data.form_steps || []).some((s) =>
        (s.fields || []).some((f) => Boolean(f?.name?.trim()))
      );
      if (!hasNamedField) {
        toast.error("Para publicar un modelo nuevo agregá al menos 1 paso con 1 campo en la pestaña Formulario.");
        setActiveTab("Formulario");
        return;
      }
      if (!data.template_text.trim()) {
        toast.error("Para publicar un modelo nuevo redactá el texto base del contrato en la pestaña Texto base.");
        setActiveTab("Texto base");
        return;
      }
    }

    setSaving(true);
    try {
      const cleanedSteps = (data.form_steps || []).map((step) => ({
        ...step,
        fields: (step.fields || []).map((f) => ({
          ...f,
          options: Array.isArray(f.options)
            ? f.options.map((o) => String(o).trim()).filter(Boolean)
            : [],
        })),
      }));
      const payload = {
        ...data,
        form_steps: cleanedSteps,
        name: data.name.trim(),
        slug: cleanSlug,
        price: data.price !== "" && data.price !== undefined ? Number(data.price) : 4990,
        estimated_time: data.estimated_time ? Number(data.estimated_time) : 5,
      };
      if (isNew) {
        await base44.entities.ContractTemplate.create(payload);
        toast.success("Plantilla creada correctamente");
      } else {
        await base44.entities.ContractTemplate.update(template.id, payload);
        toast.success("Plantilla actualizada correctamente");
      }
      onSaved();
    } catch (err) {
      toast.error(err?.message || "No se pudo guardar la plantilla");
    } finally {
      setSaving(false);
    }
  };

  const handleNameChange = (val) => {
    set("name", val);
    if (isNew) {
      set("slug", slugifyTemplate(val));
    }
  };

  return (
    <div className="p-4 sm:p-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Button type="button" variant="ghost" size="icon" onClick={onClose}>
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            {isNew ? "Nueva plantilla" : "Editar plantilla"}
          </p>
          <h1 className="font-display text-xl sm:text-2xl font-semibold text-foreground truncate">
            {data.name || "Sin nombre"}
          </h1>
        </div>
        <Button
          type="button"
          className="bg-accent hover:bg-accent/90 text-accent-foreground shrink-0"
          onClick={handleSave}
          disabled={saving}
        >
          <Save className="w-4 h-4 mr-2" />
          {saving ? "Guardando..." : "Guardar"}
        </Button>
      </div>

      {isBuiltIn && (
        <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-blue-900">
          <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <strong>Modelo base del sistema:</strong> Desde acá podés editar su nombre, descripción, precio, estado publicado/oculto y provincias disponibles. Para crear una versión editable con formulario y texto propio, usá el botón <strong>Duplicar</strong> en el listado.
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-border mb-6 overflow-x-auto">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors border-b-2 -mb-px ${
              activeTab === tab
                ? "border-accent text-accent"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* General tab */}
      {activeTab === "General" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1.5">Nombre del contrato *</label>
              <Input
                value={data.name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="Ej: Boleto de Compraventa Automotor"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground block mb-1.5">Slug (URL) *</label>
              <Input
                value={data.slug}
                disabled={isBuiltIn}
                onChange={(e) => set("slug", slugifyTemplate(e.target.value))}
                placeholder="boleto-compraventa-automotor"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1.5">Categoría *</label>
              <select
                className="w-full border border-border bg-background text-sm px-3 py-2 text-foreground rounded-md"
                value={data.category}
                onChange={(e) => set("category", e.target.value)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-foreground block mb-1.5">Precio (ARS)</label>
              <Input
                type="number"
                value={data.price}
                onChange={(e) => set("price", e.target.value)}
                placeholder="4990"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground block mb-1.5">Tiempo estimado (min)</label>
              <Input
                type="number"
                value={data.estimated_time}
                onChange={(e) => set("estimated_time", e.target.value)}
                placeholder="7"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-md border border-border p-3.5 bg-secondary/20">
            <div>
              <p className="text-sm font-medium text-foreground">Publicado en el catálogo web</p>
              <p className="text-xs text-muted-foreground">
                Si está desactivado, se muestra como "Próximamente" y no se puede contratar todavía.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold">
              <input
                type="checkbox"
                checked={data.is_active}
                onChange={(e) => set("is_active", e.target.checked)}
                className="w-4 h-4 accent-emerald-600"
              />
              <span>{data.is_active ? "Publicada" : "Oculta"}</span>
            </label>
          </div>

          <div>
            <label className="text-xs font-medium text-foreground block mb-1.5">Descripción breve</label>
            <textarea
              className="w-full border border-border bg-background text-sm px-3 py-2 text-foreground resize-none rounded-md"
              rows={2}
              value={data.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Breve descripción del contrato visible en la tarjeta"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-foreground block mb-1.5">¿Cuándo usarlo?</label>
            <textarea
              className="w-full border border-border bg-background text-sm px-3 py-2 text-foreground resize-none rounded-md"
              rows={2}
              value={data.when_to_use}
              onChange={(e) => set("when_to_use", e.target.value)}
              placeholder="Cuando comprás o vendés un vehículo y querés documentarlo..."
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-foreground">
                Jurisdicciones disponibles ({data.available_provinces.length}/{PROVINCES.length})
              </label>
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => set("available_provinces", PROVINCES.map((p) => p.slug))}
                  className="text-accent hover:underline"
                >
                  Todas
                </button>
                <span className="text-muted-foreground">·</span>
                <button
                  type="button"
                  onClick={() => set("available_provinces", [])}
                  className="text-muted-foreground hover:text-foreground"
                >
                  Ninguna
                </button>
              </div>
            </div>
            <ProvincesSelector
              value={data.available_provinces}
              onChange={(v) => set("available_provinces", v)}
            />
          </div>
        </div>
      )}

      {/* Formulario tab */}
      {activeTab === "Formulario" && (
        <StepsEditor steps={data.form_steps} onChange={(steps) => set("form_steps", steps)} />
      )}

      {/* Texto base tab */}
      {activeTab === "Texto base" && (
        <TemplateTextEditor
          value={data.template_text}
          onChange={(v) => set("template_text", v)}
          formSteps={data.form_steps}
        />
      )}
    </div>
  );
}

function ProvincesSelector({ value = [], onChange }) {
  const toggle = (slug) => {
    if (value.includes(slug)) {
      onChange(value.filter((s) => s !== slug));
    } else {
      onChange([...value, slug]);
    }
  };
  return (
    <div className="flex flex-wrap gap-1.5">
      {PROVINCES.map((p) => {
        const selected = value.includes(p.slug);
        return (
          <button
            key={p.slug}
            type="button"
            onClick={() => toggle(p.slug)}
            className={`px-2.5 py-1 text-xs border rounded-sm transition-colors ${
              selected
                ? "bg-accent text-accent-foreground border-accent"
                : "bg-background text-muted-foreground border-border hover:border-accent/50"
            }`}
          >
            {p.name}
          </button>
        );
      })}
    </div>
  );
}