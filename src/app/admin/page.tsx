"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import AvisosAdmin from "@/components/AvisosAdmin";
import Link from "next/link";
import { Search, Download, Users, RefreshCw, Image as ImageIcon, Shirt, BarChart2, Baby, Lock, X, LogOut, Gift } from "lucide-react";

interface Inscricao {
  id: string;
  nome: string;
  cpf: string;
  whatsapp: string;
  email: string;
  tamanho: string;
  cep: string;
  rua: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
  referencia: string;
  acompanhante: { nome: string; cpf: string; whatsapp: string; tamanho: string } | null;
  criancas: number[];
  temSelfie: boolean;
  timestamp: string;
}

interface Presente {
  id: string;
  presente: string;
  valor: number;
  nome: string;
  email: string;
  mensagem: string;
  status: string;
  criadoEm: string;
  pagoEm: string | null;
}

const STATUS: Record<string, { txt: string; cor: string }> = {
  approved: { txt: "Pago", cor: "#39ff14" },
  pending: { txt: "Aguardando", cor: "#ffd700" },
  in_process: { txt: "Aguardando", cor: "#ffd700" },
  rejected: { txt: "Recusado", cor: "#ff6b9d" },
  cancelled: { txt: "Expirou", cor: "rgba(255,230,153,0.5)" },
  expired: { txt: "Expirou", cor: "rgba(255,230,153,0.5)" },
};
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function baixarCSV(nome: string, cab: string[], linhas: unknown[][]) {
  const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const txt = "\uFEFF" + [cab, ...linhas].map((l) => l.map(q).join(";")).join("\n");
  const url = URL.createObjectURL(new Blob([txt], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  URL.revokeObjectURL(url);
}

const TAMANHOS = [
  { tamanho: "P",  color: "#00d4ff" },
  { tamanho: "M",  color: "#ff3399" },
  { tamanho: "G",  color: "#ffd700" },
  { tamanho: "GG", color: "#7b61ff" },
];

const CHAVE = "admin-senha";
const idadeTxt = (n: number) => `${n} ${n === 1 ? "ano" : "anos"}`;

export default function AdminPage() {
  const [senha, setSenha] = useState("");
  const [entrou, setEntrou] = useState(false);
  const [erro, setErro] = useState("");
  const [lista, setLista] = useState<Inscricao[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [foto, setFoto] = useState<{ nome: string; src: string } | null>(null);
  const [presentes, setPresentes] = useState<Presente[]>([]);
  const [soPagos, setSoPagos] = useState(true);
  const [toasts, setToasts] = useState<{ id: string; titulo: string; texto: string }[]>([]);
  const conhecidos = useRef<Set<string> | null>(null); // ids já vistos (inscrições + presentes pagos)

  const avisarNaTela = useCallback((titulo: string, texto: string) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, titulo, texto }].slice(-4));
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 9000);
  }, []);

  const load = useCallback(async (s: string) => {
    setLoading(true);
    setErro("");
    try {
      const res = await fetch("/api/inscricao", { headers: { "x-admin-senha": s }, cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        localStorage.removeItem(CHAVE);
        setEntrou(false);
        setErro("Senha incorreta.");
        return;
      }
      if (!res.ok) throw new Error(data.erro || "Não deu pra carregar.");
      localStorage.setItem(CHAVE, s);
      setEntrou(true);
      const novaLista: Inscricao[] = data.inscricoes ?? [];
      const rp = await fetch("/api/presentes/lista", { headers: { "x-admin-senha": s }, cache: "no-store" });
      const jp = await rp.json().catch(() => ({}));
      const novosPresentes: Presente[] = jp.presentes ?? [];
      // aviso na tela do que chegou desde a última olhada
      const ids = new Set([...novaLista.map((c) => "i" + c.id), ...novosPresentes.filter((p) => p.status === "approved").map((p) => "p" + p.id)]);
      if (conhecidos.current) {
        for (const c of novaLista) if (!conhecidos.current.has("i" + c.id)) avisarNaTela("Nova inscrição 🎉", `${c.nome} · abadá ${c.tamanho}`);
        for (const p of novosPresentes)
          if (p.status === "approved" && !conhecidos.current.has("p" + p.id))
            avisarNaTela(`Presente recebido: ${brl(p.valor)} 🎁`, `${p.nome} · ${p.presente}${p.mensagem ? ` · “${p.mensagem}”` : ""}`);
      }
      conhecidos.current = ids;
      setLista(novaLista);
      setPresentes(novosPresentes);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não deu pra carregar.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const s = localStorage.getItem(CHAVE);
    if (s !== null) {
      setSenha(s);
      load(s);
    }
  }, [load]);

  // com o painel aberto: confere a cada 30 s e na hora que chega uma notificação push
  useEffect(() => {
    if (!entrou) return;
    const t = setInterval(() => load(senha), 30000);
    const msg = (e: MessageEvent) => e.data?.tipo === "aviso" && load(senha);
    navigator.serviceWorker?.addEventListener("message", msg);
    return () => {
      clearInterval(t);
      navigator.serviceWorker?.removeEventListener("message", msg);
    };
  }, [entrou, senha, load]);

  async function verSelfie(c: Inscricao) {
    const r = await fetch(`/api/inscricao/selfie?cpf=${encodeURIComponent(c.cpf)}`, { headers: { "x-admin-senha": senha } });
    const j = await r.json().catch(() => ({}));
    if (j.selfie) setFoto({ nome: c.nome, src: j.selfie });
  }

  function sair() {
    localStorage.removeItem(CHAVE);
    setEntrou(false);
    setSenha("");
    setLista([]);
  }

  const termo = search.toLowerCase();
  const filtered = lista.filter(
    (c) =>
      c.nome.toLowerCase().includes(termo) ||
      c.email.toLowerCase().includes(termo) ||
      (c.acompanhante?.nome.toLowerCase().includes(termo) ?? false),
  );

  // números de verdade, calculados das inscrições
  const acompanhantes = lista.filter((c) => c.acompanhante).length;
  const totalCriancas = lista.reduce((n, c) => n + c.criancas.length, 0);
  const selfies = lista.filter((c) => c.temSelfie).length;
  const abadas = lista.length + acompanhantes;
  const porTamanho = TAMANHOS.map((t) => {
    const qtde =
      lista.filter((c) => c.tamanho === t.tamanho).length +
      lista.filter((c) => c.acompanhante?.tamanho === t.tamanho).length;
    return { ...t, qtde, pct: abadas ? Math.round((qtde / abadas) * 100) : 0 };
  });
  const stats = [
    { label: "Inscrições", value: lista.length, icon: Users, color: "#ffd700", sub: "titulares" },
    { label: "Abadás", value: abadas, icon: Shirt, color: "#ff3399", sub: "a produzir" },
    { label: "Crianças", value: totalCriancas, icon: Baby, color: "#00d4ff", sub: `${lista.filter((c) => c.criancas.length).length} famílias` },
    { label: "Selfies", value: selfies, icon: ImageIcon, color: "#39ff14", sub: lista.length ? `${Math.round((selfies / lista.length) * 100)}% com foto` : "—" },
  ];

  function exportCSV() {
    const cab = [
      "Nome", "CPF", "WhatsApp", "E-mail", "Tamanho", "CEP", "Endereço", "Bairro", "Cidade", "UF", "Referência",
      "Acompanhante", "CPF acompanhante", "WhatsApp acompanhante", "Tamanho acompanhante",
      "Qtd crianças", "Idades", "Selfie", "Data",
    ];
    const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const linhas = lista.map((c) =>
      [
        c.nome, c.cpf, c.whatsapp, c.email, c.tamanho, c.cep,
        `${c.rua}, ${c.numero}${c.complemento ? ` - ${c.complemento}` : ""}`, c.bairro, c.cidade, c.uf, c.referencia,
        c.acompanhante?.nome, c.acompanhante?.cpf, c.acompanhante?.whatsapp, c.acompanhante?.tamanho,
        c.criancas.length, c.criancas.map(idadeTxt).join(" / "), c.temSelfie ? "sim" : "não",
        new Date(c.timestamp).toLocaleString("pt-BR"),
      ].map(q).join(";"),
    );
    const blob = new Blob(["﻿" + cab.map(q).join(";") + "\n" + linhas.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "inscricoes-camarote-savaris.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const cabecalho = (
    <div className="text-center mb-10">
      <div className="section-label gold mb-3">
        <span className="font-outfit text-[9px] tracking-[0.45em] uppercase text-[rgba(255,215,0,0.75)]">Dashboard</span>
      </div>
      <h1 className="font-cinzel font-black text-3xl sm:text-5xl tracking-wider text-[#FFE699] mb-1" style={{ textShadow: "0 0 24px rgba(255,215,0,0.22)" }}>
        PAINEL ADMIN
      </h1>
      <p className="font-outfit text-[10px] tracking-[0.35em] uppercase text-[rgba(255,230,153,0.74)]">Camarote Savaris · Inscrições</p>
      <div className="gold-divider w-16 mx-auto mt-4" />
    </div>
  );

  if (!entrou) {
    return (
      <div className="relative z-10 pt-28 sm:pt-36 pb-20 min-h-screen">
        <div className="max-w-sm mx-auto px-5">
          {cabecalho}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              load(senha);
            }}
            className="glass-card rounded-2xl p-6 space-y-4 text-center"
            style={{ border: "1px solid rgba(255,215,0,0.18)" }}
          >
            <Lock className="w-6 h-6 mx-auto text-[#ffd700]" />
            <input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="Senha do admin"
              autoComplete="current-password"
              className="w-full px-4 py-3.5 bg-[rgba(0,0,0,0.5)] border border-[rgba(201,168,76,0.28)] rounded-xl text-[#FFE699] font-outfit text-base placeholder:text-[rgba(255,230,153,0.45)] focus:outline-none focus:border-[rgba(255,51,153,0.5)]"
            />
            {erro && <p className="font-outfit text-xs text-[#ff6b9d]">{erro}</p>}
            <button type="submit" disabled={loading} className="cta-rainbow w-full py-3.5 rounded-full disabled:opacity-50">
              {loading ? "Entrando..." : "Entrar"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="relative z-10 pt-28 sm:pt-36 pb-20 min-h-screen">
      <div className="max-w-7xl mx-auto px-5">
        {cabecalho}

        <AvisosAdmin senha={senha} />

        {/* Números */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          {stats.map(({ label, value, icon: Icon, color, sub }) => (
            <div key={label} className="glass-card rounded-2xl px-4 py-5" style={{ border: `1px solid ${color}22`, boxShadow: `0 0 20px ${color}08` }}>
              <Icon className="w-4 h-4 mb-3" style={{ color, filter: `drop-shadow(0 0 5px ${color}90)` }} />
              <p className="font-outfit text-[9px] tracking-[0.25em] uppercase text-[rgba(255,230,153,0.75)] mb-1">{label}</p>
              <p className="font-cinzel font-black text-2xl sm:text-3xl leading-none mb-1" style={{ color, textShadow: `0 0 16px ${color}50` }}>
                {value}
              </p>
              <p className="font-outfit text-[9px] text-[rgba(255,230,153,0.71)]">{sub}</p>
            </div>
          ))}
        </div>

        {/* Tamanhos */}
        <div className="glass-card rounded-2xl p-5 sm:p-6 mb-5" style={{ border: "1px solid rgba(255,51,153,0.12)" }}>
          <h3 className="font-cinzel text-xs font-bold tracking-[0.2em] uppercase text-[#FFE699] mb-5 flex items-center gap-2">
            <BarChart2 className="w-3.5 h-3.5 text-[#ff3399]" />
            Abadás por tamanho
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {porTamanho.map(({ tamanho, qtde, pct, color }) => (
              <div key={tamanho} className="text-center">
                <p className="font-cinzel font-black text-2xl mb-0.5" style={{ color, textShadow: `0 0 12px ${color}60` }}>{tamanho}</p>
                <p className="font-outfit text-[10px] text-[rgba(255,230,153,0.75)] mb-2.5">{qtde} unid.</p>
                <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.06)" }}>
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${color}80, ${color})` }} />
                </div>
                <p className="font-outfit text-[9px] text-[rgba(255,230,153,0.72)] mt-1.5">{pct}%</p>
              </div>
            ))}
          </div>
        </div>

        {/* Ações */}
        <div className="flex flex-wrap items-center justify-end gap-2 mb-4">
          <button onClick={() => load(senha)} className="btn-neon flex items-center gap-1.5 px-3.5 py-2" style={{ fontSize: "0.65rem" }}>
            <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
            Atualizar
          </button>
          <button onClick={exportCSV} disabled={lista.length === 0} className="btn-gold flex items-center gap-1.5 px-3.5 py-2 disabled:opacity-30" style={{ fontSize: "0.65rem" }}>
            <Download className="w-3 h-3" />
            Exportar planilha
          </button>
          <button onClick={sair} className="flex items-center gap-1.5 px-3.5 py-2 font-outfit text-[0.65rem] uppercase tracking-widest text-[rgba(255,230,153,0.7)]">
            <LogOut className="w-3 h-3" />
            Sair
          </button>
        </div>
        {erro && <p className="font-outfit text-xs text-[#ff6b9d] mb-3">{erro}</p>}

        {/* Busca */}
        <div className="relative mb-5">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[rgba(255,230,153,0.71)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome ou e-mail..."
            className="w-full pl-10 pr-4 py-3 bg-[rgba(0,0,0,0.4)] border border-[rgba(201,168,76,0.1)] rounded-xl text-[#FFE699] font-outfit text-sm placeholder:text-[rgba(255,230,153,0.66)] focus:outline-none focus:border-[rgba(255,51,153,0.4)]"
          />
        </div>

        {/* Tabela */}
        {filtered.length === 0 ? (
          <div className="text-center py-16">
            <span className="font-outfit text-sm text-[rgba(255,230,153,0.72)]">
              {search ? "Nenhum resultado encontrado." : "Nenhuma inscrição ainda."}
            </span>
          </div>
        ) : (
          <div className="glass-card rounded-2xl overflow-hidden" style={{ border: "1px solid rgba(255,51,153,0.15)" }}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                    {["Nome", "CPF", "WhatsApp", "Tamanho", "Crianças", "Cidade", "Selfie", "Data"].map((h) => (
                      <th key={h} className="px-4 py-3.5 text-left font-outfit text-[9px] tracking-[0.25em] uppercase text-[rgba(255,230,153,0.74)]">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((c, i) => (
                    <tr key={c.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.03)", background: i % 2 === 0 ? "rgba(255,255,255,0.008)" : "transparent" }}>
                      <td className="px-4 py-3 font-outfit">
                        <p className="font-medium text-[#FFE699] whitespace-nowrap">{c.nome}</p>
                        <p className="text-[11px] text-[rgba(255,230,153,0.6)]">{c.email}</p>
                      </td>
                      <td className="px-4 py-3 font-outfit text-[rgba(255,230,153,0.77)] text-xs whitespace-nowrap">{c.cpf}</td>
                      <td className="px-4 py-3 font-outfit text-[rgba(255,230,153,0.77)] text-xs whitespace-nowrap">{c.whatsapp}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex px-2.5 py-1 rounded-full text-[10px] font-cinzel font-black" style={{ border: "1px solid rgba(255,51,153,0.28)", color: "#ff3399", background: "rgba(255,51,153,0.07)" }}>
                          {c.tamanho}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-outfit text-xs text-[rgba(255,230,153,0.77)] whitespace-nowrap">
                        {c.criancas.length ? `${c.criancas.length}: ${c.criancas.map(idadeTxt).join(", ")}` : "—"}
                      </td>
                      <td className="px-4 py-3 font-outfit text-xs text-[rgba(255,230,153,0.77)] whitespace-nowrap">{c.cidade}/{c.uf}</td>
                      <td className="px-4 py-3">
                        {c.temSelfie ? (
                          <button onClick={() => verSelfie(c)} className="text-[10px] font-outfit underline" style={{ color: "#39ff14" }}>
                            Ver foto
                          </button>
                        ) : (
                          <span className="text-[10px] font-outfit text-[rgba(255,230,153,0.6)]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-outfit text-[rgba(255,230,153,0.71)] text-xs whitespace-nowrap">
                        {new Date(c.timestamp).toLocaleDateString("pt-BR")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Presentes */}
        <PresentesSecao presentes={presentes} soPagos={soPagos} setSoPagos={setSoPagos} />

        <div className="text-center mt-10">
          <Link href="/" className="font-outfit text-[10px] tracking-widest uppercase text-[rgba(255,230,153,0.70)] hover:text-[rgba(255,230,153,0.86)]">
            ← Voltar
          </Link>
        </div>
      </div>

      {/* avisos na tela */}
      <div className="fixed top-20 right-3 left-3 sm:left-auto sm:w-96 z-[110] space-y-2 pointer-events-none">
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto rounded-2xl px-4 py-3 fade-up" style={{ background: "rgba(10,6,14,0.96)", border: "1px solid rgba(255,215,0,0.4)", boxShadow: "0 0 30px rgba(255,51,153,0.25)" }}>
            <p className="font-outfit font-semibold text-sm text-[#FFE699]">{t.titulo}</p>
            <p className="font-outfit text-xs text-[rgba(255,230,153,0.85)] mt-0.5">{t.texto}</p>
          </div>
        ))}
      </div>

      {foto && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/85" onClick={() => setFoto(null)}>
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setFoto(null)} aria-label="Fechar" className="absolute -top-3 -right-3 p-1.5 rounded-full bg-black border border-[rgba(255,215,0,0.4)] text-[#FFE699]">
              <X className="w-4 h-4" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={foto.src} alt={`Selfie de ${foto.nome}`} className="max-h-[80vh] max-w-[90vw] rounded-2xl" />
            <a href={foto.src} download={`selfie-${foto.nome}.jpg`} className="block text-center mt-3 font-outfit text-xs text-[#ffd700] underline">
              Baixar foto
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

function PresentesSecao({ presentes, soPagos, setSoPagos }: { presentes: Presente[]; soPagos: boolean; setSoPagos: (v: boolean) => void }) {
  const pagos = presentes.filter((p) => p.status === "approved");
  const total = pagos.reduce((n, p) => n + p.valor, 0);
  const vis = soPagos ? pagos : presentes;
  const data = (p: Presente) => new Date(p.pagoEm ?? p.criadoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

  function exportar() {
    baixarCSV(
      "presentes-camarote-savaris.csv",
      ["Data", "De", "E-mail", "Presente", "Valor", "Situação", "Mensagem", "Id Mercado Pago"],
      presentes.map((p) => [data(p), p.nome, p.email, p.presente, p.valor.toFixed(2).replace(".", ","), STATUS[p.status]?.txt ?? p.status, p.mensagem, p.id]),
    );
  }

  return (
    <div className="mt-12">
      <h2 className="font-cinzel text-sm font-bold tracking-[0.2em] uppercase text-[#FFE699] mb-4 flex items-center gap-2">
        <Gift className="w-4 h-4 text-[#ff3399]" />
        Presentes (Pix)
      </h2>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="glass-card rounded-2xl px-4 py-5" style={{ border: "1px solid rgba(57,255,20,0.15)" }}>
          <p className="font-outfit text-[9px] tracking-[0.25em] uppercase text-[rgba(255,230,153,0.75)] mb-1">Recebido</p>
          <p className="font-cinzel font-black text-2xl sm:text-3xl" style={{ color: "#39ff14" }}>{brl(total)}</p>
        </div>
        <div className="glass-card rounded-2xl px-4 py-5" style={{ border: "1px solid rgba(255,51,153,0.15)" }}>
          <p className="font-outfit text-[9px] tracking-[0.25em] uppercase text-[rgba(255,230,153,0.75)] mb-1">Presentes pagos</p>
          <p className="font-cinzel font-black text-2xl sm:text-3xl" style={{ color: "#ff3399" }}>{pagos.length}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 mb-3">
        <label className="flex items-center gap-1.5 font-outfit text-[0.7rem] text-[rgba(255,230,153,0.8)] mr-auto">
          <input type="checkbox" checked={soPagos} onChange={(e) => setSoPagos(e.target.checked)} />
          Só os pagos
        </label>
        <button onClick={exportar} disabled={presentes.length === 0} className="btn-gold flex items-center gap-1.5 px-3.5 py-2 disabled:opacity-30" style={{ fontSize: "0.65rem" }}>
          <Download className="w-3 h-3" />
          Exportar presentes
        </button>
      </div>
      {vis.length === 0 ? (
        <p className="text-center py-10 font-outfit text-sm text-[rgba(255,230,153,0.72)]">Nenhum presente {soPagos ? "pago " : ""}ainda.</p>
      ) : (
        <div className="space-y-2.5">
          {vis.map((p) => {
            const st = STATUS[p.status] ?? { txt: p.status, cor: "rgba(255,230,153,0.6)" };
            return (
              <div key={p.id} className="glass-card rounded-2xl px-4 py-3.5" style={{ border: "1px solid rgba(255,215,0,0.12)" }}>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <p className="font-outfit font-medium text-[#FFE699]">{p.nome || "—"}</p>
                  <p className="font-outfit text-xs text-[rgba(255,230,153,0.75)]">{p.presente}</p>
                  <p className="font-cinzel font-black text-sm ml-auto" style={{ color: "#ffd700" }}>{brl(p.valor)}</p>
                </div>
                {p.mensagem && <p className="font-outfit text-sm italic text-[rgba(255,230,153,0.9)] mt-1.5">“{p.mensagem}”</p>}
                <div className="flex gap-3 mt-1.5 font-outfit text-[10px] text-[rgba(255,230,153,0.6)]">
                  <span style={{ color: st.cor }}>{st.txt}</span>
                  <span>{data(p)}</span>
                  {p.email && <span>{p.email}</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
