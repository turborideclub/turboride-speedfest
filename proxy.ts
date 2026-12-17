import { NextResponse, type NextRequest } from "next/server"

/**
 * Admin pages: a quick cookie check so a signed-out visitor goes to log-in and comes back
 * to the page they asked for. The real session check is in every admin page and action.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  if (pathname.startsWith("/admin/login") || pathname.startsWith("/admin/reset")) return NextResponse.next()
  const here = `${pathname}${search}`
  if (!request.cookies.get("sf_admin")?.value) {
    const url = new URL("/admin/login", request.url)
    url.searchParams.set("next", here)
    return NextResponse.redirect(url)
  }
  const headers = new Headers(request.headers)
  headers.set("x-admin-path", here)
  return NextResponse.next({ request: { headers } })
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
}
