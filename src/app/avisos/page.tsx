"use client";

import { useEffect, useState } from "react";
import { Lock, LogOut } from "lucide-react";
import AvisosAdmin from "@/components/AvisosAdmin";

const CHAVE = "avisos-senha";

/**
 * Página só pra receber os avisos (inscrição nova e presente pago) no celular.
 * A senha daqui (AVISOS_SENHA) não abre nada do admin: só liga a notificação.
 */
export default function AvisosPage() {
  const [senha, setSenha] = useState("");
  const [entrou, setEntrou] = useState(false);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    const s = localStorage.getItem(CHAVE);
    if (s) {
      setSenha(s);
      setEntrou(true);
    }
  }, []);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setCarregando(true);
    setErro("");
    // confere a senha sem ligar nada: assinatura vazia responde 400 se a senha vale, 401 se não
    const r = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-senha": senha }, body: "{}" });
    setCarregando(false);
    if (r.status === 401) return setErro("Senha incorreta.");
    localStorage.setItem(CHAVE, senha);
    setEntrou(true);
  }

  function sair() {
    localStorage.removeItem(CHAVE);
    setEntrou(false);
    setSenha("");
  }

  return (
    <div className="relative z-10 pt-28 sm:pt-36 pb-20 min-h-screen">
      <div className="max-w-md mx-auto px-5">
        <div className="text-center mb-8">
          <h1 className="font-cinzel font-black text-3xl sm:text-4xl tracking-wider text-[#FFE699] mb-1">AVISOS</h1>
          <p className="font-outfit text-[10px] tracking-[0.35em] uppercase text-[rgba(255,230,153,0.74)]">Camarote Savaris</p>
          <p className="font-outfit text-sm text-[rgba(255,230,153,0.8)] mt-4">
            Receba no celular cada inscrição nova e cada presente que cair.
          </p>
        </div>

        {!entrou ? (
          <form onSubmit={entrar} className="glass-card rounded-2xl p-6 space-y-4 text-center" style={{ border: "1px solid rgba(255,215,0,0.18)" }}>
            <Lock className="w-6 h-6 mx-auto text-[#ffd700]" />
            <input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="Senha dos avisos"
              autoComplete="current-password"
              className="w-full px-4 py-3.5 bg-[rgba(0,0,0,0.5)] border border-[rgba(201,168,76,0.28)] rounded-xl text-[#FFE699] font-outfit text-base placeholder:text-[rgba(255,230,153,0.45)] focus:outline-none focus:border-[rgba(255,51,153,0.5)]"
            />
            {erro && <p className="font-outfit text-xs text-[#ff6b9d]">{erro}</p>}
            <button type="submit" disabled={carregando || !senha} className="cta-rainbow w-full py-3.5 rounded-full disabled:opacity-50">
              {carregando ? "Entrando..." : "Entrar"}
            </button>
          </form>
        ) : (
          <>
            <AvisosAdmin senha={senha} />
            <button onClick={sair} className="mx-auto flex items-center gap-1.5 font-outfit text-[0.65rem] uppercase tracking-widest text-[rgba(255,230,153,0.7)]">
              <LogOut className="w-3 h-3" /> Sair
            </button>
          </>
        )}
      </div>
    </div>
  );
}
