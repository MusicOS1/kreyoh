import {createAdminClient} from "../../../../../lib/supabase/admin";
import {readReleaseShareCover,r2Missing} from "../../../../../lib/r2";
import {uuidPattern} from "../../../../../lib/community";
import sharp from "sharp";
export const runtime="nodejs";
export const maxDuration=30;
const headers={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
const missing=()=>new Response("Cover not found",{status:404,headers});
// A permanent, direct JPEG response for social crawlers. No user session,
// temporary URL, or audio access. Private and scheduled releases fail closed.
export async function GET(_request:Request,{params}:{params:Promise<{releaseId:string}>}){
 const {releaseId}=await params;
 if(!uuidPattern.test(releaseId))return missing();
 try{
  const db=createAdminClient();
  // Match the existing public media route: older production schemas have
  // no source_track_id column. Selecting it explicitly rejects every cover.
  // A present linked-track reference still requires its public eligibility RPC.
  const {data:release,error}=await db.from("music_releases").select("*").eq("id",releaseId).maybeSingle();
  if(error){console.warn("release-social-cover-query-failed",error.code||"unknown");return new Response("Cover temporarily unavailable",{status:503,headers});}
  if(!release||release.status!=="published"||!Number.isFinite(Date.parse(release.release_at))||Date.parse(release.release_at)>Date.now()||!release.cover_key?.startsWith("releases/"+release.artist_id+"/"+releaseId+"/"))return missing();
  if(release.source_track_id){const eligible=await db.rpc("release_public_eligible",{p_release:releaseId});if(eligible.error)return new Response("Cover temporarily unavailable",{status:503,headers});if(eligible.data!==true)return missing();}
  const source=await readReleaseShareCover(release.cover_key);
  const image=await sharp(source,{limitInputPixels:40000000}).rotate().resize(600,600,{fit:"contain",background:"#0b0b0b"}).flatten({background:"#0b0b0b"}).jpeg({quality:85}).toBuffer();
  return new Response(new Uint8Array(image),{headers:{...headers,"Content-Type":"image/jpeg","Content-Length":String(image.length)}});
 }catch(error){if(r2Missing(error))return missing();console.warn("release-social-cover-unavailable",error instanceof Error?error.name:"unknown");return new Response("Cover temporarily unavailable",{status:503,headers});}
}
