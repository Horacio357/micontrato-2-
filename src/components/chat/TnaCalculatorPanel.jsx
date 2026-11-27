import { useState } from "react";
import { Calculator, HelpCircle, MessageSquarePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  calculateTnaFromPeriod,
  calculateInterestFromTna,
  formatArCurrency,
  formatArNumber,
  formatArPercent,
  TNA_DIFFERENCES,
} from "@/lib/tnaCalculator";

export default function TnaCalculatorPanel({ onClose, onInsertResult }) {
  const [mode, setMode] = useState("interest"); // 'interest' | 'tna'
  const [periodRatePct, setPeriodRatePct] = useState("3");
  const [tnaDays, setTnaDays] = useState("30");

  const [capital, setCapital] = useState("1000000");
  const [tnaPct, setTnaPct] = useState("36.5");
  const [interestDays, setInterestDays] = useState("30");
  const [showDiff, setShowDiff] = useState(false);

  const result =
    mode === "tna"
      ? calculateTnaFromPeriod({ periodRatePct, days: tnaDays })
      : calculateInterestFromTna({ capital, tnaPct, days: interestDays });

  return (
    <div className="mx-3 mb-2 rounded-xl border border-border bg-secondary/40 p-3 text-xs space-y-2.5 max-h-[340px] overflow-y-auto">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-foreground">
          <Calculator className="w-3.5 h-3.5 text-accent" />
          <span>Calculadora TNA (base 365 días)</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar calculadora TNA"
          className="text-muted-foreground hover:text-foreground p-0.5 rounded"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Selector de modo */}
      <div className="grid grid-cols-2 gap-1 bg-background/80 p-1 rounded-lg border border-border">
        <button
          type="button"
          onClick={() => setMode("interest")}
          className={`py-1.5 px-2 rounded-md font-medium transition-colors ${
            mode === "interest"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Calcular dinero ($)
        </button>
        <button
          type="button"
          onClick={() => setMode("tna")}
          className={`py-1.5 px-2 rounded-md font-medium transition-colors ${
            mode === "tna"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Calcular TNA (%)
        </button>
      </div>

      {mode === "tna" ? (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="tna-period-rate" className="text-[11px] text-muted-foreground block mb-1">
              Tasa del período (%)
            </label>
            <Input
              id="tna-period-rate"
              value={periodRatePct}
              onChange={(e) => setPeriodRatePct(e.target.value)}
              placeholder="3"
              className="h-8 text-xs bg-background"
            />
          </div>
          <div>
            <label htmlFor="tna-period-days" className="text-[11px] text-muted-foreground block mb-1">
              Días (n)
            </label>
            <Input
              id="tna-period-days"
              value={tnaDays}
              onChange={(e) => setTnaDays(e.target.value)}
              placeholder="30"
              className="h-8 text-xs bg-background"
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-3 sm:col-span-1">
            <label htmlFor="tna-capital" className="text-[11px] text-muted-foreground block mb-1">
              Capital ($)
            </label>
            <Input
              id="tna-capital"
              value={capital}
              onChange={(e) => setCapital(e.target.value)}
              placeholder="1000000"
              className="h-8 text-xs bg-background"
            />
          </div>
          <div>
            <label htmlFor="tna-pct" className="text-[11px] text-muted-foreground block mb-1">
              TNA (%)
            </label>
            <Input
              id="tna-pct"
              value={tnaPct}
              onChange={(e) => setTnaPct(e.target.value)}
              placeholder="36.5"
              className="h-8 text-xs bg-background"
            />
          </div>
          <div>
            <label htmlFor="tna-interest-days" className="text-[11px] text-muted-foreground block mb-1">
              Días
            </label>
            <Input
              id="tna-interest-days"
              value={interestDays}
              onChange={(e) => setInterestDays(e.target.value)}
              placeholder="30"
              className="h-8 text-xs bg-background"
            />
          </div>
        </div>
      )}

      {/* Resultado */}
      {result.ok ? (
        <div className="rounded-lg bg-background border border-border p-2.5 space-y-1">
          {result.mode === "tna" ? (
            <>
              <div className="flex items-baseline justify-between">
                <span className="text-muted-foreground">TNA resultante:</span>
                <span className="text-sm font-bold text-primary">
                  {formatArPercent(result.tnaPct)}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground font-mono">
                {formatArNumber(result.periodRateDecimal, 4)} × (365 / {formatArNumber(result.days, 0)}) × 100
              </p>
            </>
          ) : (
            <>
              <div className="flex items-baseline justify-between">
                <span className="text-muted-foreground">Interés generado:</span>
                <span className="text-sm font-bold text-emerald-700">
                  {formatArCurrency(result.interest)}
                </span>
              </div>
              <div className="flex items-baseline justify-between text-[11px]">
                <span className="text-muted-foreground">Total al vencimiento:</span>
                <span className="font-semibold text-foreground">
                  {formatArCurrency(result.totalAmount)}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground font-mono">
                {formatArCurrency(result.capital)} × {formatArNumber(result.tnaDecimal, 4)} × ({formatArNumber(result.days, 0)} / 365)
              </p>
            </>
          )}
          <div className="pt-1 border-t border-border/60 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>TEM (30d): <strong className="text-foreground">{formatArPercent(result.temPct)}</strong></span>
            <span>TEA: <strong className="text-foreground">{formatArPercent(result.teaPct)}</strong></span>
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-destructive bg-destructive/10 rounded-md px-2 py-1.5">
          {result.error}
        </p>
      )}

      {/* Diferencia TNA / TEA / TEM */}
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={() => setShowDiff((prev) => !prev)}
          className="inline-flex items-center gap-1 text-[11px] text-accent hover:underline font-medium"
        >
          <HelpCircle className="w-3 h-3" />
          <span>{showDiff ? "Ocultar" : "Ver"} diferencia entre TNA, TEA y TEM</span>
        </button>
        {showDiff && (
          <div className="rounded-lg bg-background/90 border border-border p-2 space-y-1 text-[11px] text-muted-foreground">
            {TNA_DIFFERENCES.map((item) => (
              <p key={item.code}>
                <strong className="text-foreground">{item.code} ({item.name}):</strong> {item.summary}
              </p>
            ))}
          </div>
        )}
      </div>

      {result.ok && onInsertResult && (
        <Button
          type="button"
          size="sm"
          onClick={() => onInsertResult(result)}
          className="w-full h-8 text-xs bg-accent hover:bg-accent/90 text-accent-foreground gap-1.5"
        >
          <MessageSquarePlus className="w-3.5 h-3.5" />
          <span>Pasar cálculo al chat</span>
        </Button>
      )}
    </div>
  );
}
