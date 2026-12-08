import { NextRequest, NextResponse } from "next/server";

const COOKIE_SESSAO = "aleth_sessao";

export function middleware(req: NextRequest) {
  const token = req.cookies.get(COOKIE_SESSAO)?.value;
  if (token) return NextResponse.next();

  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/api")) {
    return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|login|api/auth|icon.png|apple-touch-icon.png|logo.jpg|desenvolvido-por.jpg).*)",
  ],
};
