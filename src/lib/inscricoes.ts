import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";

/*
 * Onde as inscrições ficam guardadas.
 *
 * Na Vercel: Upstash Redis (Vercel → Storage → Upstash for Redis → Connect). A integração
 * cria sozinha KV_REST_API_URL e KV_REST_API_TOKEN (ou UPSTASH_REDIS_REST_URL / _TOKEN).
 * Servidor próprio: INSCRICOES_DIR=/caminho/persistente → arquivo inscricoes.json nessa pasta.
 * No computador, sem nada disso: arquivo .data/inscricoes.json (fora do git), só pra testar.
 * Em produção sem nenhum dos dois, salvar falha com erro (nunca finge que salvou).
 *
 * Chave de cada inscrição = CPF só com números (o mesmo CPF não se inscreve duas vezes).
 * A selfie fica separada (hash "selfies") pra lista do admin carregar leve.
 */

export interface Inscricao {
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
  criancas: number[]; // idades
  temSelfie: boolean;
  timestamp: string;
}

const URL_KV = () => String(process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL ?? "").trim();
const TOKEN_KV = () => String(process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN ?? "").trim();
const temRedis = () => !!URL_KV() && !!TOKEN_KV();
const DIR_ARQ = () => String(process.env.INSCRICOES_DIR ?? "").trim();
const arquivoOk = () => !!DIR_ARQ() || process.env.NODE_ENV !== "production";
export const armazenamentoPronto = () => temRedis() || arquivoOk();

async function redis(cmd: (string | number)[]): Promise<unknown> {
  const r = await fetch(URL_KV(), {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN_KV()}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  const j = (await r.json().catch(() => null)) as { result?: unknown; error?: string } | null;
  if (!r.ok || !j || j.error) throw new Error(`redis ${cmd[0]}: ${j?.error ?? r.status}`);
  return j.result;
}

/* ---- arquivo (INSCRICOES_DIR no servidor, ou .data/ no computador) ---- */
const arq = () => path.join(DIR_ARQ() || path.join(process.cwd(), ".data"), "inscricoes.json");
// uma gravação por vez, pra duas inscrições simultâneas não se sobrescreverem
let fila: Promise<unknown> = Promise.resolve();
function emFila<T>(f: () => Promise<T>): Promise<T> {
  const p = fila.then(f, f);
  fila = p.catch(() => undefined);
  return p;
}
type Local = { inscricoes: Record<string, Inscricao>; selfies: Record<string, string> };
async function lerLocal(): Promise<Local> {
  try {
    return JSON.parse(await fs.readFile(arq(), "utf-8")) as Local;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return { inscricoes: {}, selfies: {} };
    throw e; // arquivo corrompido: falha em vez de apagar o que já tinha
  }
}
async function gravarLocal(d: Local) {
  const f = arq();
  await fs.mkdir(path.dirname(f), { recursive: true });
  await fs.writeFile(`${f}.tmp`, JSON.stringify(d), "utf-8");
  await fs.rename(`${f}.tmp`, f); // troca atômica: nunca fica meio gravado
}

/** Grava; devolve false se o CPF já estava inscrito. */
export async function salvarInscricao(i: Inscricao, selfie: string | null): Promise<boolean> {
  const chave = i.cpf.replace(/\D/g, "");
  if (temRedis()) {
    const novo = (await redis(["HSETNX", "inscricoes", chave, JSON.stringify(i)])) === 1;
    if (novo && selfie) await redis(["HSET", "selfies", chave, selfie]);
    return novo;
  }
  if (!arquivoOk()) throw new Error("banco não configurado");
  return emFila(async () => {
    const d = await lerLocal();
    if (d.inscricoes[chave]) return false;
    d.inscricoes[chave] = i;
    if (selfie) d.selfies[chave] = selfie;
    await gravarLocal(d);
    return true;
  });
}

export async function listarInscricoes(): Promise<Inscricao[]> {
  let lista: Inscricao[];
  if (temRedis()) {
    const r = (await redis(["HGETALL", "inscricoes"])) as string[] | null;
    lista = [];
    for (let k = 1; r && k < r.length; k += 2) lista.push(JSON.parse(r[k]) as Inscricao);
  } else {
    lista = Object.values((await lerLocal()).inscricoes);
  }
  return lista.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export async function lerSelfie(cpf: string): Promise<string | null> {
  const chave = cpf.replace(/\D/g, "");
  if (temRedis()) return ((await redis(["HGET", "selfies", chave])) as string | null) ?? null;
  return (await lerLocal()).selfies[chave] ?? null;
}

/** Senha do admin (ADMIN_SENHA). Fora de produção, sem senha definida, libera pra testar. */
export function senhaAdminOk(senha: string | null): boolean {
  const certa = String(process.env.ADMIN_SENHA ?? "").trim();
  if (!certa) return process.env.NODE_ENV !== "production";
  return senha === certa;
}

/** Senha só de avisos (AVISOS_SENHA): liga/desliga a notificação, sem ver dado nenhum. A do admin também vale. */
export function senhaAvisosOk(senha: string | null): boolean {
  const certa = String(process.env.AVISOS_SENHA ?? "").trim();
  return (!!certa && senha === certa) || senhaAdminOk(senha);
}
