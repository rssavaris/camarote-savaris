import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import webpush, { type PushSubscription } from "web-push";

/*
 * Notificação push pro admin (PWA). Cada celular/computador que ativou no /admin
 * fica salvo em INSCRICOES_DIR/push.json. Chaves VAPID: VAPID_PUBLIC_KEY e
 * VAPID_PRIVATE_KEY (gerar com `npx web-push generate-vapid-keys`).
 */

const PUB = () => String(process.env.VAPID_PUBLIC_KEY ?? "").trim();
const PRIV = () => String(process.env.VAPID_PRIVATE_KEY ?? "").trim();
export const chavePublicaPush = PUB;
export const pushPronto = () => !!PUB() && !!PRIV();

const arq = () => path.join(String(process.env.INSCRICOES_DIR ?? "").trim() || path.join(process.cwd(), ".data"), "push.json");
type Banco = Record<string, PushSubscription>; // chave = endpoint

async function ler(): Promise<Banco> {
  try {
    return JSON.parse(await fs.readFile(arq(), "utf-8")) as Banco;
  } catch {
    return {};
  }
}
async function gravar(d: Banco) {
  const f = arq();
  await fs.mkdir(path.dirname(f), { recursive: true });
  await fs.writeFile(`${f}.tmp`, JSON.stringify(d), "utf-8");
  await fs.rename(`${f}.tmp`, f);
}
let fila: Promise<unknown> = Promise.resolve();
function emFila<T>(f: () => Promise<T>): Promise<T> {
  const p = fila.then(f, f);
  fila = p.catch(() => undefined);
  return p;
}

export const assinarPush = (s: PushSubscription) =>
  emFila(async () => {
    const d = await ler();
    d[s.endpoint] = s;
    await gravar(d);
  });

export const cancelarPush = (endpoint: string) =>
  emFila(async () => {
    const d = await ler();
    delete d[endpoint];
    await gravar(d);
  });

export type Aviso = { titulo: string; texto: string; url?: string; tag?: string };

/** Manda pra todos os aparelhos ativados. Nunca lança: aviso não pode derrubar inscrição nem webhook. */
export async function avisarAdmin(a: Aviso): Promise<void> {
  if (!pushPronto()) return;
  try {
    const site = String(process.env.SITE_URL ?? "").trim() || "https://camarote.cakessavaris.com.br";
    webpush.setVapidDetails(site, PUB(), PRIV());
    const todos = Object.values(await ler());
    const mortos: string[] = [];
    await Promise.all(
      todos.map((s) =>
        webpush
          .sendNotification(s, JSON.stringify({ ...a, url: a.url ?? "/admin" }), { TTL: 60 * 60 * 24 })
          .catch((e: { statusCode?: number }) => {
            if (e?.statusCode === 404 || e?.statusCode === 410) mortos.push(s.endpoint); // aparelho desativou
            else console.error("[push] falhou:", e?.statusCode ?? e);
          }),
      ),
    );
    for (const m of mortos) await cancelarPush(m);
  } catch (e) {
    console.error("[push] erro:", e instanceof Error ? e.message : e);
  }
}
