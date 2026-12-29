"use client";
import {useMemo,useState} from "react";
import Link from "next/link";
import {releasePath} from "../lib/releaseLinks";
import type {MusicArtist} from "../lib/musicArtistsTypes";
import {releaseHasArtist} from "../lib/releaseArtistMatch";

type Release={public_slug?:string|null;attributed_artist_profile_id?:string;explicit_artist_link?:boolean;featured_artist_ids?:string[];id:string;title:string;artist_id:string;artist_name:string;has_cover:boolean;collection:string;genre?:string;release_at:string;votes:number};
export default function ArtistDiscovery({artists,releases,onPlay}:{artists:MusicArtist[];releases:Release[];onPlay:(release:Release,tracks:Release[])=>void}){
 const [search,setSearch]=useState("");
 const [genre,setGenre]=useState("All");
 // Linked public profiles use exactly one route. Unlinked uploads stay releases, not synthetic artist profiles.
 const tracksByArtist=useMemo(()=>new Map(artists.map(artist=>[artist.id,releases.filter(release=>releaseHasArtist(release,artist.id,artist.name))])),[artists,releases]);
 const unlinked=useMemo(()=>releases.filter(release=>!artists.some(artist=>releaseHasArtist(release,artist.id,artist.name))),[artists,releases]);
 const genres=useMemo(()=>["All",...new Set([...artists.flatMap(artist=>artist.genres),...unlinked.map(release=>release.genre||"")].filter(Boolean))].slice(0,7),[artists,unlinked]);
 const term=search.trim().toLowerCase();
 const filtered=artists.filter(artist=>(genre==="All"||artist.genres.includes(genre))&&[artist.name,artist.bio,artist.tagline,artist.location,...artist.genres].join(" ").toLowerCase().includes(term));
 const unlinkedFiltered=unlinked.filter(release=>(genre==="All"||release.genre===genre)&&[release.artist_name,release.title,release.genre].join(" ").toLowerCase().includes(term));
 const groups=useMemo(()=>{
  const byAct=new Map<string,Release[]>();
  for(const release of unlinkedFiltered){const key=release.artist_name.trim().toLocaleLowerCase("en");const group=byAct.get(key)||[];group.push(release);byAct.set(key,group);}
  return [...byAct.entries()];
 },[unlinkedFiltered]);
 return <section className="fm-artist-room" aria-label="FACKTS artist discovery">
  <div className="fm-artist-intro"><h2>Meet the artists.</h2><p>Find their sound, discover their story and follow what's next.</p></div>
  <div className="fm-artist-filters">
    <label><span className="sr-only">Search artists</span><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search artists, sound or city…"/></label>
    <div role="group" aria-label="Music genres">{genres.map(item=><button type="button" key={item} aria-pressed={genre===item} onClick={()=>setGenre(item)}>{item}</button>)}</div>
  </div>
  <div className="fm-artist-grid">{filtered.map(artist=>{
   const href="/creators/"+encodeURIComponent(artist.slug||artist.id),photo=artist.hero||artist.avatar;
   const count=tracksByArtist.get(artist.id)?.length||0;
   return <article className="fm-artist-card" key={artist.id}><Link className="fm-artist-open" href={href} style={{display:"block",textDecoration:"none"}} aria-label={"View "+artist.name+" profile"}>
    <div className="fm-artist-cover">{photo?<img src={photo} alt="" loading="lazy"/>:<span>{artist.name.trim()[0]?.toUpperCase()||"F"}</span>}</div>
    <span className="fm-artist-card-copy"><strong>{artist.name}</strong><small>{artist.genres.slice(0,2).join(" · ")||artist.roles.slice(0,2).join(" · ")||artist.location||"FACKTS Music Creator"}</small><span>{count} {count===1?"track":"tracks"}</span></span>
   </Link></article>;
  })}</div>
  {!filtered.length&&<div className="fm-artist-empty">No public profiles match that search.</div>}
  {groups.length>0&&<section aria-label="Unlinked catalogue releases" className="fm-artist-releases fm-fan-artist-panel"><div className="fm-fan-artist-heading"><h3>More music</h3></div><p className="fm-fan-artist-subnote">Releases without a verified public creator profile.</p>
   {groups.map(([key,tracks])=><details key={key} className="fm-unlinked-catalogue"><summary>{tracks[0].artist_name} · {tracks.length} {tracks.length===1?"track":"tracks"}</summary><div className="fm-artist-release-list">{tracks.map(release=><article key={release.id}><button type="button" className="fm-artist-release-cover" onClick={()=>onPlay(release,tracks)} aria-label={"Play "+release.title}>{release.has_cover?<img src={"/api/releases/"+release.id+"/media?kind=cover"} alt=""/>:<span>♫</span>}</button><div><strong>{release.title}</strong><small>{release.collection||"Single"}</small></div><button type="button" onClick={()=>onPlay(release,tracks)}>▶ Listen</button><Link href={releasePath(release)}>Details ↗</Link></article>)}</div></details>)}
  </section>}
 </section>;
}
