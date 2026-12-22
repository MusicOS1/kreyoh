import type { NextRequest } from "next/server";
import { updateSession } from "./lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const response=await updateSession(request);
  // A random browser identifier is not an authentication session.
  const path=request.nextUrl.pathname;
  if(request.method==="GET"&&(path==="/billboard"||(/^\/billboard\/[a-z0-9-]+$/i.test(path)&&path.toLowerCase()!=="/billboard/submit"))
    &&!request.cookies.get("fm_billboard_guest")?.value?.match(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i)){
    response.cookies.set("fm_billboard_guest",crypto.randomUUID(),{path:"/",httpOnly:true,sameSite:"lax",secure:process.env.VERCEL==="1"||request.nextUrl.protocol==="https:",maxAge:365*86400});
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|.*\\..*).*)",
  ],
};
