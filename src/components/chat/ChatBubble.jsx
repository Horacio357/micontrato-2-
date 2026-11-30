import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { base44 } from "@/api/base44Client";
import { MessageCircle, X, Send, Loader2, Calculator, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatCalculationExchange } from "@/lib/tnaCalculator";
import ChatMessages from "./ChatMessages";
import TnaCalculatorPanel from "./TnaCalculatorPanel";

// Deshabilitada temporalmente en la UI mientras se priorizan otras tareas;
// cambiar a `true` para reactivar el panel visual de calculadora en el chat.
export const ENABLE_CALCULATOR_PANEL = false;

export default function ChatBubble() {
  const [open, setOpen] = useState(false);
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);
  const [quota, setQuota] = useState({ remaining: 10, limit: 10, limit_reached: false });
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (open) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [open, messages.length, sending, showCalculator]);

  const syncQuotaFromServer = async () => {
    try {
      const q = await base44.agents.getQuota();
      if (q && typeof q.remaining === "number") {
        setQuota({
          remaining: q.remaining,
          limit: q.limit || 10,
          limit_reached: Boolean(q.limit_reached),
        });
      }
    } catch {
      // mantener valor local si aún no responde
    }
  };

  const ensureSubscribed = (conv) => {
    if (subscribed || !conv) return;
    setSubscribed(true);
    base44.agents.subscribeToConversation(conv.id, (data) => {
      setMessages([...(data.messages || [])]);
      if (data.quota) {
        setQuota({
          remaining: data.quota.remaining ?? 10,
          limit: data.quota.limit || 10,
          limit_reached: Boolean(data.quota.limit_reached),
        });
      }
      setSending(false);
    });
  };

  const startConversation = async () => {
    if (conversation) return conversation;
    const conv = await base44.agents.createConversation({
      agent_name: "contract_assistant",
      metadata: { name: "Asistencia" },
    });
    setConversation(conv);
    setMessages(conv.messages || []);
    ensureSubscribed(conv);
    return conv;
  };

  const handleToggle = async () => {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    await Promise.all([startConversation(), syncQuotaFromServer()]);
  };

  const sendUserMessage = async (textToSend) => {
    const trimmed = String(textToSend || "").trim();
    if (!trimmed || sending || !conversation || quota.limit_reached) return;
    setSending(true);
    setShowCalculator(false);
    ensureSubscribed(conversation);

    // Actualización optimista en pantalla
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);

    try {
      const updated = await base44.agents.addMessage(conversation, { role: "user", content: trimmed });
      if (updated?.messages) {
        setMessages([...updated.messages]);
      }
      if (updated?.quota) {
        setQuota({
          remaining: updated.quota.remaining ?? 10,
          limit: updated.quota.limit || 10,
          limit_reached: Boolean(updated.quota.limit_reached),
        });
      }
    } finally {
      setSending(false);
    }
  };

  const handleSend = async () => {
    const msg = input;
    if (!msg.trim() || sending || !conversation || quota.limit_reached) return;
    setInput("");
    await sendUserMessage(msg);
  };

  const handleInsertCalculation = (result, currency = "ARS") => {
    const exchange = formatCalculationExchange(result, currency);
    if (!exchange || !conversation) return;
    ensureSubscribed(conversation);
    const updated = base44.agents.appendLocalExchange(
      conversation,
      exchange.userPrompt,
      exchange.assistantReply
    );
    setMessages([...(updated.messages || [])]);
    setShowCalculator(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      {/* Chat bubble button - always visible */}
      <motion.button
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        onClick={handleToggle}
        aria-label={open ? "Cerrar asistente" : "Abrir asistente"}
        className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-accent text-accent-foreground shadow-xl hover:shadow-2xl hover:scale-105 transition-all flex items-center justify-center"
      >
        {open ? <X className="w-6 h-6" /> : <MessageCircle className="w-6 h-6" />}
      </motion.button>

      {/* Chat window */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-6 right-6 z-50 w-[380px] max-w-[calc(100vw-3rem)] h-[560px] max-h-[85vh] bg-card rounded-2xl shadow-2xl border border-border flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-border bg-primary text-primary-foreground rounded-t-2xl shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-accent flex items-center justify-center">
                  <MessageCircle className="w-4 h-4 text-accent-foreground" />
                </div>
                <div>
                  <p className="text-sm font-semibold">Asistente micontratos</p>
                  <p className="text-xs opacity-70">Soporte y tasas · {quota.remaining}/{quota.limit} consultas</p>
                </div>
              </div>
              <button onClick={() => setOpen(false)} aria-label="Minimizar chat" className="hover:opacity-70 transition-opacity">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Messages */}
            <ScrollArea className="flex-1 px-4 py-4">
              <ChatMessages messages={messages} />
              {sending && messages[messages.length - 1]?.role === "user" && (
                <div className="flex gap-2 mt-3">
                  <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center shrink-0">
                    <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground" />
                  </div>
                  <div className="bg-muted rounded-2xl px-4 py-3">
                    <div className="flex items-center gap-1">
                      <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "0ms" }} />
                      <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "150ms" }} />
                      <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "300ms" }} />
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </ScrollArea>

            {/* Calculadora interactiva (deshabilitada temporalmente en UI con ENABLE_CALCULATOR_PANEL) */}
            {ENABLE_CALCULATOR_PANEL && showCalculator && (
              <TnaCalculatorPanel
                onClose={() => setShowCalculator(false)}
                onInsertResult={handleInsertCalculation}
              />
            )}

            {/* Input / Footer */}
            <div className="px-4 pb-3.5 pt-2 border-t border-border space-y-2 shrink-0">
              {ENABLE_CALCULATOR_PANEL && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setShowCalculator((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                      showCalculator
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-secondary/60 hover:bg-secondary text-foreground border-border"
                    }`}
                  >
                    <Calculator className="w-3 h-3" />
                    <span>Calcular cuotas / TNA</span>
                  </button>
                  <button
                    type="button"
                    disabled={quota.limit_reached || sending || !conversation}
                    onClick={() =>
                      sendUserMessage(
                        "Presté 1000 USD en 6 cuotas de 250 USD, ¿cuál es el interés mensual y la TNA?"
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border border-border bg-secondary/60 hover:bg-secondary text-foreground transition-colors disabled:opacity-50"
                  >
                    <TrendingUp className="w-3 h-3" />
                    <span>Ejemplo en cuotas</span>
                  </button>
                </div>
              )}

              {quota.limit_reached ? (
                <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
                  Alcanzaste el límite de {quota.limit} consultas IA. Para soporte administrativo escribí a{" "}
                  <a href="mailto:Admin@micontratos.com" className="font-semibold underline">
                    Admin@micontratos.com
                  </a>
                  .
                </div>
              ) : (
                <div className="flex gap-2">
                  <Input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Consultá sobre la app o pasame monto, cuotas y valor..."
                    className="flex-1"
                    disabled={!conversation}
                  />
                  <Button
                    size="icon"
                    onClick={handleSend}
                    disabled={!input.trim() || sending || !conversation}
                    aria-label="Enviar consulta"
                    className="bg-accent hover:bg-accent/90 text-accent-foreground shrink-0"
                  >
                    {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </Button>
                </div>
              )}
              <p className="text-[11px] text-muted-foreground text-center">
                Temas administrativos:{" "}
                <a href="mailto:Admin@micontratos.com" className="text-accent hover:underline font-medium">
                  Admin@micontratos.com
                </a>
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}