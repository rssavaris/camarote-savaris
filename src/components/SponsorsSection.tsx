import Image from "next/image";
import { SPONSORS } from "@/lib/sponsors";
import SplitReveal from "@/components/SplitReveal";
import TiltCard from "@/components/TiltCard";
import Reveal from "@/components/Reveal";

/**
 * Grade: 2 colunas no celular, 3 no desktop (6 trilhas, cada logo ocupa 2).
 * A última linha incompleta fica centralizada, seja qual for o número de logos.
 */
function classeDoLogo(i: number, total: number): string {
  const c = ["md:col-span-2"];
  // celular: sobrou 1 sozinho no fim -> centraliza com metade da largura
  if (total % 2 === 1 && i === total - 1) c.push("col-span-2 justify-self-center w-[calc(50%-0.375rem)] sm:w-[calc(50%-0.5rem)] md:w-full md:justify-self-auto");
  // desktop: última linha com 1 ou 2 logos -> empurra o primeiro dela pro meio
  const resto = total % 3;
  if (resto === 1 && i === total - 1) c.push("md:col-start-3");
  if (resto === 2 && i === total - 2) c.push("md:col-start-2");
  return c.join(" ");
}

// Seção de destaque dos patrocinadores na home.
export default function SponsorsSection() {
  return (
    <section className="relative z-10 py-14 sm:py-20">
      <div className="max-w-5xl mx-auto px-5 text-center">
        <div className="section-label gold mb-4">
          <span className="font-outfit text-[9px] tracking-[0.45em] uppercase" style={{ color: "rgba(255,215,0,0.8)" }}>
            Patrocinadores oficiais
          </span>
        </div>
        <SplitReveal
          text="QUEM FAZ A FESTA BRILHAR"
          className="font-cinzel font-black text-3xl sm:text-5xl tracking-wider text-[#FFE699] mb-3"
          style={{ textShadow: "0 0 30px rgba(255,215,0,0.15)" }}
        />
        <p className="font-cormorant italic text-lg sm:text-xl max-w-md mx-auto mb-12" style={{ color: "rgba(255,230,153,0.8)" }}>
          Marcas que acreditam na folia e fazem o Camarote Savaris acontecer.
        </p>

        <div className="grid grid-cols-2 md:grid-cols-6 gap-3 sm:gap-4">
          {SPONSORS.map((s, i) => (
            <Reveal
              key={s.name}
              delay={i * 0.07}
              className={classeDoLogo(i, SPONSORS.length)}
            >
              <TiltCard max={7} className="rounded-2xl h-full">
                <div
                  className="glass-card gold-border-glow rounded-2xl flex items-center justify-center h-24 sm:h-32 px-5"
                >
                  <Image
                    src={s.src}
                    alt={s.name}
                    width={s.w}
                    height={s.h}
                    sizes="(max-width: 768px) 45vw, 220px"
                    style={{ height: "auto", width: "auto", maxHeight: Math.min(Math.round(s.show * 1.05), 84), maxWidth: "88%" }}
                  />
                </div>
              </TiltCard>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
