import { NextRequest, NextResponse } from "next/server";
import { senhaAvisosOk } from "@/lib/inscricoes";
import { assinarPush, avisarAdmin, cancelarPush, chavePublicaPush, pushPronto } from "@/lib/push";

export const dynamic = "force-dynamic";

/** Chave pública pro navegador assinar. */
export async function GET() {
  return NextResponse.json({ chave: pushPronto() ? chavePublicaPush() : null });
}

/** Ativa este aparelho (precisa da senha do admin). Com {teste:true}, só manda um aviso de teste. */
export async function POST(req: NextRequest) {
  if (!senhaAvisosOk(req.headers.get("x-admin-senha"))) return NextResponse.json({ erro: "Senha incorreta." }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { teste?: boolean; assinatura?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } } };
  if (b.teste) {
    await avisarAdmin({ titulo: "Notificações ligadas ✨", texto: "Você vai receber aqui as inscrições e os presentes.", tag: "teste" });
    return NextResponse.json({ ok: true });
  }
  const s = b.assinatura;
  if (!s?.endpoint?.startsWith("https://") || !s.keys?.p256dh || !s.keys?.auth) {
    return NextResponse.json({ erro: "Assinatura inválida." }, { status: 400 });
  }
  await assinarPush({ endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } });
  return NextResponse.json({ ok: true });
}

/** Desliga este aparelho. */
export async function DELETE(req: NextRequest) {
  if (!senhaAvisosOk(req.headers.get("x-admin-senha"))) return NextResponse.json({ erro: "Senha incorreta." }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { endpoint?: string };
  if (b.endpoint) await cancelarPush(b.endpoint);
  return NextResponse.json({ ok: true });
}
