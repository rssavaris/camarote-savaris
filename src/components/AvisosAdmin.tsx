"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, BellRing, Loader2 } from "lucide-react";

type Estado = "carregando" | "sem-suporte" | "ios-instalar" | "negado" | "desligado" | "ligado";

function base64ParaBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Botão do admin que liga/desliga a notificação push neste aparelho. */
export default function AvisosAdmin({ senha }: { senha: string }) {
  const [estado, setEstado] = useState<Estado>("carregando");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    (async () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const instalado = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        setEstado(ios && !instalado ? "ios-instalar" : "sem-suporte");
        return;
      }
      if (Notification.permission === "denied") return setEstado("negado");
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      setEstado(sub ? "ligado" : "desligado");
      // mantém o servidor com a assinatura atual (ela pode ter sido trocada pelo navegador)
      if (sub) fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json", "x-admin-senha": senha }, body: JSON.stringify({ assinatura: sub.toJSON() }) });
    })().catch(() => setEstado("sem-suporte"));
  }, [senha]);

  async function ligar() {
    setOcupado(true);
    setErro("");
    try {
      const { chave } = await fetch("/api/push").then((r) => r.json());
      if (!chave) throw new Error("Notificações ainda não configuradas no servidor.");
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setEstado(perm === "denied" ? "negado" : "desligado");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ParaBytes(chave) }));
      const h = { "Content-Type": "application/json", "x-admin-senha": senha };
      const r = await fetch("/api/push", { method: "POST", headers: h, body: JSON.stringify({ assinatura: sub.toJSON() }) });
      if (!r.ok) throw new Error("Não deu pra ativar.");
      await fetch("/api/push", { method: "POST", headers: h, body: JSON.stringify({ teste: true }) });
      setEstado("ligado");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não deu pra ativar.");
    } finally {
      setOcupado(false);
    }
  }

  async function desligar() {
    setOcupado(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json", "x-admin-senha": senha }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setEstado("desligado");
    } finally {
      setOcupado(false);
    }
  }

  const texto: Record<Estado, string> = {
    carregando: "Verificando notificações...",
    "sem-suporte": "Este navegador não recebe notificações.",
    "ios-instalar": "No iPhone: toque em Compartilhar → “Adicionar à Tela de Início”, abra o app que apareceu e ative aqui.",
    negado: "Notificações bloqueadas. Libere nas configurações do navegador para este site.",
    desligado: "Receba um aviso no celular a cada inscrição nova e presente pago.",
    ligado: "Notificações ligadas neste aparelho.",
  };

  return (
    <div className="glass-card rounded-2xl px-4 py-4 mb-5 flex flex-wrap items-center gap-3" style={{ border: "1px solid rgba(255,215,0,0.15)" }}>
      {estado === "ligado" ? <BellRing className="w-5 h-5 text-[#39ff14]" /> : estado === "desligado" ? <Bell className="w-5 h-5 text-[#ffd700]" /> : <BellOff className="w-5 h-5 text-[rgba(255,230,153,0.6)]" />}
      <p className="font-outfit text-xs text-[rgba(255,230,153,0.85)] flex-1 min-w-[180px]">
        {texto[estado]}
        {erro && <span className="block text-[#ff6b9d] mt-1">{erro}</span>}
      </p>
      {estado === "desligado" && (
        <button onClick={ligar} disabled={ocupado} className="cta-rainbow px-5 py-2.5 rounded-full text-[0.7rem] inline-flex items-center gap-1.5 disabled:opacity-60">
          {ocupado && <Loader2 className="w-3 h-3 animate-spin" />} Ativar notificações
        </button>
      )}
      {estado === "ligado" && (
        <button onClick={desligar} disabled={ocupado} className="font-outfit text-[0.65rem] uppercase tracking-widest text-[rgba(255,230,153,0.7)] underline">
          Desligar
        </button>
      )}
    </div>
  );
}
