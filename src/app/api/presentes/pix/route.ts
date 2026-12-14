import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { presentePorId, VALOR_MAX, VALOR_MIN } from "@/lib/presentes";
import { criarPix, criarPixTeste, modoTeste, PREFIXO_REF } from "@/lib/mercadopago";
import { registrarPix } from "@/lib/presentesDb";

export const dynamic = "force-dynamic";

/** Gera o Pix de um presente. O valor sai da lista do servidor, nunca do navegador. */
export async function POST(req: NextRequest) {
  let corpo: Record<string, unknown> = {};
  try {
    corpo = await req.json();
  } catch {
    /* corpo inválido */
  }
  const presente = presentePorId(String(corpo.presenteId ?? ""));
  const nome = String(corpo.nome ?? "").trim().slice(0, 80);
  const email = String(corpo.email ?? "").trim().toLowerCase().slice(0, 120);
  const mensagem = String(corpo.mensagem ?? "").trim().slice(0, 300);

  if (!presente) return NextResponse.json({ erro: "Presente não encontrado." }, { status: 400 });
  if (nome.length < 2) return NextResponse.json({ erro: "Coloca seu nome pra gente saber quem foi." }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ erro: "E-mail inválido." }, { status: 400 });

  // valor livre (Pix do coração): vem do navegador, então confere tudo aqui
  let valor = presente.preco;
  if (presente.livre) {
    const v = Number(String(corpo.valor ?? "").replace(",", "."));
    if (!Number.isFinite(v) || v < VALOR_MIN) return NextResponse.json({ erro: "O valor mínimo é R$ 1,00." }, { status: 400 });
    if (v > VALOR_MAX) return NextResponse.json({ erro: "O valor máximo é R$ 10.000,00." }, { status: 400 });
    valor = Math.round(v * 100) / 100;
  }
  const valorCentavos = Math.round(valor * 100);

  const registro = (id: string) =>
    registrarPix({
      id, presenteId: presente.id, presente: presente.nome, valor,
      nome, email, mensagem, status: "pending", criadoEm: new Date().toISOString(), pagoEm: null,
    }).catch((e) => console.error("[presentes] não gravou o registro:", e instanceof Error ? e.message : e));

  if (modoTeste()) {
    const t = criarPixTeste(valorCentavos);
    await registro(t.id);
    return NextResponse.json({ ...t, teste: true, valor });
  }

  const r = await criarPix({
    valorCentavos,
    descricao: `Presente Camarote Savaris: ${presente.nome}`,
    referencia: `${PREFIXO_REF}${presente.id}:${Date.now()}`,
    idempotencia: randomUUID(),
    pagador: { nome, email },
    metadata: { presente_id: presente.id, presente: presente.nome, de: nome, mensagem },
  });
  if ("erro" in r) return NextResponse.json(r, { status: 502 });
  await registro(r.id);
  return NextResponse.json({ ...r, teste: false, valor });
}
