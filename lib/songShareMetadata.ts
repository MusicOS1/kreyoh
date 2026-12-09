import type {Metadata} from "next";
import {releasePath} from "./releaseLinks";
import {readBulkProjectDescription} from "./bulkReleaseProject";

type PublicSong={id:string;title:string;artist_name:string;description?:string|null;public_slug?:string|null;has_cover:boolean};
const origin="https://music.facktsafrica.co.ke";
export function songShareMetadata(song:PublicSong):Metadata{
 const title=String(song.title)+" — "+String(song.artist_name);
 const about=readBulkProjectDescription(song.description||"");
 const description=(about?.about||song.description||"Listen to "+song.title+" by "+song.artist_name+" on FACKTS Music.").replace(/\s+/g," ").trim().slice(0,180);
 const canonical=origin+releasePath(song);
 const image=song.has_cover?{url:origin+"/api/releases/"+song.id+"/share-cover",width:600,height:600,type:"image/jpeg",alt:song.title+" — "+song.artist_name+" cover artwork"}:{url:origin+"/branding/fackts-music-logo.png",alt:"FACKTS Music"};
 return {title:{absolute:title+" | FACKTS Music"},description,alternates:{canonical},
 openGraph:{title,description,url:canonical,siteName:"FACKTS Music",type:"music.song",images:[image]},
 twitter:{card:"summary_large_image",title,description,images:[image.url]}};
}
