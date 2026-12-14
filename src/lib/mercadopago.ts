import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/*
 * Pix dos presentes pelo Mercado Pago — mesmo esquema da agremiação (organizador).
 *
 * Variáveis de ambiente (na Vercel: Settings → Environment Variables; local: .env.local). NUNCA commitar:
 *   MP_ACCESS_TOKEN          token de produção da conta que recebe (APP_USR-...)
 *   MP_WEBHOOK_SECRET        segredo do webhook (painel do MP → Webhooks), confere o x-signature
 *   PRESENTES_WEBHOOK_URL    opcional; padrão: https://<domínio de produção da Vercel>/api/presentes/webhook
 *
 * Sem token e fora de produção roda em MODO DE TESTE: gera um Pix de mentira e a tela
 * oferece "simular pagamento". Em produção sem token, avisa que o Pix não foi configurado.
 *
 * Não tem banco: o próprio Mercado Pago é a fonte da verdade. A tela consulta o
 * pagamento pelo id e o webhook relê na API (nunca confia no corpo do aviso).
 */

const API = "https://api.mercadopago.com";
export const PREFIXO_REF = "presente:"; // external_reference: presente:<id>:<carimbo>

export const tokenMP = () => String(process.env.MP_ACCESS_TOKEN ?? "").trim();
export const segredoWebhookMP = () => String(process.env.MP_WEBHOOK_SECRET ?? "").trim();
export const modoTeste = () => !tokenMP() && process.env.NODE_ENV !== "production";

/** URL pública do aviso. Localhost o MP recusa, então fora da Vercel vai sem aviso (a tela consulta sozinha). */
export function urlDoAviso(): string | undefined {
  const manual = String(process.env.PRESENTES_WEBHOOK_URL ?? "").trim();
  if (manual) return manual;
  const site = String(process.env.SITE_URL ?? "").trim().replace(/\/+$/, "");
  if (site.startsWith("https://")) return `${site}/api/presentes/webhook`;
  const dominio = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return dominio ? `https://${dominio}/api/presentes/webhook` : undefined;
}

/** Data no fuso de Brasília com offset, formato que o MP aceita em date_of_expiration. */
export function expiraEmMinutos(min: number): string {
  const d = new Date(Date.now() + min * 60_000 - 3 * 3600_000);
  return d.toISOString().replace("Z", "-03:00");
}

type Resposta = { status: number; json: Record<string, unknown> | null };

