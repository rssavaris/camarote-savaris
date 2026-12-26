import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { avisarAdmin } from "@/lib/push";
import { armazenamentoPronto, listarInscricoes, salvarInscricao, senhaAdminOk, type Inscricao } from "@/lib/inscricoes";
import { ESGOTADOS, TAMANHOS as LISTA_TAMANHOS } from "@/lib/tamanhos";

export const dynamic = "force-dynamic";

const TAMANHOS: readonly string[] = LISTA_TAMANHOS;
const txt = (v: unknown, max = 120) => String(v ?? "").trim().slice(0, max);
const so = (v: string) => v.replace(/\D/g, "");

/** Nova inscrição (formulário público). */
export async function POST(req: NextRequest) {
  if (!armazenamentoPronto()) {
    console.error("[inscricao] banco não configurado (KV_REST_API_URL / KV_REST_API_TOKEN)");
    return NextResponse.json({ erro: "As inscrições estão sendo configuradas. Tenta de novo daqui a pouco!" }, { status: 503 });
  }
  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ erro: "Dados inválidos." }, { status: 400 });
  }

  const ac = (b.acompanhante ?? null) as Record<string, unknown> | null;
  const criancas = Array.isArray(b.criancas) ? b.criancas.map(Number) : [];
  const selfie = typeof b.selfie === "string" && b.selfie.startsWith("data:image/") ? b.selfie : null;

  const i: Inscricao = {
    id: randomUUID(),
    nome: txt(b.nome, 100),
    cpf: txt(b.cpf, 14),
    whatsapp: txt(b.whatsapp, 15),
    email: txt(b.email, 120).toLowerCase(),
    tamanho: txt(b.tamanho, 2),
    cep: txt(b.cep, 9),
    rua: txt(b.rua),
    numero: txt(b.numero, 20),
    complemento: txt(b.complemento),
    bairro: txt(b.bairro),
    cidade: txt(b.cidade),
    uf: txt(b.uf, 2).toUpperCase(),
    referencia: txt(b.referencia, 200),
    acompanhante: ac
      ? { nome: txt(ac.nome, 100), cpf: txt(ac.cpf, 14), whatsapp: txt(ac.whatsapp, 15), tamanho: txt(ac.tamanho, 2) }
      : null,
    criancas: criancas.slice(0, 6),
    temSelfie: !!selfie,
    timestamp: new Date().toISOString(),
  };

  const faltando =
    i.nome.length < 3 || so(i.cpf).length !== 11 || so(i.whatsapp).length < 10 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(i.email) || !TAMANHOS.includes(i.tamanho) ||
    so(i.cep).length !== 8 || !i.rua || !i.bairro || !i.cidade || i.uf.length !== 2 ||
    (i.acompanhante && (i.acompanhante.nome.length < 3 || so(i.acompanhante.cpf).length !== 11 || !TAMANHOS.includes(i.acompanhante.tamanho))) ||
    i.criancas.some((n) => !Number.isInteger(n) || n < 0 || n > 17) ||
    (selfie && selfie.length > 400_000);
  if (faltando) return NextResponse.json({ erro: "Confere os campos obrigatórios e tenta de novo." }, { status: 400 });
  const esgotado = [i.tamanho, i.acompanhante?.tamanho].find((t) => t && ESGOTADOS.includes(t));
  if (esgotado) return NextResponse.json({ erro: `O tamanho ${esgotado} esgotou! Escolhe outro tamanho de abadá.` }, { status: 409 });

  try {
    const novo = await salvarInscricao(i, selfie);
    if (!novo) return NextResponse.json({ erro: "Esse CPF já está inscrito! Se precisar mudar algo, fala com a organização." }, { status: 409 });
  } catch (erro) {
    console.error("[inscricao] erro ao salvar:", erro instanceof Error ? erro.message : erro);
    return NextResponse.json({ erro: "Não deu pra salvar agora. Tenta de novo em instantes." }, { status: 500 });
  }
  const kids = i.criancas.length ? ` · ${i.criancas.length} ${i.criancas.length === 1 ? "criança" : "crianças"}` : "";
  await avisarAdmin({ titulo: "Nova inscrição 🎉", texto: `${i.nome} · abadá ${i.tamanho}${kids}`, tag: "inscricao" });
  return NextResponse.json({ ok: true }, { status: 201 });
}

/** Lista para o admin (exige a senha no cabeçalho x-admin-senha). */
export async function GET(req: NextRequest) {
  if (!senhaAdminOk(req.headers.get("x-admin-senha"))) return NextResponse.json({ erro: "Senha incorreta." }, { status: 401 });
  try {
    return NextResponse.json({ inscricoes: await listarInscricoes() }, { headers: { "Cache-Control": "no-store" } });
  } catch (erro) {
    console.error("[inscricao] erro ao listar:", erro instanceof Error ? erro.message : erro);
    return NextResponse.json({ erro: "Não deu pra carregar." }, { status: 500 });
  }
}
