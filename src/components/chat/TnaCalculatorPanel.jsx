import { useState } from "react";
import { Calculator, MessageSquarePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  calculateLoanRatesFromInstallments,
  calculateInstallmentFromMonthlyRate,
  formatArNumber,
  formatArPercent,
  formatMoneyWithCurrency,
} from "@/lib/tnaCalculator";

export default function TnaCalculatorPanel({ onClose, onInsertResult }) {
  const [mode, setMode] = useState("installments"); // 'installments' (principal) | 'inverse' (secundario)
  const [currency, setCurrency] = useState("USD");

  const [montoEntregado, setMontoEntregado] = useState("1000");
  const [cantidadCuotas, setCantidadCuotas] = useState("6");
  const [montoCuota, setMontoCuota] = useState("250");
  const [monthlyRatePct, setMonthlyRatePct] = useState("8");

  const result =
    mode === "inverse"
      ? calculateInstallmentFromMonthlyRate({ montoEntregado, cantidadCuotas, monthlyRatePct })
      : calculateLoanRatesFromInstallments({ montoEntregado, cantidadCuotas, montoCuota });

  return (
    <div className="mx-3 mb-2 rounded-xl border border-border bg-secondary/40 p-3 text-xs space-y-2.5 max-h-[340px] overflow-y-auto">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-foreground">
          <Calculator className="w-3.5 h-3.5 text-accent" />
          <span>Calculadora de Cuotas y TNA</span>
        </div>
        <div className="flex items-center gap-1.5">
          <select
            aria-label="Moneda"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="h-6 rounded border border-border bg-background px-1.5 text-[11px] text-foreground"
          >
            <option value="USD">USD</option>
            <option value="ARS">ARS ($)</option>
          </select>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar calculadora TNA"
            className="text-muted-foreground hover:text-foreground p-0.5 rounded"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Flujo principal (3 datos simples) vs secundario (modo inverso) */}
      <div className="grid grid-cols-2 gap-1 bg-background/80 p-1 rounded-lg border border-border">
        <button
          type="button"
          onClick={() => setMode("installments")}
          className={`py-1.5 px-2 rounded-md font-medium transition-colors ${
            mode === "installments"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Desde tus cuotas
        </button>
        <button
          type="button"
          onClick={() => setMode("inverse")}
          className={`py-1.5 px-2 rounded-md font-medium transition-colors ${
            mode === "inverse"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Según % mensual
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="col-span-3 sm:col-span-1">
          <label htmlFor="loan-monto-entregado" className="text-[11px] text-muted-foreground block mb-1">
            Monto entregado
          </label>
          <Input
            id="loan-monto-entregado"
            value={montoEntregado}
            onChange={(e) => setMontoEntregado(e.target.value)}
            placeholder="1000"
            className="h-8 text-xs bg-background"
          />
        </div>
        <div>
          <label htmlFor="loan-cantidad-cuotas" className="text-[11px] text-muted-foreground block mb-1">
            Cuotas (meses)
          </label>
          <Input
            id="loan-cantidad-cuotas"
            value={cantidadCuotas}
            onChange={(e) => setCantidadCuotas(e.target.value)}
            placeholder="6"
            className="h-8 text-xs bg-background"
          />
        </div>
        {mode === "inverse" ? (
          <div>
            <label htmlFor="loan-monthly-rate" className="text-[11px] text-muted-foreground block mb-1">
              Interés mensual (%)
            </label>
            <Input
              id="loan-monthly-rate"
              value={monthlyRatePct}
              onChange={(e) => setMonthlyRatePct(e.target.value)}
              placeholder="8"
              className="h-8 text-xs bg-background"
            />
          </div>
        ) : (
          <div>
            <label htmlFor="loan-monto-cuota" className="text-[11px] text-muted-foreground block mb-1">
              Valor por cuota
            </label>
            <Input
              id="loan-monto-cuota"
              value={montoCuota}
              onChange={(e) => setMontoCuota(e.target.value)}
              placeholder="250"
              className="h-8 text-xs bg-background"
            />
          </div>
        )}
      </div>

      {/* Resultado en lenguaje simple */}
      {result.ok ? (
        <div className="rounded-lg bg-background border border-border p-2.5 space-y-1.5">
          {result.mode === "loan_installments" ? (
            <>
              <div className="flex items-baseline justify-between">
                <span className="text-muted-foreground">Interés compensatorio mensual:</span>
                <span className="text-sm font-bold text-primary">
                  {formatArPercent(result.monthlyRatePct)}
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-muted-foreground">TNA equivalente (12 meses):</span>
                <span className="text-sm font-bold text-emerald-700">
                  {formatArPercent(result.tnaPct)}
                </span>
              </div>
              <div className="pt-1 border-t border-border/60 text-[11px] text-muted-foreground space-y-0.5">
                <p>
                  Devolvés en total{" "}
                  <strong className="text-foreground">{formatMoneyWithCurrency(result.totalToReturn, currency)}</strong>{" "}
                  ({formatArNumber(result.cantidadCuotas, 0)} cuotas,{" "}
                  <strong className="text-foreground">{formatMoneyWithCurrency(result.totalInterest, currency)}</strong> de interés).
                </p>
                <p>
                  Referencia simple directa: {formatArPercent(result.directMonthlyRatePct)} mensual ({formatArPercent(result.directTnaPct)} TNA).
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-baseline justify-between">
                <span className="text-muted-foreground">Cuota sugerida (sobre saldo):</span>
                <span className="text-sm font-bold text-primary">
                  {formatMoneyWithCurrency(result.installmentAmount, currency)}
                </span>
              </div>
              <div className="flex items-baseline justify-between text-[11px]">
                <span className="text-muted-foreground">TNA equivalente (12 meses):</span>
                <span className="font-semibold text-foreground">{formatArPercent(result.tnaPct)}</span>
              </div>
              <p className="text-[11px] text-muted-foreground pt-1 border-t border-border/60">
                Total a devolver: <strong className="text-foreground">{formatMoneyWithCurrency(result.totalToReturn, currency)}</strong>{" "}
                (referencia directa sin amortización: {formatMoneyWithCurrency(result.directInstallmentAmount, currency)}/mes).
              </p>
            </>
          )}
        </div>
      ) : (
        <p className="text-[11px] text-destructive bg-destructive/10 rounded-md px-2 py-1.5">
          {result.error}
        </p>
      )}

      {result.ok && onInsertResult && (
        <Button
          type="button"
          size="sm"
          onClick={() => onInsertResult(result, currency)}
          className="w-full h-8 text-xs bg-accent hover:bg-accent/90 text-accent-foreground gap-1.5"
        >
          <MessageSquarePlus className="w-3.5 h-3.5" />
          <span>Pasar cálculo al chat</span>
        </Button>
      )}
    </div>
  );
}