async function chamar(
  caminho: string,
  { metodo = "GET", corpo, idempotencia }: { metodo?: string; corpo?: unknown; idempotencia?: string } = {},
): Promise<Resposta> {
  const token = tokenMP();
  if (!token) return { status: 0, json: null };
  try {
    const headers: Record<string, string> = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
    if (idempotencia) headers["X-Idempotency-Key"] = idempotencia;
    const r = await fetch(API + caminho, {
      method: metodo,
      headers,
      body: corpo ? JSON.stringify(corpo) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    let json: Record<string, unknown> | null = null;
    try {
      json = (await r.json()) as Record<string, unknown>;
    } catch {
      /* corpo vazio */
    }
    return { status: r.status, json };
  } catch (erro) {
    console.error("[presentes][mp] falha de rede:", erro instanceof Error ? erro.message : erro);
    return { status: 0, json: null };
  }
}

export type PixCriado = { id: string; qrCode: string | null; qrCodeBase64: string | null; expiraEm: string | null };

export async function criarPix(p: {
  valorCentavos: number;
  descricao: string;
  referencia: string;
  idempotencia: string;
  pagador: { email: string; nome: string };
  metadata: Record<string, string>;
}): Promise<PixCriado | { erro: string }> {
  if (!tokenMP()) {
    console.error("[presentes][mp] MP_ACCESS_TOKEN ausente");
    return { erro: "O Pix ainda está sendo configurado. Tenta de novo daqui a pouco!" };
  }
  const partes = p.pagador.nome.trim().split(/\s+/).filter(Boolean);
  const r = await chamar("/v1/payments", {
    metodo: "POST",
    idempotencia: p.idempotencia,
    corpo: {
      transaction_amount: p.valorCentavos / 100,
      description: p.descricao.slice(0, 250),
      payment_method_id: "pix",
      external_reference: p.referencia,
      notification_url: urlDoAviso(),
      date_of_expiration: expiraEmMinutos(30),
      metadata: p.metadata,
      payer: {
        email: p.pagador.email,
        first_name: partes[0] ?? "Convidado",
        last_name: partes.slice(1).join(" ") || "Camarote",
      },
    },
  });
  const j = r.json;
  if (r.status >= 300 || r.status === 0 || !j || !j.id) {
    const causa = Array.isArray(j?.cause) ? (j.cause[0] as { description?: string })?.description : undefined;
    const motivo = (j?.message as string) || causa || "sem resposta do Mercado Pago";
    console.error("[presentes][mp] Pix recusado:", r.status, motivo);
    return { erro: `Não deu pra gerar o Pix agora (${motivo}). Tenta de novo em instantes.` };
  }
  const tx = ((j.point_of_interaction as Record<string, unknown> | undefined)?.transaction_data ?? {}) as Record<string, string | undefined>;
  return {
    id: String(j.id),
    qrCode: tx.qr_code ?? null,
    qrCodeBase64: tx.qr_code_base64 ?? null,
    expiraEm: typeof j.date_of_expiration === "string" ? j.date_of_expiration : null,
  };
}

export type PagamentoMP = {
  id: string;
  status: string; // pending | approved | rejected | cancelled | expired ...
  referencia: string;
  valorCentavos: number;
  metadata: Record<string, unknown>;
};

/** Relê o pagamento na API: a fonte da verdade, nunca o corpo do aviso. */
export async function lerPagamento(id: string): Promise<PagamentoMP | null> {
  if (!/^\d+$/.test(id)) return null;
  const r = await chamar(`/v1/payments/${id}`);
  if (r.status !== 200 || !r.json) return null;
  return {
    id: String(r.json.id),
    status: String(r.json.status ?? ""),
    referencia: String(r.json.external_reference ?? ""),
    valorCentavos: Math.round(Number(r.json.transaction_amount ?? 0) * 100),
    metadata: (r.json.metadata as Record<string, unknown>) ?? {},
  };
}

/**
 * Confere o x-signature do aviso ("ts=...,v1=<hex>"). Assina-se
 * `id:<data.id>;request-id:<x-request-id>;ts:<ts>;` com HMAC-SHA256.
 */
export function assinaturaValida(a: { assinatura: string | null; requestId: string | null; dataId: string; segredo: string }): boolean {
  if (!a.segredo || !a.assinatura) return false;
  const partes = Object.fromEntries(a.assinatura.split(",").map((p) => p.split("=").map((s) => s.trim()) as [string, string]));
  const { ts, v1 } = partes;
  if (!ts || !v1) return false;
  const id = /[a-z]/i.test(a.dataId) ? a.dataId.toLowerCase() : a.dataId;
  const esperado = createHmac("sha256", a.segredo).update(`id:${id};request-id:${a.requestId ?? ""};ts:${ts};`).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(esperado), Buffer.from(v1));
  } catch {
    return false;
  }
}

/* ---------------- Modo de teste (só fora de produção, sem token) ---------------- */
const g = globalThis as unknown as { __pixTeste?: Map<string, string> };
const pixTeste = (g.__pixTeste ??= new Map<string, string>());

export function criarPixTeste(valorCentavos: number): PixCriado {
  const id = `teste-${Date.now()}`;
  pixTeste.set(id, "pending");
  return {
    id,
    qrCode: `00020126PIX-DE-TESTE-${(valorCentavos / 100).toFixed(2)}-NAO-PAGUE`,
    qrCodeBase64: null,
    expiraEm: null,
  };
}
export const statusTeste = (id: string) => pixTeste.get(id) ?? null;
export const aprovarTeste = (id: string) => pixTeste.has(id) && (pixTeste.set(id, "approved"), true);
