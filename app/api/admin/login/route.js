import { NextResponse } from "next/server";
import { isAdminConfigured, setAdminSession, verifyAdminCredentials } from "../../../../lib/admin-auth";

export const dynamic = "force-dynamic";

export async function POST(request) {
  if (!isAdminConfigured()) {
    return NextResponse.json(
      { ok: false, message: "El acceso al panel no está configurado." },
      { status: 503 },
    );
  }

  const body = await request.json().catch(() => null);

  if (verifyAdminCredentials(body?.user, body?.password)) {
    setAdminSession();
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: false, message: "Usuario o contraseña incorrectos." }, { status: 401 });
}
