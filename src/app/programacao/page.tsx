"use client";

import Link from "next/link";
import { Sparkles, ArrowRight } from "lucide-react";
import SplitReveal from "@/components/SplitReveal";
import TiltCard from "@/components/TiltCard";

const CORES = [
  { accent: "#FFD700", border: "rgba(255,215,0,0.24)",  glow: "rgba(255,215,0,0.08)" },
  { accent: "#FF3399", border: "rgba(255,51,153,0.24)", glow: "rgba(255,51,153,0.08)" },
  { accent: "#00D4FF", border: "rgba(0,212,255,0.24)",  glow: "rgba(0,212,255,0.08)" },
  { accent: "#B49CFF", border: "rgba(123,97,255,0.28)", glow: "rgba(123,97,255,0.08)" },
  { accent: "#5CFF3A", border: "rgba(57,255,20,0.2)",   glow: "rgba(57,255,20,0.06)" },
];

// Em ordem de horário
const programacao: { hora: string; ate?: string; titulo: string; emoji: string; descricao: string }[] = [
  { hora: "15h",    titulo: "Início dos shows",                 emoji: "🎤", descricao: "Abertura com Viviane Silva e banda." },
  { hora: "15h",    ate: "23h",   titulo: "Open de Chopp Brahma", emoji: "🍺", descricao: "Chopp liberado a festa toda." },
  { hora: "15h",    titulo: "Mesa de frios Cakes Savaris",      emoji: "🧀", descricao: "A partir das 15h, pra chegar beliscando." },
  { hora: "15h30",  ate: "19h30", titulo: "Bloquinho Kids",     emoji: "🎈", descricao: "Folia garantida pra criançada." },
  { hora: "17h",    ate: "23h",   titulo: "Bar aberto",         emoji: "🍹", descricao: "Abre às 17h e vai até as 23h." },
  { hora: "17h",    titulo: "Gelateria",                        emoji: "🍨", descricao: "Abre às 17h pra refrescar a folia." },
  { hora: "17h",    titulo: "Crepe",                            emoji: "🥞", descricao: "A partir das 17h, quentinho na hora." },
  { hora: "19h",    titulo: "Parabéns",                         emoji: "🎂", descricao: "Hora de cantar e soprar as velinhas!" },
  { hora: "19h",    titulo: "Bolos e doces Cakes Savaris",      emoji: "🍰", descricao: "A partir das 19h, pra adoçar a noite." },
];

const extras: { titulo: string; emoji: string }[] = [
  { titulo: "Cabine de fotos",         emoji: "📸" },
  { titulo: "Túnel de LED pra aquela foto especial", emoji: "💡" },
  { titulo: "Brinde Oca Wine",         emoji: "🍷" },
  { titulo: "Muito leque pra bater",   emoji: "🪭" },
  { titulo: "Pulseiras coloridas",     emoji: "🌈" },
  { titulo: "Óculos com LED",          emoji: "🕶️" },
  { titulo: "Glitter à vontade",       emoji: "✨" },
];

export default function ProgramacaoPage() {
  return (
    <div className="relative z-10 pt-24 sm:pt-28 pb-20 min-h-screen">

      {/* Cabeçalho */}
      <div className="max-w-5xl mx-auto px-5 text-center mb-10">
        <div className="section-label gold mb-4">
          <span className="font-outfit text-[9px] tracking-[0.45em] uppercase text-[rgba(255,215,0,0.78)]">
            08 Fev 2027 · Casa Holanda do Vale
          </span>
        </div>

        <SplitReveal
          as="h1"
          text="PROGRAMAÇÃO COMPLETA"
          className="font-cinzel font-black text-4xl sm:text-6xl lg:text-7xl tracking-wider text-[#FFE699] mb-5"
          style={{ textShadow: "0 0 30px rgba(255,215,0,0.18)" }}
        />

        <p className="font-cormorant italic text-xl sm:text-2xl text-[rgba(255,230,153,0.80)] leading-relaxed max-w-xl mx-auto">
          Do primeiro brinde ao último glitter.
        </p>
      </div>

      {/* Linha do tempo */}
      <div className="max-w-2xl mx-auto px-5">
        <ol className="relative">
          <span
            aria-hidden
            className="absolute left-[27px] sm:left-[31px] top-4 bottom-4 w-px"
            style={{ background: "linear-gradient(180deg, rgba(255,215,0,0.4), rgba(255,51,153,0.35), rgba(0,212,255,0.3))" }}
          />
          {programacao.map((p, i) => {
            const c = CORES[i % CORES.length];
            return (
              <li key={p.titulo} className="relative flex gap-4 sm:gap-5 mb-4 last:mb-0 fade-up" style={{ animationDelay: `${i * 0.06}s` }}>
                <span
                  className="relative z-10 shrink-0 w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center text-2xl sm:text-3xl select-none"
                  style={{ background: "rgba(0,0,0,0.75)", border: `1px solid ${c.border}`, boxShadow: `0 0 22px ${c.glow}` }}
                >
                  {p.emoji}
                </span>
                <TiltCard max={4} className="flex-1 rounded-2xl">
                  <div
                    className="glass-card rounded-2xl px-4 py-4 sm:px-6 sm:py-5"
                    style={{ border: `1px solid ${c.border}`, boxShadow: `0 0 28px ${c.glow}` }}
                  >
                    <p
                      className="font-cinzel font-black text-lg sm:text-xl whitespace-nowrap"
                      style={{ color: c.accent, textShadow: `0 0 14px ${c.glow}` }}
                    >
                      {p.hora}
                      {p.ate && (
                        <span className="font-outfit font-normal text-xs sm:text-sm tracking-[0.15em] uppercase opacity-80">
                          {" "}até {p.ate}
                        </span>
                      )}
                    </p>
                    <h2 className="font-outfit font-semibold text-base sm:text-lg leading-snug text-[#FFE699] mt-1">
                      {p.titulo}
                    </h2>
                    <p className="font-outfit text-xs sm:text-sm text-[rgba(255,230,153,0.72)] leading-snug mt-1">
                      {p.descricao}
                    </p>
                  </div>
                </TiltCard>
              </li>
            );
          })}
        </ol>

        {/* Ainda teremos */}
        <div className="mt-14 text-center">
          <div className="section-label gold mb-5">
            <span className="font-outfit text-[9px] tracking-[0.45em] uppercase text-[rgba(255,215,0,0.78)]">
              Ainda teremos
            </span>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5 sm:gap-3">
            {extras.map((e, i) => {
              const c = CORES[i % CORES.length];
              return (
                <div
                  key={e.titulo}
                  className="glass-card rounded-2xl px-3 py-4 flex flex-col items-center justify-center gap-2 fade-up w-[calc(50%-0.3125rem)] sm:w-[calc((100%-1.5rem)/3)]"
                  style={{ border: `1px solid ${c.border}`, boxShadow: `0 0 22px ${c.glow}`, animationDelay: `${i * 0.05}s` }}
                >
                  <span className="text-2xl sm:text-3xl select-none">{e.emoji}</span>
                  <span className="font-outfit font-semibold text-sm leading-snug" style={{ color: c.accent }}>{e.titulo}</span>
                </div>
              );
            })}
          </div>
          <p className="font-dancing text-2xl sm:text-3xl rainbow-text mt-8">
            Afinal, a vida sem brilho é sem graça!
          </p>
        </div>

        <div className="text-center mt-12">
          <Link href="/inscricao" className="cta-rainbow inline-flex items-center gap-2 px-8 py-4 rounded-full">
            <Sparkles className="w-4 h-4" />
            Confirmar presença
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
