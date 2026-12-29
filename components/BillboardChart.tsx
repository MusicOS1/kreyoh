"use client";
import Link from "next/link";
import {releaseArtistHref} from "../lib/artistNavigation";
import {releasePath} from "../lib/releaseLinks";
import {useListening} from "./ListeningProvider";
import {PlayIcon,ArrowUpRight} from "./Icons";
import MusicPlayCount from "./MusicPlayCount";
import {VoteButton,BillboardLike,ShareRelease,ReleaseVoteCount} from "./ReleaseControls";

export type ChartEntry={id:string;public_slug?:string|null;artist_id:string;title:string;artist_name:string;artistProfileHref?:string;collection:string|null;
 has_cover:boolean;votes:number;likes?:number;plays?:number|null;explicit?:boolean;debut?:boolean;release_at:string;position:number};
type QueueEntry=Pick<ChartEntry,"id"|"title"|"artist_name"|"has_cover"|"artistProfileHref">;
type Props={entries:ChartEntry[];catalogue:QueueEntry[];savedIds:string[];allCount:number;userId?:string;votedIds:string[];likedIds:string[];featured:boolean};
const cover=(r:ChartEntry)=>"/api/releases/"+encodeURIComponent(r.id)+"/media?kind=cover";

function ChartActions({r,userId,voted,liked}:{r:ChartEntry;userId?:string;voted:boolean;liked:boolean}){
 return <div className="fc-chart-actions">
  <VoteButton id={r.id} voted={voted} own={userId===r.artist_id} publicBillboard/>
  <BillboardLike id={r.id} liked={liked} count={r.likes||0}/>
  <Link prefetch={false} href={releasePath(r)+"#song-comments"}>Comment</Link>
  <ShareRelease id={r.id} title={r.title} publicSlug={r.public_slug}/>
 </div>;
}
export default function BillboardChart({entries,catalogue,savedIds,allCount,userId,votedIds,likedIds,featured}:Props){
 const {play}=useListening();
 const voted=new Set(votedIds),liked=new Set(likedIds);
 const stars=featured?entries.slice(0,1):[];
 const more=entries;
 return <div className="fc-chart">
  <header className="fc-editorial-hero fc-track-hero fc-podium" aria-label="Hot 10 chart leader">
   {stars[0]?.has_cover&&<div className="fc-hero-picture"><img src={cover(stars[0])} alt="" loading="eager" decoding="async"/></div>}
   <div className="fc-editorial-copy"><span>FACKTS MUSIC</span><h2>HOT <em>10</em></h2>
    {stars[0]&&<p><Link prefetch={false} href={releasePath(stars[0])}>{stars[0].title}</Link> · <Link className="fc-artist-text-link" prefetch={false} href={releaseArtistHref(stars[0].id,stars[0].artistProfileHref)}>{stars[0].artist_name}</Link></p>}
   </div>
   {stars[0]&&<button type="button" className="fc-hero-play" onClick={()=>play(stars[0].id,catalogue,savedIds,"Billboard")} aria-label={"Play "+stars[0].title}><PlayIcon size={24}/></button>}
  </header>
  <section className="fc-chart-chartlist" aria-label="Full ranked chart">
   <div className="fc-list-title"><div><h2>Rankings</h2></div>
    <span>{allCount} published songs</span></div>
   <div className="fc-list-legend"><span>POS.</span><span>TRACK / ARTIST</span><span>PLAYS / VOTES</span><span>ACTIONS</span></div>
   {more.map(r=><article className="fc-chart-row" key={r.id}>
    <div className="fc-chart-rank" aria-label={"Rank "+r.position}>{String(r.position).padStart(2,"0")}</div>
    <div className="fc-chart-song">
     <button type="button" className="fc-chart-cover" onClick={()=>play(r.id,catalogue,savedIds,"Billboard")} aria-label={"Play "+r.title}>
      {r.has_cover?<img src={cover(r)} alt="" loading="lazy" decoding="async"/>:<span>♫</span>}
      <span className="fc-cover-play"><PlayIcon size={19}/></span>
     </button>
     <div className="fc-chart-song-title"><Link prefetch={false} href={releasePath(r)}><strong>{r.title}</strong></Link>
      <span><Link className="fc-artist-text-link" prefetch={false} href={releaseArtistHref(r.id,r.artistProfileHref)}>{r.artist_name}</Link></span>{r.collection&&<small>{r.collection}</small>}</div>
    </div>
    <div className="fc-row-votes"><strong><MusicPlayCount id={r.id} count={r.plays}/></strong><small><ReleaseVoteCount id={r.id} count={r.votes}/></small></div>
    <div className="fc-row-actions"><ChartActions r={r} userId={userId} voted={voted.has(r.id)} liked={liked.has(r.id)}/>
      <Link prefetch={false} className="fc-song-more" href={releasePath(r)} aria-label={"Details for "+r.title}><ArrowUpRight size={17}/></Link></div>
   </article>)}
   {!entries.length&&<div className="fc-no-results">No matching releases. <Link prefetch={false} href="/billboard">View the full chart</Link>.</div>}
  </section>
  <p className="fc-chart-method">Ranked by recorded qualified listens, with weekly fan votes breaking ties. Votes reset Mondays at 00:00 EAT. Guest votes and likes are remembered in this browser. Plays are lifetime counts since tracking was enabled.</p>
 </div>;
}
