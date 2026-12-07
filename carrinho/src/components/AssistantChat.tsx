import { useEffect, useRef, useState } from "react";
import type { AssistantContext, AssistantMessage } from "../types";
import { askAnotoAi, AssistantError } from "../lib/assistant";

const GREETING =
  "Oi! Sou o AnotoAi. Posso tirar dúvidas do app, fazer contas com a sua lista e avisar sobre o teto de gastos. O que você quer saber?";

const SUGGESTIONS = [
  "Estou perto do teto?",
  "Quanto falta para o teto?",
  "Quanto já registrei?",
  "Quanto gastaria se comprar tudo?",
];

/**
 * Painel de conversa do AnotoAi, aberto como folha inferior. Envia a
 * pergunta com o contexto atual da lista ativa a cada mensagem.
 */
export default function AssistantChat({
  context,
  onClose,
}: {
  context: AssistantContext;
  onClose: () => void;
}) {
  const [messages, setMessages] = useState<AssistantMessage[]>([
    { role: "assistant", text: GREETING },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({
      top: listRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, loading]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || loading) return;

    // Histórico sem a saudação inicial; limitado ao que a API aceita.
    const history = messages.slice(1).slice(-20);
    setMessages((m) => [...m, { role: "user", text: question }]);
    setInput("");
    setLoading(true);

    try {
      const reply = await askAnotoAi(question, context, history);
      setMessages((m) => [...m, { role: "assistant", text: reply }]);
    } catch (err) {
      const message =
        err instanceof AssistantError
          ? err.message
          : "O AnotoAi falhou ao responder.";
      setMessages((m) => [...m, { role: "assistant", text: message }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="sheet-backdrop"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <section className="ai-panel" role="dialog" aria-modal="true" aria-label="AnotoAi">
        <header className="ai-head">
          <span className="ai-title">AnotoAi</span>
          <button
            type="button"
            className="import-close"
            aria-label="Fechar"
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <div className="ai-messages" ref={listRef}>
          {messages.map((m, i) => (
            <p
              key={i}
              className={m.role === "user" ? "ai-msg ai-msg-user" : "ai-msg ai-msg-ai"}
            >
              {m.text}
            </p>
          ))}
          {loading && (
            <p className="ai-msg ai-msg-ai ai-typing">AnotoAi está pensando…</p>
          )}
        </div>

        {messages.length <= 1 && (
          <div className="ai-chips">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                className="ai-chip"
                onClick={() => send(s)}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <form
          className="ai-input"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Pergunte ou peça uma conta…"
            aria-label="Mensagem para o AnotoAi"
            maxLength={500}
          />
          <button
            type="submit"
            className="btn primary"
            disabled={!input.trim() || loading}
          >
            Enviar
          </button>
        </form>
      </section>
    </div>
  );
}
