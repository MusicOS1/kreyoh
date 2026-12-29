import "server-only";
import {createAdminClient} from "./supabase/admin";
import {creatorDisplayName} from "./profileIdentity";
import {releaseHasArtist} from "./releaseArtistMatch";
type ReleaseArtist={id:string;artist_id:string;artist_name:string;explicit_artist_link?:boolean;featured_artist_ids?:string[];attributed_artist_profile_id?:string};
type PublicArtist={id:string;name:string;href:string;image?:string|null};
export async function publicReleaseProfiles(releases:ReleaseArtist[]):Promise<Map<string,{primary:PublicArtist|null;featured:PublicArtist[]}>>{
 const output=new Map<string,{primary:PublicArtist|null;featured:PublicArtist[]}>();
 if(!releases.length)return output;
 const admin=createAdminClient();
 const {data:attributions,error:attributionError}=await admin.from("music_catalogue_attributions").select("release_id,credited_artist_profile_id").in("release_id",releases.map(r=>r.id)).eq("credit_verified",true).not("credited_artist_profile_id","is",null);
 if(attributionError)return output;
 const attributed=new Map((attributions||[]).map(row=>[row.release_id,row.credited_artist_profile_id]));
 const linked=releases.map(r=>({...r,attributed_artist_profile_id:attributed.get(r.id)||r.attributed_artist_profile_id}));
 const ids=[...new Set(linked.flatMap(r=>[r.attributed_artist_profile_id||r.artist_id,...(r.explicit_artist_link?r.featured_artist_ids||[]:[])]).filter(Boolean))];
 if(!ids.length)return output;
 const {data:profiles,error}=await admin.from("profiles").select("id,stage_name,nickname,public_slug,avatar_url,hero_image_url").eq("profile_visibility","public").eq("account_status","active").in("id",ids);
 if(error)return output;
 const byId=new Map((profiles||[]).map(profile=>[profile.id,{id:profile.id,name:creatorDisplayName(profile),href:"/creators/"+encodeURIComponent(profile.public_slug||profile.id),image:profile.avatar_url||profile.hero_image_url||null}]));
 for(const release of linked){
  const main=byId.get(release.attributed_artist_profile_id||release.artist_id);
  const primary=main&&releaseHasArtist(release,main.id,main.name)?main:null;
  const featured=(release.explicit_artist_link?release.featured_artist_ids||[]:[]).filter(id=>id!==primary?.id).flatMap(id=>{const person=byId.get(id);return person&&releaseHasArtist(release,id,person.name)?[person]:[]});
  output.set(release.id,{primary,featured});
 }
 return output;
}
