import { NextRequest, NextResponse } from "next/server";
import { lerSelfie, senhaAdminOk } from "@/lib/inscricoes";

export const dynamic = "force-dynamic";

/** Selfie de uma inscrição (só admin). Devolve o data URL em JSON. */
export async function GET(req: NextRequest) {
  if (!senhaAdminOk(req.headers.get("x-admin-senha"))) return NextResponse.json({ erro: "Senha incorreta." }, { status: 401 });
  const cpf = req.nextUrl.searchParams.get("cpf") ?? "";
  const selfie = await lerSelfie(cpf);
  if (!selfie) return NextResponse.json({ erro: "Sem selfie." }, { status: 404 });
  return NextResponse.json({ selfie }, { headers: { "Cache-Control": "no-store" } });
}
