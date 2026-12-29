import "server-only";
import {createAdminClient} from "./supabase/admin";
import {publicReleaseProfiles} from "./publicReleaseProfiles";
import {rankBillboardArtists,type BillboardArtistIdentity,type BillboardRelease} from "./billboardArtists";

type Release=BillboardRelease&{artist_id:string};
/** Batch the exact same verified performer-link checks used on individual release pages. */
export async function loadBillboardArtists(releases:Release[]){
 const admin=createAdminClient();
 const identities=new Map<string,BillboardArtistIdentity>();
 for(let offset=0;offset<releases.length;offset+=80){
  const batch=releases.slice(offset,offset+80);
  const {data}=await admin.from("music_weekly_chart").select("*").in("id",batch.map(r=>r.id));
  const profiles=await publicReleaseProfiles(data||batch);
  for(const [id,profile] of profiles)if(profile.primary)identities.set(id,profile.primary);
 }
 return rankBillboardArtists(releases,identities);
}
