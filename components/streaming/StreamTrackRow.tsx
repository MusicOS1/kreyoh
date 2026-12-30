"use client";
import Link from "next/link";
import {useState} from "react";
import TrackWaveform from "../TrackWaveform";
import ReleaseComments from "../ReleaseComments";
import MusicPlayCount from "../MusicPlayCount";
import {readBulkProjectDescription} from "../../lib/bulkReleaseProject";
import {ShareRelease,VoteButton,ReleaseVoteCount} from "../ReleaseControls";
import {useReleaseLike} from "../ReleaseLikesProvider";
import {PlayIcon} from "../Icons";
type Release={id:string;title:string;artist_id:string;artist_name:string;collection:string;description?:string;has_cover:boolean;votes:number;likes?:number;plays?:number|null};
type Playlist={item_id:string;label:string;track_ids:string[]};
type Props={
 release:Release;rank?:number;userId?:string;active:boolean;isPlaying:boolean;
 liked:boolean;onPlay:()=>void;
 onArtist?:()=>void;onSeek:(seconds:number)=>void;position:number;duration:number;
 playlists:Playlist[];onAddPlaylist:(id:string)=>void;playlistPending:(id:string)=>boolean;
 onCreatePlaylist?:(title:string)=>void;onMove?:(direction:-1|1)=>void;onRemove?:()=>void;isBillboard?:boolean;voted?:boolean;
 notice?:string;
};
export default function StreamTrackRow({release,rank,userId,active,isPlaying,liked,onPlay,onArtist,onSeek,position,duration,playlists,onAddPlaylist,playlistPending,onCreatePlaylist,onMove,onRemove,isBillboard=false,voted=false,notice}:Props){
 const [newName,setNewName]=useState("");
 const reaction=useReleaseLike(release.id,liked,release.likes??0);
 const cover=release.has_cover?"/api/releases/"+release.id+"/media?kind=cover":null;
 const projectInfo=readBulkProjectDescription(release.description);
 return <article className="fs-track" aria-label={release.title+" by "+release.artist_name}>
  <div className="fs-track-main">
   {rank!=null&&<span className="fs-track-rank" aria-label={"Position "+rank}>{rank}</span>}
   <button type="button" className="fs-track-cover" onClick={onPlay} aria-label={(active&&isPlaying?"Play or pause ":"Play ")+release.title}>
    {cover?<img src={cover} alt="" loading="lazy"/>:<span aria-hidden="true">♫</span>}
    <span className="fs-track-play"><PlayIcon size={19}/></span>
   </button>
   <div className="fs-track-info">
    <Link href={"/billboard/"+encodeURIComponent(release.id)} className="fs-track-title">{release.title}</Link>
    <div className="fs-track-byline">{onArtist?<button type="button" onClick={onArtist}>{release.artist_name}</button>:<span>{release.artist_name}</span>}{release.collection&&<span className="fs-track-collection"> · {release.collection}</span>}
     {projectInfo?.recordingQuality&&<span className="fs-project-quality-label">{projectInfo.recordingQuality}</span>}
     {projectInfo?.releaseContext&&<span className="fs-project-quality-label">{projectInfo.releaseContext}</span>}
     <span className="fs-track-play-count"> · <MusicPlayCount id={release.id} count={release.plays}/></span></div>
   </div>
   {active&&isPlaying&&<span className="fs-now-playing" aria-label="Now playing"><i/><i/><i/></span>}
  </div>
  <div className="fs-track-actions">
   {userId?
    <button type="button" onClick={reaction.toggle} aria-label={(reaction.liked?"Remove like from ":"Like ")+release.title} aria-pressed={reaction.liked} disabled={!reaction.available||reaction.pending}><span aria-hidden="true">{reaction.liked?"♥":"♡"}</span><span className="fs-action-label">{reaction.liked?"Liked":"Like"} · {reaction.count}</span></button>:
    <Link href="/login?next=/fan" aria-label={"Sign in to like "+release.title}>♡ <span className="fs-action-label">Like · {reaction.count}</span></Link>}
   <ReleaseComments releaseId={release.id} viewerId={userId} compact rowAction/>
   <ShareRelease id={release.id} title={release.title}/>
   <details className="fs-track-more"><summary aria-label={"More options for "+release.title}>•••</summary>
    <div className="fs-track-menu">
     <Link href={"/billboard/"+encodeURIComponent(release.id)}>Open song page</Link>
     {userId&&playlists.length>0&&<label>Add to playlist<select aria-label={"Add "+release.title+" to playlist"} defaultValue="" onChange={e=>{if(e.target.value)onAddPlaylist(e.target.value);e.target.value="";}}>
      <option value="">Choose playlist</option>{playlists.map(p=><option key={p.item_id} disabled={playlistPending(p.item_id)||p.track_ids.includes(release.id)} value={p.item_id}>{p.label}{p.track_ids.includes(release.id)?" · Added":""}</option>)}
     </select></label>}
     {userId&&onCreatePlaylist&&<form onSubmit={e=>{e.preventDefault();const name=newName.trim();if(name){onCreatePlaylist(name);setNewName("");}}}><label>New playlist<input aria-label="New playlist name" value={newName} maxLength={60} required onChange={e=>setNewName(e.target.value)} placeholder="Playlist name"/></label><button type="submit">Create & add song</button></form>}
     {onMove&&<><button type="button" onClick={()=>onMove(-1)}>Move up</button><button type="button" onClick={()=>onMove(1)}>Move down</button></>}
     {onRemove&&<button type="button" onClick={onRemove}>Remove from playlist</button>}
    </div>
   </details>
  </div>
  {isBillboard&&<div className="fs-track-chart"><ReleaseVoteCount id={release.id} count={release.votes}/>{userId?<VoteButton id={release.id} voted={voted} own={userId===release.artist_id}/>:<Link href="/login?next=/fan">Sign in to vote</Link>}</div>}
  {reaction.error&&<p role="alert" className="fs-row-notice">{reaction.error}</p>}
  {notice&&<p role="alert" className="fs-row-notice">{notice}</p>}
  <details className="fs-waveform"><summary>Waveform &amp; track feedback</summary>
   <TrackWaveform id={release.id} active={active} position={position} duration={duration} onStart={onPlay} onSeek={onSeek}/>
  </details>
 </article>;
}
