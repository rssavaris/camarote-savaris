import { NextRequest, NextResponse } from "next/server";
import { aprovarTeste, lerPagamento, modoTeste, PREFIXO_REF, statusTeste } from "@/lib/mercadopago";
import { atualizarStatus, avisoPresente } from "@/lib/presentesDb";
import { avisarAdmin } from "@/lib/push";

export const dynamic = "force-dynamic";

const semCache = { "Cache-Control": "no-store" };

/** A tela pergunta aqui, de poucos em poucos segundos, se o Pix caiu. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id.startsWith("teste-")) {
    const status = modoTeste() ? statusTeste(id) : null;
    return NextResponse.json({ status: status ?? "not_found" }, { status: status ? 200 : 404, headers: semCache });
  }
  const mp = await lerPagamento(id);
  // Só responde pagamento de presente (a conta pode ter outros sistemas).
  if (!mp || !mp.referencia.startsWith(PREFIXO_REF)) {
    return NextResponse.json({ status: "not_found" }, { status: 404, headers: semCache });
  }
  const pago = await atualizarStatus(mp.id, mp.status).catch(() => null);
  if (pago) await avisarAdmin(avisoPresente(pago));
  return NextResponse.json({ status: mp.status }, { headers: semCache });
}

/** Modo de teste: finge que o Pix caiu. Em produção não faz nada. */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!modoTeste() || !aprovarTeste(id)) return NextResponse.json({ ok: false }, { status: 404 });
  const pago = await atualizarStatus(id, "approved").catch(() => null);
  if (pago) await avisarAdmin(avisoPresente(pago));
  return NextResponse.json({ ok: true, status: "approved" });
}
