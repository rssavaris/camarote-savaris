import { NextRequest, NextResponse } from "next/server";
import { senhaAdminOk } from "@/lib/inscricoes";
import { listarPresentes } from "@/lib/presentesDb";

export const dynamic = "force-dynamic";

/** Lista dos presentes (Pix) para o /admin. Exige a senha do admin. */
export async function GET(req: NextRequest) {
  if (!senhaAdminOk(req.headers.get("x-admin-senha"))) {
    return NextResponse.json({ erro: "Senha incorreta." }, { status: 401 });
  }
  try {
    return NextResponse.json({ presentes: await listarPresentes() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ erro: "Não deu pra ler os presentes." }, { status: 500 });
  }
}
