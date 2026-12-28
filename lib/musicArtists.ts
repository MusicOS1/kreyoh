import "server-only";
import {createAdminClient} from "./supabase/admin";
import type {ArtistPick,MusicArtist} from "./musicArtistsTypes";
import {isManagedProfileMedia} from "./profileMediaPath";

// Public artist pages must never disclose private project or account metadata.
function publicUrl(value:unknown):string|null {
 if(typeof value!=="string"||!value.trim())return null;
 try{const url=new URL(value);return ["https:","http:"].includes(url.protocol)?url.toString():null;}
 catch{return null;}
}
function publicImage(value:unknown):string|null {return typeof value==="string"&&isManagedProfileMedia(value)?value:publicUrl(value);}
function publicList(value:unknown,max:number):string[] {
 return Array.isArray(value)?value.filter((item):item is string=>typeof item==="string"&&Boolean(item.trim())).slice(0,max):[];
}
function publicPicks(value:unknown):ArtistPick[] {
 if(!Array.isArray(value))return [];
 return value.flatMap(item=>{
  if(!item||typeof item!=="object")return [];
  const obj=item as Record<string,unknown>,title=typeof obj.title==="string"?obj.title.trim():"",url=publicUrl(obj.url);
  return title&&url?[{title:title.slice(0,140),url}]:[];
 }).slice(0,5);
}
// The default remains explicit Artist identities for the featured-artist admin.
 // Discovery can also request public creators, then show only verified performers.
export async function publicMusicArtists(includePublicCreators=false):Promise<MusicArtist[]> {
 let query=createAdminClient().from("profiles")
  .select("id,stage_name,nickname,full_name,avatar_url,hero_image_url,bio,epk_tagline,location,skills_genres,creator_types,public_slug,social_links,streaming_links,top_songs,photo_catalog,interview_title,interview_url,achievements")
  .eq("profile_visibility","public").eq("account_status","active");
 if(!includePublicCreators)query=query.contains("creator_types",["Artist"]);
 const {data,error}=await query.order("stage_name",{ascending:true,nullsFirst:false}).limit(150);
 if(error)throw Error("Artist profiles could not be loaded.");
 return (data||[]).map(person=>{
  const interviewUrl=publicUrl(person.interview_url);
  return {
   id:person.id,name:person.stage_name?.trim()||person.nickname?.trim()||"Creator",
   avatar:publicImage(person.avatar_url),hero:publicImage(person.hero_image_url),
   bio:person.bio||"",tagline:person.epk_tagline||"",
   location:person.location||"",genres:publicList(person.skills_genres,6),
   roles:publicList(person.creator_types,8),slug:person.public_slug||person.id,
   socialUrl:publicUrl(person.social_links?.primary),streamingUrl:publicUrl(person.streaming_links?.primary),
   topSongs:publicPicks(person.top_songs),
   photos:publicList(person.photo_catalog,5).map(publicImage).filter((value):value is string=>Boolean(value)),
   achievements:publicList(person.achievements,12),
   interview:interviewUrl?{title:person.interview_title||"Artist interview",url:interviewUrl}:null
  };
 });
}
