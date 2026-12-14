"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { createPortal } from "react-dom";
import { X, Copy, Check, Loader2, PartyPopper, FlaskConical, QrCode } from "lucide-react";
import { brl, VALOR_MAX, VALOR_MIN, type Presente } from "@/lib/presentes";

type Pix = { id: string; qrCode: string | null; qrCodeBase64: string | null; teste: boolean; valor: number };
type Etapa = "dados" | "pix" | "pago" | "expirado";

/**
 * Presentear com Pix: pede nome e e-mail, gera o Pix no servidor e fica
 * perguntando a cada 4s até o pagamento cair (o webhook também avisa o servidor).
 */
export default function PixModal({ presente, accent, onClose }: { presente: Presente; accent: string; onClose: () => void }) {
  const [etapa, setEtapa] = useState<Etapa>("dados");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [valorTxt, setValorTxt] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [pix, setPix] = useState<Pix | null>(null);
  const [copiado, setCopiado] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  // Fecha no Esc e trava a rolagem da página por trás
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  // Consulta o status enquanto o QR está na tela
  useEffect(() => {
    if (etapa !== "pix" || !pix) return;
    const conferir = async () => {
      try {
        const r = await fetch(`/api/presentes/pix/${pix.id}`, { cache: "no-store" });
        const j = await r.json();
        if (j.status === "approved") setEtapa("pago");
        else if (["cancelled", "rejected", "expired"].includes(j.status)) setEtapa("expirado");
      } catch {
        /* tenta de novo no próximo ciclo */
      }
    };
    timer.current = setInterval(conferir, 4000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [etapa, pix]);

  async function gerar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    // "1.234,56", "50,5" e "50.5" valem; ponto com 3 dígitos depois é milhar
    const t = valorTxt.trim();
    const valor = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : /\.\d{3}$/.test(t) ? t.replace(/\./g, "") : t);
    if (presente.livre) {
      if (!Number.isFinite(valor) || valor < VALOR_MIN) return setErro("O valor mínimo é R$ 1,00.");
      if (valor > VALOR_MAX) return setErro("O valor máximo é R$ 10.000,00.");
    }
    setCarregando(true);
    try {
      const r = await fetch("/api/presentes/pix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ presenteId: presente.id, nome, email, mensagem, valor: presente.livre ? valor : undefined }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.erro || "Não deu pra gerar o Pix.");
      setPix(j);
      setEtapa("pix");
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não deu pra gerar o Pix.");
    } finally {
      setCarregando(false);
    }
  }

  async function copiar() {
    if (!pix?.qrCode) return;
    await navigator.clipboard.writeText(pix.qrCode);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  async function simular() {
    if (!pix) return;
    await fetch(`/api/presentes/pix/${pix.id}`, { method: "POST" });
    setEtapa("pago");
  }

  const campo =
    "w-full rounded-xl bg-[rgba(255,255,255,0.04)] border border-[rgba(255,215,0,0.18)] px-4 py-3 font-outfit text-sm text-[#FFE699] placeholder:text-[rgba(255,230,153,0.4)] outline-none focus:border-[rgba(255,215,0,0.5)]";

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={`Presentear: ${presente.nome}`}>
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} />
      <div
        className="glass-card relative w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl p-6 sm:p-8 text-center"
        style={{ border: `1px solid ${accent}55`, background: "rgba(10,6,14,0.96)", boxShadow: `0 0 60px ${accent}22` }}
      >
        <button onClick={onClose} aria-label="Fechar" className="absolute top-4 right-4 p-1.5 rounded-full text-[rgba(255,230,153,0.7)] hover:text-[#FFE699]">
          <X className="w-5 h-5" />
        </button>

        <div className="text-4xl mb-2 select-none">{presente.emoji}</div>
        <h2 className="font-outfit font-semibold text-base sm:text-lg leading-snug text-[#FFE699] px-4">{presente.nome}</h2>
        {presente.livre && !pix ? (
          <p className="font-outfit text-xs mt-1 mb-5 text-[rgba(255,230,153,0.75)]">{presente.descricao}</p>
        ) : (
          <p className="font-cinzel font-black text-2xl mt-1 mb-5" style={{ color: accent }}>{brl(pix?.valor ?? presente.preco)}</p>
        )}

        {etapa === "dados" && (
          <form onSubmit={gerar} className="space-y-3 text-left">
            {presente.livre && (
              <div>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 font-cinzel font-black text-lg" style={{ color: accent }}>R$</span>
                  <input
                    className={`${campo} pl-12 font-cinzel font-black text-lg`}
                    style={{ color: accent }}
                    placeholder="0,00"
                    inputMode="decimal"
                    value={valorTxt}
                    onChange={(e) => setValorTxt(e.target.value.replace(/[^\d,.]/g, "").slice(0, 10))}
                    required
                    aria-label="Valor do presente em reais"
                  />
                </div>
                <p className="font-outfit text-[10px] text-[rgba(255,230,153,0.6)] mt-1 ml-1">Mínimo R$ 1,00</p>
              </div>
            )}
            <input className={campo} placeholder="Seu nome" value={nome} onChange={(e) => setNome(e.target.value)} required minLength={2} maxLength={80} autoComplete="name" />
            <input className={campo} placeholder="Seu e-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={120} autoComplete="email" />
            <textarea className={`${campo} resize-none`} rows={3} placeholder="Mensagem pro aniversariante (opcional)" value={mensagem} onChange={(e) => setMensagem(e.target.value)} maxLength={300} />
            {erro && <p className="font-outfit text-xs text-[#ff6b9d] text-center">{erro}</p>}
            <button type="submit" disabled={carregando} className="cta-rainbow w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full disabled:opacity-60">
              {carregando ? <Loader2 className="w-4 h-4 animate-spin" /> : <QrCode className="w-4 h-4" />}
              {carregando ? "Gerando Pix..." : "Gerar Pix"}
            </button>
          </form>
        )}

        {etapa === "pix" && pix && (
          <div>
            {pix.teste && (
              <p className="inline-flex items-center gap-1.5 font-outfit text-[10px] tracking-[0.2em] uppercase text-[#00D4FF] mb-3">
                <FlaskConical className="w-3.5 h-3.5" /> Modo de teste
              </p>
            )}
            <div className="mx-auto w-56 h-56 rounded-2xl bg-white p-3 flex items-center justify-center">
              {pix.qrCodeBase64 ? (
                <Image src={`data:image/png;base64,${pix.qrCodeBase64}`} alt="QR Code do Pix" width={200} height={200} unoptimized />
              ) : (
                <QrCode className="w-32 h-32 text-black/70" />
              )}
            </div>
            <p className="font-outfit text-xs text-[rgba(255,230,153,0.75)] mt-4 mb-2">Abre o app do banco e lê o QR, ou usa o Pix copia e cola:</p>
            {pix.qrCode && (
              <button onClick={copiar} className="w-full flex items-center gap-2 rounded-xl border border-[rgba(255,215,0,0.2)] px-3 py-2.5 text-left hover:bg-[rgba(255,255,255,0.04)]">
                <span className="flex-1 truncate font-mono text-[11px] text-[rgba(255,230,153,0.7)]">{pix.qrCode}</span>
                {copiado ? <Check className="w-4 h-4 text-[#5CFF3A]" /> : <Copy className="w-4 h-4 text-[#FFD700]" />}
              </button>
            )}
            <p className="font-outfit text-xs text-[rgba(255,230,153,0.6)] mt-4 inline-flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Esperando o pagamento cair... (vale 30 min)
            </p>
            {pix.teste && (
              <button onClick={simular} className="block mx-auto mt-4 font-outfit text-[10px] tracking-[0.2em] uppercase px-4 py-2 rounded-full border border-[#00D4FF55] text-[#00D4FF]">
                Simular pagamento
              </button>
            )}
          </div>
        )}

        {etapa === "pago" && (
          <div className="py-2">
            <PartyPopper className="w-12 h-12 mx-auto mb-3 text-[#FFD700]" style={{ filter: "drop-shadow(0 0 10px rgba(255,215,0,0.6))" }} />
            <p className="font-cinzel font-black text-xl text-[#FFE699] mb-2">PRESENTE RECEBIDO!</p>
            <p className="font-outfit text-sm text-[rgba(255,230,153,0.8)] mb-6">Obrigado por deixar a festa ainda mais brilhante ✨</p>
            <button onClick={onClose} className="cta-rainbow inline-flex items-center gap-2 px-8 py-3 rounded-full">Fechar</button>
          </div>
        )}

        {etapa === "expirado" && (
          <div className="py-2">
            <p className="font-outfit text-sm text-[rgba(255,230,153,0.8)] mb-5">Esse Pix expirou ou foi cancelado. Bora gerar outro?</p>
            <button onClick={() => { setPix(null); setEtapa("dados"); }} className="cta-rainbow inline-flex items-center gap-2 px-8 py-3 rounded-full">Gerar novo Pix</button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
