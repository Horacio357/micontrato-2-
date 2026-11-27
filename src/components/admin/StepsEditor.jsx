import { useState, useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, ChevronDown, ChevronRight, ArrowUp, ArrowDown } from "lucide-react";

const FIELD_TYPES = [
  { value: "text", label: "Texto corto" },
  { value: "number", label: "Número" },
  { value: "date", label: "Fecha" },
  { value: "select", label: "Lista de opciones" },
  { value: "textarea", label: "Texto largo (párrafo)" },
  { value: "email", label: "Email" },
];

function slugifyFieldName(label = "") {
  return String(label)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
}

function FieldEditor({ field, index, total, onChange, onDelete, onMove }) {
  const uid = useId();
  const [nameManuallyEdited, setNameManuallyEdited] = useState(Boolean(field.name));

  const handleLabelChange = (nextLabel) => {
    const updated = { ...field, label: nextLabel };
    if (!nameManuallyEdited || field.name === slugifyFieldName(field.label)) {
      updated.name = slugifyFieldName(nextLabel);
    }
    onChange(updated);
  };

  return (
    <div className="bg-secondary/30 border border-border rounded-md p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground truncate">
          {index + 1}. {field.label || "Campo sin nombre"}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            disabled={index === 0}
            onClick={() => onMove(-1)}
            aria-label="Subir campo"
            className="w-6 h-6 text-muted-foreground"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            disabled={index === total - 1}
            onClick={() => onMove(1)}
            aria-label="Bajar campo"
            className="w-6 h-6 text-muted-foreground"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            onClick={onDelete}
            aria-label="Eliminar campo"
            className="w-6 h-6 text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className="text-xs text-muted-foreground mb-1 block">Etiqueta visible al cliente</label>
          <Input
            className="text-xs h-8 bg-background"
            value={field.label || ""}
            onChange={(e) => handleLabelChange(e.target.value)}
            placeholder="Ej: Nombre completo del comprador"
          />
        </div>
        <div>
          <label className="text-xs text-muted-foreground mb-1 block">Variable (nombre interno)</label>
          <Input
            className="text-xs h-8 font-mono bg-background"
            value={field.name || ""}
            onChange={(e) => {
              setNameManuallyEdited(true);
              onChange({
                ...field,
                name: e.target.value
                  .normalize("NFD")
                  .replace(/[\u0300-\u036f]/g, "")
                  .replace(/[^a-zA-Z0-9_]/g, "_")
                  .toLowerCase(),
              });
            }}
            placeholder="comprador_nombre"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className="text-xs text-muted-foreground mb-1 block">Tipo</label>
          <select
            className="w-full border border-border bg-background text-xs h-8 px-2 text-foreground rounded-sm"
            value={field.type || "text"}
            onChange={(e) =>
              onChange({
                ...field,
                type: e.target.value,
                options: e.target.value === "select" ? field.options || [] : [],
              })
            }
          >
            {FIELD_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs text-muted-foreground mb-1 block">Placeholder (ejemplo)</label>
          <Input
            className="text-xs h-8 bg-background"
            value={field.placeholder || ""}
            onChange={(e) => onChange({ ...field, placeholder: e.target.value })}
            placeholder="Ej: Juan Pérez"
          />
        </div>
      </div>

      {field.type === "select" && (
        <div>
          <label className="text-xs text-muted-foreground mb-1 block">Opciones (una por línea)</label>
          <textarea
            className="w-full border border-border bg-background text-xs px-2 py-1.5 text-foreground resize-none rounded-sm"
            rows={3}
            value={(field.options || []).join("\n")}
            onChange={(e) =>
              onChange({
                ...field,
                options: e.target.value.split("\n"),
              })
            }
            onBlur={(e) =>
              onChange({
                ...field,
                options: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean),
              })
            }
            placeholder={"Pesos Argentinos\nDólares (USD)"}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4 pt-1">
        <label htmlFor={`req-${uid}`} className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
          <input
            type="checkbox"
            id={`req-${uid}`}
            checked={Boolean(field.required)}
            onChange={(e) => onChange({ ...field, required: e.target.checked })}
            className="w-3.5 h-3.5"
          />
          <span>Campo obligatorio</span>
        </label>

        {(field.type === "number" || field.type === "text" || !field.type) && (
          <label htmlFor={`cur-${uid}`} className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              id={`cur-${uid}`}
              checked={Boolean(field.formatAsCurrency)}
              onChange={(e) => onChange({ ...field, formatAsCurrency: e.target.checked })}
              className="w-3.5 h-3.5"
            />
            <span>Formato monto en pesos ($)</span>
          </label>
        )}
      </div>
    </div>
  );
}

function StepCard({ step, index, total, onChange, onDelete, onMove }) {
  const [open, setOpen] = useState(index === 0);

  const addField = () => {
    onChange({
      ...step,
      fields: [...(step.fields || []), { name: "", label: "", type: "text", required: true, placeholder: "" }],
    });
  };

  const updateField = (i, updated) => {
    const fields = [...(step.fields || [])];
    fields[i] = updated;
    onChange({ ...step, fields });
  };

  const deleteField = (i) => {
    onChange({ ...step, fields: (step.fields || []).filter((_, idx) => idx !== i) });
  };

  const moveField = (i, delta) => {
    const fields = [...(step.fields || [])];
    const target = i + delta;
    if (target < 0 || target >= fields.length) return;
    [fields[i], fields[target]] = [fields[target], fields[i]];
    onChange({ ...step, fields });
  };

  return (
    <div className="border border-border bg-card rounded-md">
      <div
        className="flex items-center gap-2 px-4 py-3 cursor-pointer hover:bg-secondary/30 transition-colors"
        onClick={() => setOpen(!open)}
      >
        <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs flex items-center justify-center font-semibold shrink-0">
          {index + 1}
        </div>
        <Input
          className="flex-1 text-sm font-medium h-8 border-transparent hover:border-border focus:border-border bg-transparent"
          value={step.title || ""}
          onChange={(e) => onChange({ ...step, title: e.target.value })}
          placeholder="Título del paso (ej: Datos del Vendedor)"
          onClick={(e) => e.stopPropagation()}
        />
        <span className="text-xs text-muted-foreground shrink-0">{step.fields?.length || 0} campos</span>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          disabled={index === 0}
          className="w-6 h-6 text-muted-foreground shrink-0"
          onClick={(e) => { e.stopPropagation(); onMove(-1); }}
          aria-label="Subir paso"
        >
          <ArrowUp className="w-3.5 h-3.5" />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          disabled={index === total - 1}
          className="w-6 h-6 text-muted-foreground shrink-0"
          onClick={(e) => { e.stopPropagation(); onMove(1); }}
          aria-label="Bajar paso"
        >
          <ArrowDown className="w-3.5 h-3.5" />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="w-6 h-6 text-muted-foreground hover:text-destructive shrink-0"
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          aria-label="Eliminar paso"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
        {open ? <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" /> : <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />}
      </div>

      {open && (
        <div className="px-4 pb-4 pt-3 space-y-3 border-t border-border">
          {(step.fields || []).map((field, i) => (
            <FieldEditor
              key={`${index}-${i}`}
              field={field}
              index={i}
              total={(step.fields || []).length}
              onChange={(updated) => updateField(i, updated)}
              onDelete={() => deleteField(i)}
              onMove={(delta) => moveField(i, delta)}
            />
          ))}
          <Button type="button" size="sm" variant="outline" className="w-full text-xs mt-2" onClick={addField}>
            <Plus className="w-3.5 h-3.5 mr-1" /> Agregar campo
          </Button>
        </div>
      )}
    </div>
  );
}

export default function StepsEditor({ steps = [], onChange }) {
  const addStep = () => {
    onChange([...steps, { title: `Paso ${steps.length + 1}`, fields: [] }]);
  };

  const updateStep = (i, updated) => {
    const s = [...steps];
    s[i] = updated;
    onChange(s);
  };

  const deleteStep = (i) => {
    onChange(steps.filter((_, idx) => idx !== i));
  };

  const moveStep = (i, delta) => {
    const next = [...steps];
    const target = i + delta;
    if (target < 0 || target >= next.length) return;
    [next[i], next[target]] = [next[target], next[i]];
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <div className="mb-2">
        <p className="text-sm font-semibold text-foreground">Pasos del formulario guiado</p>
        <p className="text-xs text-muted-foreground mt-0.5">
          Definí las preguntas que completará el usuario. Las variables generadas (ej.{" "}
          <code className="bg-muted px-1 text-xs font-mono">{"{{nombre_variable}}"}</code>) aparecerán como botones para insertarlas en el texto base.
        </p>
      </div>

      {steps.length === 0 && (
        <div className="border border-dashed border-border rounded-md p-8 text-center">
          <p className="text-sm text-muted-foreground">No hay pasos definidos</p>
          <Button type="button" size="sm" variant="outline" className="mt-3" onClick={addStep}>
            <Plus className="w-3.5 h-3.5 mr-1" /> Agregar primer paso
          </Button>
        </div>
      )}

      {steps.map((step, i) => (
        <StepCard
          key={i}
          step={step}
          index={i}
          total={steps.length}
          onChange={(updated) => updateStep(i, updated)}
          onDelete={() => deleteStep(i)}
          onMove={(delta) => moveStep(i, delta)}
        />
      ))}

      {steps.length > 0 && (
        <Button type="button" size="sm" variant="outline" className="w-full" onClick={addStep}>
          <Plus className="w-4 h-4 mr-1" /> Agregar paso
        </Button>
      )}
    </div>
  );
}