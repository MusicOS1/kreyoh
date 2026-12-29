/** Artist chart aggregates public releases, not the account which uploaded them. */
export type BillboardRelease = {
 id:string; artist_name:string; title:string; plays?:number|null; votes:number;
 likes?:number; has_cover:boolean; public_slug?:string|null;
};
export type BillboardArtistIdentity={id:string;name:string;href:string;image?:string|null};
export type BillboardArtist={
 key:string;name:string;href?:string;image?:string|null;plays:number|null;votes:number;likes:number;
 tracks:number;topRelease:BillboardRelease;
};
const normalized=(value:string)=>value.normalize("NFKC").trim().replace(/\s+/g," ").toLocaleLowerCase("en");
const count=(value:number|null|undefined)=>Number.isFinite(value)?Math.max(0,Number(value)):0;

export function rankBillboardArtists(releases:BillboardRelease[], identities:ReadonlyMap<string,BillboardArtistIdentity>){
 const groups=new Map<string,BillboardArtist>();
 const hasPlays=releases.every(r=>r.plays!==null&&r.plays!==undefined);
 for(const release of releases){
  const identity=identities.get(release.id);
  const name=identity?.name||release.artist_name?.trim();
  if(!name)continue;
  // Unlinked credits are charted as printed; never inferred from uploader identity.
  const key=identity?"profile:"+identity.id:"credit:"+normalized(name);
  const existing=groups.get(key);
  if(existing){
   existing.tracks++;existing.votes+=count(release.votes);existing.likes+=count(release.likes);
   if(hasPlays)existing.plays=(existing.plays||0)+count(release.plays);
  }else groups.set(key,{key,name,href:identity?.href,image:identity?.image,plays:hasPlays?count(release.plays):null,
   votes:count(release.votes),likes:count(release.likes),tracks:1,topRelease:release});
 }
 return [...groups.values()].sort((a,b)=>(b.plays||0)-(a.plays||0)||b.votes-a.votes||a.name.localeCompare(b.name)||a.key.localeCompare(b.key));
}
