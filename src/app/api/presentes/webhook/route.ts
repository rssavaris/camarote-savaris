import { NextRequest, NextResponse } from "next/server";
import { assinaturaValida, lerPagamento, PREFIXO_REF, segredoWebhookMP } from "@/lib/mercadopago";
import { atualizarStatus, avisoPresente } from "@/lib/presentesDb";
import { avisarAdmin } from "@/lib/push";

export const dynamic = "force-dynamic";

/**
 * Aviso do Mercado Pago de que um Pix de presente mudou de situação.
 *
 * Quem chama é o MP, então nada do corpo é levado a sério: só o id, e o
 * pagamento é relido na API com o nosso token. A assinatura x-signature é
 * conferida e vai pro log (o MP também manda IPN antigo sem assinatura;
 * barrar faria perder aviso). Responde 200 sempre: erro faz o MP repetir sem fim.
 *
 * O status vai para o registro de presentes (presentesDb), que aparece no /admin.
 */
export async function POST(req: NextRequest) {
  try {
    const url = req.nextUrl;
    let corpo: Record<string, unknown> = {};
    try {
      corpo = await req.json();
    } catch {
      /* IPN: sem corpo */
    }
    const dados = (corpo.data ?? {}) as { id?: unknown };
    const tipo = String(corpo.type ?? corpo.topic ?? url.searchParams.get("type") ?? url.searchParams.get("topic") ?? "");
    const dataId = String(url.searchParams.get("data.id") ?? dados.id ?? url.searchParams.get("id") ?? "");
    if (!dataId) return ok();

    const segredo = segredoWebhookMP();
    const assinatura = req.headers.get("x-signature");
    if (segredo && assinatura) {
      const valida = assinaturaValida({ assinatura, requestId: req.headers.get("x-request-id"), dataId, segredo });
      if (!valida) console.warn("[presentes][aviso] assinatura não confere — relendo na API", tipo, dataId);
    }

    if (!/payment/i.test(tipo)) return ok();
    const mp = await lerPagamento(dataId);
    if (!mp || !mp.referencia.startsWith(PREFIXO_REF)) return ok(); // outro sistema da mesma conta

    const m = mp.metadata;
    console.log(
      `[presentes][aviso] ${mp.status.toUpperCase()} · ${m.presente ?? mp.referencia} · R$ ${(mp.valorCentavos / 100).toFixed(2)} · de ${m.de ?? "?"}` +
        (m.mensagem ? ` · "${m.mensagem}"` : "") +
        ` · mp ${mp.id}`,
    );
    const txt = (v: unknown) => String(v ?? "");
    const pago = await atualizarStatus(mp.id, mp.status, {
      id: mp.id,
      presenteId: txt(m.presente_id) || mp.referencia.split(":")[1] || "",
      presente: txt(m.presente),
      valor: mp.valorCentavos / 100,
      nome: txt(m.de),
      email: "",
      mensagem: txt(m.mensagem),
      criadoEm: new Date().toISOString(),
    });
    if (pago) await avisarAdmin(avisoPresente(pago));
  } catch (erro) {
    console.error("[presentes][aviso] erro:", erro instanceof Error ? erro.message : erro);
  }
  return ok();
}

function ok() {
  return new NextResponse("ok", { status: 200, headers: { "Cache-Control": "no-store" } });
}
