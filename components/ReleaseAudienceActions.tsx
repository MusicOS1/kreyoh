'use client';
import {useState,useRef,useEffect} from 'react';
import Link from 'next/link';
import {useListening,type PublicTrack} from './ListeningProvider';
import {useReleaseLike} from './ReleaseLikesProvider';
import {backgroundInteraction} from '../lib/backgroundInteraction';
type Playlist={item_id:string;label:string;track_ids:string[]};
export default function ReleaseAudienceActions({releaseId,artistId,userId,saved=false,following=false,playlists=[],listenOnly=false,variant,artistName,profilePath,supportHref,releaseTitle,followerCount=null,cataloguePlays=null,allowFollow=true,catalogue,queueSource}:{releaseId?:string;artistId:string;userId?:string;saved?:boolean;following?:boolean;playlists?:Playlist[];listenOnly?:boolean;variant?:'artistHero'|'artistTrack';artistName?:string;profilePath?:string;supportHref?:string;releaseTitle?:string;followerCount?:number|null;cataloguePlays?:number|null;allowFollow?:boolean;catalogue?:PublicTrack[];queueSource?:string}){
 const [availableLists,setAvailableLists]=useState(playlists),[newName,setNewName]=useState('');
 const [followers,setFollowers]=useState(followerCount);
 useEffect(()=>{setFollowers(followerCount);},[followerCount,artistId]);
 const reaction=useReleaseLike(!listenOnly&&!variant?releaseId||"": "");
 const {play}=useListening();const [isFollowing,setFollowing]=useState(following),[playlist,setPlaylist]=useState(''),[pending,setPending]=useState<string[]>([]),[notice,setNotice]=useState('');const lock=useRef(new Set<string>());
 async function change(kind:string){if(lock.current.has(kind))return;lock.current.add(kind);setPending([...lock.current]);setNotice('');try{
  let result:{ok:boolean;error?:string;followerCount?:number|null;trackIds?:string[]};
  if(kind==='following'){const response=await fetch('/api/fan/follow',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({artistId,following:!isFollowing}),signal:AbortSignal.timeout(15000)});result=await response.json();}
  else if(kind==='playlist')result=await backgroundInteraction('playlistAdd',{id:playlist,releaseId});
  else throw Error('Invalid library action.');
  if(!result.ok)throw Error(result.error||'Could not save.');if(kind==='playlist'&&result.trackIds)setAvailableLists(old=>old.map(item=>item.item_id===playlist?{...item,track_ids:result.trackIds!}:item));if(kind==='following'){setFollowing(v=>!v);if(result.followerCount!==undefined)setFollowers(result.followerCount);}setNotice(kind==='playlist'?'Added to playlist.':kind==='following'?(isFollowing?'Unfollowed artist.':'You are now following this artist.'):'Saved.');
 }catch(e){setNotice(e instanceof Error?e.message:'Please retry.');}finally{lock.current.delete(kind);setPending([...lock.current]);}}
 async function createList(){
  const title=newName.trim();if(!title||!releaseId||lock.current.has('create'))return;
  lock.current.add('create');setPending([...lock.current]);setNotice('');
  try{const id=crypto.randomUUID();const result=await backgroundInteraction<{ok:boolean;error?:string}>('library',{kind:'playlist',id,enabled:true,label:title,trackIds:[releaseId]});if(!result.ok)throw Error(result.error||'Could not create playlist.');
   setAvailableLists(old=>[...old,{item_id:id,label:title,track_ids:[releaseId]}]);setPlaylist(id);setNewName('');setNotice('Playlist created and song added.');
  }catch(error){setNotice(error instanceof Error?error.message:'Could not create playlist.');}finally{lock.current.delete('create');setPending([...lock.current]);}
 }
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
  {supportHref&&<Link className="epk-support-action" href={supportHref}>Support</Link>}
  {profilePath&&<button className="epk-share-action" type="button" aria-label="Share artist profile" onClick={()=>void shareProfile()}><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.5 6.6-4M8.7 13.5l6.6 4"/></svg></button>}
  {notice&&<small className="epk-action-notice" role="status">{notice.startsWith('https://')?<a href={notice}>{notice}</a>:notice}</small>}
 </div></>;
 return <div className="community-actions">{releaseId&&<button type="button" onClick={()=>play(releaseId,catalogue,undefined,queueSource||artistName||"Single release")}>Listen</button>}{!listenOnly&&<>{userId?<>{releaseId&&<button type="button" disabled={!reaction.available||reaction.pending} aria-pressed={reaction.liked} onClick={reaction.toggle}>{reaction.liked?'Liked · Remove':'Like song'}</button>}{allowFollow&&userId!==artistId&&<button type="button" disabled={pending.includes('following')} aria-pressed={isFollowing} onClick={()=>void change('following')}>{isFollowing?'Following · Unfollow':'Follow artist'}</button>}{releaseId&&availableLists.length>0&&<><label>Add to playlist<select aria-label="Existing playlist" value={playlist} onChange={e=>setPlaylist(e.target.value)}><option value="">Choose playlist</option>{availableLists.map(p=><option key={p.item_id} disabled={Boolean(releaseId&&p.track_ids.includes(releaseId))} value={p.item_id}>{p.label}{releaseId&&p.track_ids.includes(releaseId)?' · Added':''}</option>)}</select></label><button type="button" disabled={!playlist||pending.includes('playlist')||availableLists.some(p=>p.item_id===playlist&&Boolean(releaseId&&p.track_ids.includes(releaseId)))} onClick={()=>void change('playlist')}>Add to playlist</button></>}{releaseId&&<form onSubmit={event=>{event.preventDefault();void createList();}}><label>New playlist<input maxLength={60} required value={newName} onChange={event=>setNewName(event.target.value)} placeholder="Playlist name"/></label><button type="submit" disabled={!newName.trim()||pending.includes('create')}>Create &amp; add</button></form>}</>:<Link href={'/login?next='+encodeURIComponent(releaseId?'/billboard/'+releaseId:'/creators/'+artistId)}>{allowFollow?'Sign in to follow and save':'Sign in to save'}</Link>}</>}{notice&&<small role="status">{notice}</small>}</div>;
}
