'use client';
import {useState,useRef,useEffect} from 'react';
import Link from 'next/link';
import {useListening,type PublicTrack} from './ListeningProvider';
import {backgroundInteraction} from '../lib/backgroundInteraction';
type Playlist={item_id:string;label:string;track_ids:string[]};
export default function ReleaseAudienceActions({releaseId,artistId,userId,saved=false,following=false,playlists=[],listenOnly=false,variant,artistName,profilePath,supportHref,releaseTitle,followerCount=null,cataloguePlays=null,allowFollow=true,catalogue,queueSource}:{releaseId?:string;artistId:string;userId?:string;saved?:boolean;following?:boolean;playlists?:Playlist[];listenOnly?:boolean;variant?:'artistHero'|'artistTrack';artistName?:string;profilePath?:string;supportHref?:string;releaseTitle?:string;followerCount?:number|null;cataloguePlays?:number|null;allowFollow?:boolean;catalogue?:PublicTrack[];queueSource?:string}){
 const [followers,setFollowers]=useState(followerCount);
 useEffect(()=>{setFollowers(followerCount);},[followerCount,artistId]);
 const {play}=useListening();const [isSaved,setSaved]=useState(saved),[isFollowing,setFollowing]=useState(following),[playlist,setPlaylist]=useState(''),[pending,setPending]=useState<string[]>([]),[notice,setNotice]=useState('');const lock=useRef(new Set<string>());
 async function change(kind:string){if(lock.current.has(kind))return;lock.current.add(kind);setPending([...lock.current]);setNotice('');try{
  let result:{ok:boolean;error?:string;followerCount?:number|null};
  if(kind==='following'){const response=await fetch('/api/fan/follow',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({artistId,following:!isFollowing}),signal:AbortSignal.timeout(15000)});result=await response.json();}
  else if(kind==='playlist')result=await backgroundInteraction('playlistAdd',{id:playlist,releaseId});
  else result=await backgroundInteraction('library',{kind:'saved',id:releaseId,enabled:!isSaved});
  if(!result.ok)throw Error(result.error||'Could not save.');if(kind==='following'){setFollowing(v=>!v);if(result.followerCount!==undefined)setFollowers(result.followerCount);}if(kind==='saved')setSaved(v=>!v);setNotice(kind==='playlist'?'Added to playlist.':kind==='following'?(isFollowing?'Unfollowed artist.':'You are now following this artist.'):isSaved?'Removed from saved songs.':'Song saved.');
 }catch(e){setNotice(e instanceof Error?e.message:'Please retry.');}finally{lock.current.delete(kind);setPending([...lock.current]);}}
 async function shareProfile(){
  if(!profilePath)return;
  const url=new URL(profilePath,window.location.origin).href;
  setNotice('');
  if(typeof navigator.share==='function'){
   try{await navigator.share({title:artistName||'FACKTS Music artist',url});return;}
   catch(e){if(e instanceof Error&&e.name==='AbortError')return;}
  }
  try{if(!navigator.clipboard)throw new Error('Clipboard unavailable');await navigator.clipboard.writeText(url);setNotice('Profile link copied.');}
  catch{setNotice(url);}
 }
 if(variant==='artistTrack')return <div className="epk-track-action">{releaseId&&<button className="epk-track-play" type="button" aria-label={releaseTitle?'Play '+releaseTitle:'Play track'} onClick={()=>play(releaseId,catalogue,undefined,queueSource||artistName||"Single release")}><span className="epk-play-icon" aria-hidden="true"/></button>}</div>;
 if(variant==='artistHero')return <>
  <p className="epk-listening-stats" aria-live="polite">{followers!==null?<><strong>{new Intl.NumberFormat("en-KE").format(followers)}</strong> {followers===1?"follower":"followers"}</>:"Followers unavailable"}{cataloguePlays!==null&&<> · <strong>{new Intl.NumberFormat("en-KE").format(cataloguePlays)}</strong> FACKTS catalogue {cataloguePlays===1?"play":"plays"}</>}</p>
  <div className="epk-hero-actions">
  {releaseId&&<button className="epk-primary-action" type="button" aria-label="Play music" title="Play music" onClick={()=>play(releaseId,catalogue,undefined,queueSource||artistName||"Single release")}><span className="epk-play-icon" aria-hidden="true"/></button>}
  {allowFollow&&userId!==artistId&&(userId?<button className="epk-follow-action" type="button" disabled={pending.includes('following')} aria-pressed={isFollowing} onClick={()=>void change('following')}><span aria-hidden="true">{isFollowing?'✓':'+'}</span>{isFollowing?'Following':'Follow'}</button>:<Link className="epk-follow-action" href={'/login?next='+encodeURIComponent(profilePath||'/creators/'+artistId)}><span aria-hidden="true">+</span>Follow</Link>)}
  {supportHref&&<Link className="epk-support-action" href={supportHref} scroll={false}>Support</Link>}
  {profilePath&&<button className="epk-share-action" type="button" aria-label="Share artist profile" onClick={()=>void shareProfile()}><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.5 6.6-4M8.7 13.5l6.6 4"/></svg></button>}
  {notice&&<small className="epk-action-notice" role="status">{notice.startsWith('https://')?<a href={notice}>{notice}</a>:notice}</small>}
 </div></>;
 return <div className="community-actions">{releaseId&&<button type="button" onClick={()=>play(releaseId,catalogue,undefined,queueSource||artistName||"Single release")}>Listen</button>}{!listenOnly&&<>{userId?<>{releaseId&&<button type="button" disabled={pending.includes('saved')} aria-pressed={isSaved} onClick={()=>void change('saved')}>{isSaved?'Saved · Remove':'Save song'}</button>}{allowFollow&&userId!==artistId&&<button type="button" disabled={pending.includes('following')} aria-pressed={isFollowing} onClick={()=>void change('following')}>{isFollowing?'Following · Unfollow':'Follow artist'}</button>}{releaseId&&playlists.length>0&&<><label>Add to playlist<select aria-label="Existing playlist" value={playlist} onChange={e=>setPlaylist(e.target.value)}><option value="">Choose playlist</option>{playlists.map(p=><option key={p.item_id} value={p.item_id}>{p.label}</option>)}</select></label><button type="button" disabled={!playlist||pending.includes('playlist')} onClick={()=>void change('playlist')}>Add to playlist</button></>}</>:<Link href={'/login?next='+encodeURIComponent(releaseId?'/billboard/'+releaseId:'/creators/'+artistId)}>{allowFollow?'Sign in to follow and save':'Sign in to save'}</Link>}</>}{notice&&<small role="status">{notice}</small>}</div>;
}
