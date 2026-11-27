import { useState, useRef, useMemo } from "react";
import { Info, Eye, Edit3, AlertTriangle, Plus } from "lucide-react";
import LiteralContractText from "@/components/wizard/LiteralContractText";

export default function TemplateTextEditor({ value = "", onChange, formSteps = [] }) {
  const [showHelp, setShowHelp] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [insertInLetters, setInsertInLetters] = useState(false);
  const textareaRef = useRef(null);

  const formFields = useMemo(() => {
    const list = [];
    const seen = new Set();
    (formSteps || []).forEach((step) => {
      (step.fields || []).forEach((f) => {
        if (f?.name && !seen.has(f.name)) {
          seen.add(f.name);
          list.push(f);
        }
      });
    });
    return list;
  }, [formSteps]);

  const definedVarSet = useMemo(() => {
    const set = new Set(["provincia", "jurisdiccion"]);
    formFields.forEach((f) => set.add(f.name));
    return set;
  }, [formFields]);

  const unknownVars = useMemo(() => {
    const matches = value.match(/\{\{\s*(?:escribir_en_letras\()?\s*([\w.]+)\s*\)?\s*\}\}/g) || [];
    const missing = new Set();
    matches.forEach((token) => {
      const m = token.match(/\{\{\s*(?:escribir_en_letras\()?\s*([\w.]+)\s*\)?\s*\}\}/);
      const name = m?.[1];
      if (name && !definedVarSet.has(name)) {
        missing.add(name);
      }
    });
    return Array.from(missing);
  }, [value, definedVarSet]);

  const insertToken = (fieldName) => {
    const token = insertInLetters ? `{{escribir_en_letras(${fieldName})}}` : `{{${fieldName}}}`;
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${token}`);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const next = value.slice(0, start) + token + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + token.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const previewText = useMemo(() => {
    if (!value) return "";
    const labels = Object.fromEntries(formFields.map((f) => [f.name, f.placeholder || `[${f.label || f.name}]`]));
    labels.provincia = "CABA";
    labels.jurisdiccion = "Ciudad Autónoma de Buenos Aires";
    return value
      .replace(/^\[CENTRAR\]/, "")
      .replace(/\{\{\s*(escribir_en_letras\()?\s*([\w.]+)\s*\)?\s*\}\}/g, (_m, letters, key) => {
        if (letters) return `[EN LETRAS: ${key}]`;
        return labels[key] || `[${key}]`;
      });
  }, [value, formFields]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">Texto base del contrato</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Redactá el instrumento usando las variables del formulario. Podés usar mayúsculas en la primera línea para el título formal.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPreviewMode((p) => !p)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-border bg-background hover:bg-secondary text-xs font-medium text-foreground"
          >
            {previewMode ? <Edit3 className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{previewMode ? "Volver al editor" : "Vista previa formal"}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowHelp(!showHelp)}
            aria-label="Ayuda sobre variables"
            className="text-muted-foreground hover:text-foreground p-1.5 rounded-md border border-border"
          >
            <Info className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showHelp && (
        <div className="bg-accent/5 border border-accent/20 rounded-md p-4 text-xs text-foreground space-y-2">
          <p className="font-semibold text-accent">Cómo redactar contratos dinámicos</p>
          <ul className="space-y-1 text-muted-foreground">
            <li>• Hacé clic en cualquier variable abajo para insertarla directo donde está el cursor.</li>
            <li>• Si activás <strong>"Insertar en letras"</strong>, convierte montos numéricos automáticamente a palabras (ej. <code>100000</code> → <code>CIEN MIL</code>).</li>
            <li>• Las variables automáticas <code className="bg-muted px-1 font-mono">{"{{provincia}}"}</code> y <code className="bg-muted px-1 font-mono">{"{{jurisdiccion}}"}</code> toman la provincia que eligió el cliente.</li>
            <li>• Separá cláusulas y párrafos con una línea en blanco para mantener formato legal justificado al exportar a Word/PDF.</li>
          </ul>
        </div>
      )}

      {!previewMode && (
        <div className="border border-border rounded-md bg-secondary/20 p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-foreground">
              Variables disponibles para insertar ({formFields.length + 2}):
            </span>
            <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={insertInLetters}
                onChange={(e) => setInsertInLetters(e.target.checked)}
                className="w-3.5 h-3.5"
              />
              <span>Insertar en letras (números → palabras)</span>
            </label>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {formFields.map((f) => (
              <button
                key={f.name}
                type="button"
                onClick={() => insertToken(f.name)}
                title={f.label}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-background hover:bg-accent/10 border border-border hover:border-accent text-[11px] font-mono text-foreground transition-colors"
              >
                <Plus className="w-3 h-3 text-accent" />
                <span>{f.label || f.name}</span>
                <span className="text-muted-foreground">({f.name})</span>
              </button>
            ))}
            {["provincia", "jurisdiccion"].map((autoVar) => (
              <button
                key={autoVar}
                type="button"
                onClick={() => insertToken(autoVar)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-muted/60 hover:bg-accent/10 border border-border text-[11px] font-mono text-muted-foreground hover:text-foreground transition-colors"
              >
                <Plus className="w-3 h-3 text-accent" />
                <span>{autoVar} (automática)</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {unknownVars.length > 0 && (
        <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Variables en el texto sin campo en el formulario:</p>
            <p className="mt-0.5 font-mono">
              {unknownVars.map((v) => `{{${v}}}`).join(", ")}
            </p>
            <p className="mt-0.5 text-amber-800">Crealas en la pestaña "Formulario" o corregí el nombre para que el cliente pueda completarlas.</p>
          </div>
        </div>
      )}

      {previewMode ? (
        <div className="border border-border rounded-md bg-white p-6 max-h-[520px] overflow-y-auto shadow-inner">
          {value.trim() ? (
            <LiteralContractText text={previewText} showSignatures={false} />
          ) : (
            <p className="text-sm text-muted-foreground text-center py-12">
              Escribí el texto del contrato para ver cómo queda formateado.
            </p>
          )}
        </div>
      ) : (
        <textarea
          ref={textareaRef}
          className="w-full border border-border rounded-md bg-background text-sm px-4 py-3 text-foreground font-mono leading-relaxed resize-y min-h-[380px]"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={`BOLETO DE COMPRAVENTA DE AUTOMOTOR

En la ciudad de {{provincia}}, entre {{vendedor_nombre}}, DNI {{vendedor_dni}}, en adelante EL VENDEDOR, y {{comprador_nombre}}, DNI {{comprador_dni}}, en adelante EL COMPRADOR, convienen celebrar el presente contrato:

PRIMERA (Objeto): ...`}
        />
      )}

      <p className="text-xs text-muted-foreground text-right">
        {value.length.toLocaleString("es-AR")} caracteres · {(value.match(/\{\{[^}]+\}\}/g) || []).length} variables detectadas
      </p>
    </div>
  );
}