type ReleaseLink={id:string;public_slug?:string|null};
const reserved=new Set(["submit"]);
export const releaseSlugPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function releasePath(release:ReleaseLink){const slug=release.public_slug;return "/billboard/"+(slug&&slug.length<=160&&releaseSlugPattern.test(slug)&&!reserved.has(slug)?slug:encodeURIComponent(release.id));}
export function slugBase(value:string){const slug=String(value||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,90).replace(/-+$/g,"")||"song";return reserved.has(slug)||/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(slug)?"song-"+slug:slug;}
// Temporary read-only compatibility for deployments before the schema migration.
// New production slugs are persisted at publication, not recalculated on edits.
export function provisionalReleaseSlugs<T extends {id:string;title:string;artist_name?:string;created_at?:string;public_slug?:string|null}>(rows:T[]){
 const used=new Set(rows.flatMap(r=>r.public_slug?[r.public_slug]:[]));const slugs=new Map<string,string>();
 for(const row of [...rows].sort((a,b)=>String(a.created_at||"").localeCompare(String(b.created_at||""))||a.id.localeCompare(b.id))){
  if(row.public_slug){slugs.set(row.id,row.public_slug);continue;}
  const title=slugBase(row.title),artist=slugBase(row.artist_name||"artist").slice(0,45).replace(/-+$/g,"");
  let candidate=title;
  if(used.has(candidate)){const qualified=title+"-"+artist;candidate=qualified;for(let n=2;used.has(candidate);n++)candidate=qualified+"-"+n;}
  used.add(candidate);slugs.set(row.id,candidate);
 }
 return slugs;
}
