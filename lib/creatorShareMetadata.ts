import type {Metadata} from "next";
const origin="https://music.facktsafrica.co.ke";
export function creatorShareMetadata(profile:{name:string;slug:string;avatar?:string;hero?:string;tagline?:string;bio?:string}):Metadata{
 const title=profile.name+" | FACKTS Music";
 const description=(profile.tagline||profile.bio||"Discover "+profile.name+", listen to their music and support them on FACKTS Music.").replace(/\s+/g," ").trim().slice(0,180);
 const canonical=origin+"/creators/"+encodeURIComponent(profile.slug);
 const image=new URL(profile.avatar||profile.hero||"/branding/fackts-music-logo.png",origin).href;
 return {title:{absolute:title},description,alternates:{canonical},openGraph:{title:profile.name+" — FACKTS Music",description,url:canonical,siteName:"FACKTS Music",type:"profile",images:[{url:image,alt:profile.name}]},twitter:{card:"summary_large_image",title,description,images:[image]}};
}
