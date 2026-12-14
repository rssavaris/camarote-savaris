import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";

/*
 * Registro dos presentes (Pix) em arquivo: INSCRICOES_DIR/presentes.json no servidor,
 * .data/presentes.json no computador. Chave = id do pagamento no Mercado Pago.
 * O Pix é gravado como "pending" quando é gerado e o status é atualizado pelo
 * webhook e pela consulta da tela (sempre relendo no Mercado Pago).
 */

export interface PresenteDado {
  id: string; // id do pagamento no MP
  presenteId: string;
  presente: string;
  valor: number; // reais
  nome: string;
  email: string;
  mensagem: string;
  status: string; // pending | approved | rejected | cancelled | expired ...
  criadoEm: string;
  pagoEm: string | null;
}

const DIR = () => String(process.env.INSCRICOES_DIR ?? "").trim();
export const registroPronto = () => !!DIR() || process.env.NODE_ENV !== "production";
const arq = () => path.join(DIR() || path.join(process.cwd(), ".data"), "presentes.json");

type Banco = Record<string, PresenteDado>;

async function ler(): Promise<Banco> {
  try {
    return JSON.parse(await fs.readFile(arq(), "utf-8")) as Banco;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw e; // corrompido: falha em vez de apagar o que já tinha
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

export function registrarPix(p: PresenteDado): Promise<void> {
  if (!registroPronto()) return Promise.resolve();
  return emFila(async () => {
    const d = await ler();
    d[p.id] = p;
    await gravar(d);
  });
}

/** Atualiza o status; se o Pix não estava registrado (ex.: gerado em outro lugar), cria com o que veio do MP. */
export function atualizarStatus(id: string, status: string, base?: Omit<PresenteDado, "status" | "pagoEm">): Promise<void> {
  if (!registroPronto()) return Promise.resolve();
  return emFila(async () => {
    const d = await ler();
    const atual = d[id] ?? (base ? { ...base, status: "", pagoEm: null } : null);
    if (!atual || atual.status === status) return;
    atual.status = status;
    if (status === "approved" && !atual.pagoEm) atual.pagoEm = new Date().toISOString();
    d[id] = atual;
    await gravar(d);
  });
}

export async function listarPresentes(): Promise<PresenteDado[]> {
  return Object.values(await ler()).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
}
