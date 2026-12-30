"use client";
import type {DiscoveryItem} from '../lib/discoveryContent';
import {releasePath} from "../lib/releaseLinks";
import type {MusicArtist} from '../lib/musicArtistsTypes';
import {creditedToArtist,releaseHasArtist} from '../lib/releaseArtistMatch';
import type {FanHeroConfig,FanHeroArea} from '../lib/fanHeroConfig';
import {useEffect,useMemo,useRef,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useReleaseLikes} from "./ReleaseLikesProvider";
import {useListening} from './ListeningProvider';
import {readPreference,writePreference} from '../lib/listeningState';
import './streaming/streaming.css';
import {SearchIcon,PlayIcon,ArrowUpRight} from './Icons';
import {StreamSidebar,StreamMobileNav} from './streaming/StreamNavigation';
import StreamArtistHero from './streaming/StreamArtistHero';
import ConfiguredFanHero from './ConfiguredFanHero';
import ArtworkOfTheWeek from './ArtworkOfTheWeek';
import {publishedArtworkOfWeek} from '../lib/artworkOfWeek';
import ShowsLanding from './ShowsLanding';
import StreamTrackRow from './streaming/StreamTrackRow';
import ArtistDiscovery from './ArtistDiscovery';
import {moveQueueTrack} from '../lib/playerQueue';
import {resolvePlaylist,type PlaylistEdition} from '../lib/weeklyPlaylist';
import {backgroundInteraction} from '../lib/backgroundInteraction';
type Release={public_slug?:string|null;attributed_artist_profile_id?:string;explicit_artist_link?:boolean;featured_artist_ids?:string[];id:string;title:string;artist_id:string;artist_name:string;collection:string;description?:string;has_cover:boolean;release_at:string;votes:number;likes?:number;genre?:string};
type Item={kind:string;item_id:string;label:string;track_ids:string[];updated_at:string};
export default function ListenerExperience({releases,userId,name,initialTab='For You',initialLibrary=[],votedIds=[],likedIds=[],unread=0,editorial=[],loadWarning,heroSettings,artistsDirectory:publicProfiles=[],followedCreators=[],featuredArtistId="",showFanNav=true,rotation,rotationArchive=[],requestedEdition}:{rotation?:PlaylistEdition|null;rotationArchive?:PlaylistEdition[];requestedEdition?:string;releases:Release[];userId?:string;name?:string;initialTab?:string;initialLibrary?:Item[];votedIds?:string[];likedIds?:string[];unread?:number;editorial?:DiscoveryItem[];loadWarning?:string;heroSettings?:Record<FanHeroArea,FanHeroConfig>;artistsDirectory?:MusicArtist[];followedCreators?:{id:string;name:string}[];featuredArtistId?:string;showFanNav?:boolean}){
 const router=useRouter();
 const artistsDirectory=useMemo(()=>publicProfiles.filter(artist=>artist.roles.includes('Artist')||releases.some(release=>releaseHasArtist(release,artist.id,artist.name))),[publicProfiles,releases]);
 const[tab,setTab]=useState(initialTab),[query,setQuery]=useState(''),[library,setLibrary]=useState(initialLibrary),[notice,setNotice]=useState(''),[pendingItems,setPendingItems]=useState<Set<string>>(()=>new Set()),[playlistName,setPlaylistName]=useState(''),[playlistId,setPlaylistId]=useState('');
 const [visibleCount,setVisibleCount]=useState(20);
 const [collectionId,setCollectionId]=useState("");
 const [creatingPlaylist,setCreatingPlaylist]=useState(false),[itemNotices,setItemNotices]=useState<Record<string,string>>({});
 const playlistCreation=useRef(false);
 useEffect(()=>setVisibleCount(20),[tab,query,playlistId]);
 const libraryRequests=useRef(new Set<string>());
 const itemPending=(kind:string,id:string)=>pendingItems.has(`${kind}:${id}`);
 const followRequests=useRef(new Set<string>());
 const [pendingFollows,setPendingFollows]=useState<Set<string>>(()=>new Set());
 const followPending=(id:string)=>pendingFollows.has(id);
 const remembered=useRef(new Set<string>());
 const {progress,play:playSong,seek}=useListening();
 const {entries:liveLikes}=useReleaseLikes();
 const likedSet=useMemo(()=>new Set(likedIds),[likedIds]);
 useEffect(()=>{
  if(!userId)return;
  const update=(event:Event)=>{
   const {kind,id,enabled}=(event as CustomEvent).detail||{};
   if(kind!=="saved"||typeof id!=="string"||typeof enabled!=="boolean")return;
   setLibrary(old=>[...old.filter(item=>item.kind!=="saved"||item.item_id!==id),...(enabled?[{kind:"saved",item_id:id,label:"",track_ids:[],updated_at:new Date().toISOString()}]:[])]);
  };
  window.addEventListener("fm-library-change",update);
  return()=>window.removeEventListener("fm-library-change",update);
 },[userId]);
 const contextKey=`fm-context:${userId||'public'}`;
 const contextReady=useRef(false);
 useEffect(()=>{const saved=readPreference<{tab?:string;query?:string;playlistId?:string}>(contextKey);if(!location.search&&saved){if(['For You','Artists','Albums & EPs','Shows','Billboard','My Library','Following','Recently played','Playlist of the Week'].includes(saved.tab||''))setTab(saved.tab!);if(typeof saved.query==='string')setQuery(saved.query.slice(0,200));if(initialLibrary.some(x=>x.kind==='playlist'&&x.item_id===saved.playlistId))setPlaylistId(saved.playlistId!);}contextReady.current=true;},[contextKey]);
 useEffect(()=>{if(contextReady.current)writePreference(contextKey,{tab,query,playlistId});},[contextKey,tab,query,playlistId]);
 const previousTab=useRef(initialTab);
 useEffect(()=>{if(previousTab.current!==initialTab){setTab(initialTab);previousTab.current=initialTab;}},[initialTab]);
 useEffect(()=>{if(progress.id&&progress.isPlaying)void remember(progress.id);},[progress.id,progress.isPlaying]);
 useEffect(()=>{if(tab==="Billboard")router.replace("/billboard");},[tab]);
 const has=(kind:string,id:string)=>library.some(x=>x.kind===kind&&x.item_id===id);
 const artistHighlights=artistsDirectory.slice(0,8);
 // Show a real, published artist before any generic promotional artwork.
 const spotlightArtist=useMemo(()=>artistsDirectory.find(artist=>artist.id===featuredArtistId)||
  artistsDirectory.find(artist=>(artist.hero||artist.avatar)&&releases.some(release=>releaseHasArtist(release,artist.id,artist.name)))||
  artistsDirectory.find(artist=>artist.hero||artist.avatar)||null,[artistsDirectory,releases,featuredArtistId]);
 const publicArtistById=useMemo(()=>new Map(publicProfiles.map(artist=>[artist.id,artist])),[publicProfiles]);
 const followedCreatorById=useMemo(()=>new Map([...publicProfiles,...followedCreators].map(artist=>[artist.id,artist])),[publicProfiles,followedCreators]);
 const verifiedArtistForRelease=(release:Release)=>{
  const artist=publicArtistById.get(release.attributed_artist_profile_id||release.artist_id);
  return artist&&releaseHasArtist(release,artist.id,artist.name)?artist:null;
 };
 function openArtist(id:string){const artist=publicArtistById.get(id);if(artist)router.push('/creators/'+encodeURIComponent(artist.slug||artist.id));}
 const lists=library.filter(x=>x.kind==='playlist');
 const collections=useMemo(()=>Array.from(new Map(releases.filter(r=>r.collection).map(r=>[`${r.artist_id}:${r.collection}`,{id:`${r.artist_id}:${r.collection}`,name:r.collection,artist:r.artist_name,songs:releases.filter(x=>x.artist_id===r.artist_id&&x.collection===r.collection)}])).values()),[releases]);
 const selectedCollection=collections.find(c=>c.id===collectionId);
 const activeList=lists.find(x=>x.item_id===playlistId);
 const weeklyPlaylist=rotationArchive.find(item=>item.start===requestedEdition)||rotation;
 const weeklyTracks=useMemo(()=>resolvePlaylist(releases,weeklyPlaylist?.trackIds||[]),[releases,weeklyPlaylist]);
 const currentRotationTracks=useMemo(()=>resolvePlaylist(releases,rotation?.trackIds||[]),[releases,rotation]);
 const rows=useMemo(()=>{
  let source=[...releases];
  if(tab==='My Library')source=playlistId?source.filter(r=>library.find(x=>x.item_id===playlistId&&x.kind==='playlist')?.track_ids.includes(r.id)):source.filter(r=>liveLikes[r.id]?.changed?liveLikes[r.id].liked:likedSet.has(r.id)||library.some(x=>x.kind==='saved'&&x.item_id===r.id));
  if(tab==='Following'){
   const followedIds=new Set(library.filter(x=>x.kind==='following').map(x=>x.item_id));
   source=source.filter(release=>[release.attributed_artist_profile_id||release.artist_id,...(release.explicit_artist_link?release.featured_artist_ids||[]:[])].some(id=>{
    const creator=followedCreatorById.get(id);
    return followedIds.has(id)&&Boolean(creator&&releaseHasArtist(release,creator.id,creator.name));
   }));
  }
  if(tab==='Recently played')source=source.filter(r=>library.some(x=>x.kind==='recent'&&x.item_id===r.id)).sort((a,b)=>(library.find(x=>x.kind==='recent'&&x.item_id===b.id)?.updated_at||'').localeCompare(library.find(x=>x.kind==='recent'&&x.item_id===a.id)?.updated_at||''));
  if(tab==='My Library'&&playlistId){const ids=library.find(x=>x.kind==='playlist'&&x.item_id===playlistId)?.track_ids||[];source.sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id));}
  if(tab==='Artists')source=[];
  if(tab==='For You'||tab==='Following')source.sort((a,b)=>b.release_at.localeCompare(a.release_at));
  return source.filter(r=>`${r.title} ${r.artist_name} ${r.collection||''}`.toLowerCase().includes(query.toLowerCase()));
 },[releases,tab,library,playlistId,query,followedCreatorById,liveLikes,likedSet]);
 const area=({"For You":"for-you","Artists":"artists","Albums & EPs":"albums","Shows":"shows","Billboard":"billboard","My Library":"library","Following":"following","Recently played":"recent"} as Record<string,FanHeroArea>)[tab]||"for-you";
 const configured=heroSettings?.[area];
 const hero=configured?.enabled?configured:undefined;
 const artworkOfWeek=heroSettings?publishedArtworkOfWeek(heroSettings,releases):null;
 const featured=useMemo(()=>{
  if(hero?.releaseId)return "/api/releases/"+hero.releaseId+"/media?kind=cover";
  if(hero?.image)return hero.image;
  if(tab==='For You'&&!hero&&spotlightArtist&&(spotlightArtist.hero||spotlightArtist.avatar))return spotlightArtist.hero||spotlightArtist.avatar||"/branding/fackts-creative-community.jpg";
  if(tab==='Artists'){
   const artistWithPhoto=artistsDirectory.find(item=>item.hero||item.avatar);
   if(artistWithPhoto)return artistWithPhoto.hero||artistWithPhoto.avatar||"/branding/fackts-creative-community.jpg";
  }
  const available=tab==='For You'?releases:rows.length?rows:releases;
  const cover=available.find(r=>r.has_cover);
  const editorialPhoto=(tab==='Shows'?editorial.find(item=>item.kind==='show'&&item.image):editorial.find(item=>item.kind==='feature'&&item.image))?.image;
  // Use actual release artwork and FACKTS photography, never a fabricated portrait.
  return cover?"/api/releases/"+cover.id+"/media?kind=cover":editorialPhoto||(
   tab==='Shows'?"/branding/fackts-creator-red-wide.jpg":
   tab==='Albums & EPs'?"/branding/fackts-monnokid-workspace.jpg":
   "/branding/fackts-creative-community.jpg");
 },[tab,releases,rows,editorial,hero,artistsDirectory,spotlightArtist]);

 async function followArtist(id:string,enabled:boolean){
  if(!userId||followRequests.current.has(id))return;
  const previous=library.find(item=>item.kind==='following'&&item.item_id===id);
  followRequests.current.add(id);setPendingFollows(new Set(followRequests.current));
  setLibrary(old=>[...old.filter(item=>!(item.kind==='following'&&item.item_id===id)),...(enabled?[{kind:'following',item_id:id,label:'',track_ids:[],updated_at:new Date().toISOString()}]:[])]);
  try{
   const response=await fetch('/api/fan/follow',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({artistId:id,following:enabled}),signal:AbortSignal.timeout(15000)});
   const result=await response.json();
   if(!response.ok||!result.ok)throw new Error(result.error||'Could not save this follow. Please try again.');
  }catch(error){
   setLibrary(old=>[...old.filter(item=>!(item.kind==='following'&&item.item_id===id)),...(previous?[previous]:[])]);
   setNotice(error instanceof Error&&error.name==='Error'?error.message:'Your follow could not be saved. Reconnect and try again.');
  }finally{followRequests.current.delete(id);setPendingFollows(new Set(followRequests.current));}
 }
 async function change(kind:string,id:string,enabled:boolean,label='',ids:string[]=[]){
  if(kind==='following')return followArtist(id,enabled);
  const key=`${kind}:${id}`;
  if(!userId||libraryRequests.current.has(key))return;
  setItemNotices(old=>({...old,[key]:''}));
  const previous=library.find(item=>item.kind===kind&&item.item_id===id);
  libraryRequests.current.add(key);setPendingItems(new Set(libraryRequests.current));
  setLibrary(old=>[...old.filter(item=>!(item.kind===kind&&item.item_id===id)),...(enabled?[{kind,item_id:id,label,track_ids:ids,updated_at:new Date().toISOString()}]:[])]);
  try{
   const result=await backgroundInteraction<{ok:boolean;error?:string}>('library',{kind,id,enabled,label,trackIds:ids});
   if(!result.ok)throw new Error(result.error||'Could not save. Try again.');
   return true;
  }catch(error){
   setLibrary(old=>[...old.filter(item=>!(item.kind===kind&&item.item_id===id)),...(previous?[previous]:[])]);
   const message=error instanceof Error?error.message:'Your change could not be saved. Reconnect and try again.';
   setItemNotices(old=>({...old,[key]:message}));setNotice(message);return false;
  }finally{libraryRequests.current.delete(key);setPendingItems(new Set(libraryRequests.current));}
 }
 async function addToList(id:string,releaseId:string){
  const key="playlist:"+id;if(!userId||libraryRequests.current.has(key))return;
  libraryRequests.current.add(key);setPendingItems(new Set(libraryRequests.current));
  try{const result=await backgroundInteraction<{ok:boolean;error?:string;trackIds?:string[]}>("playlistAdd",{id,releaseId});
   if(!result.ok||!result.trackIds)throw Error(result.error||"Could not add the song.");
   setLibrary(old=>old.map(item=>item.kind==="playlist"&&item.item_id===id?{...item,track_ids:result.trackIds!,updated_at:new Date().toISOString()}:item));setNotice("Added to playlist.");
  }catch(error){setNotice(error instanceof Error?error.message:"Could not add the song.");}
  finally{libraryRequests.current.delete(key);setPendingItems(new Set(libraryRequests.current));}
 }
 function playById(id:string,source:Release[]=rows,label=activeList?.label||(query.trim()?"Search results":tab==="For You"?"Discover":tab),mode?:"start"|"shuffle"){playSong(id,source,library.filter(item=>item.kind==="saved").map(item=>item.item_id),label,mode);}
 function launchList(source:Release[],label:string,shuffle=false){if(source.length)playById(source[0].id,source,label,shuffle?"shuffle":"start");}
 async function createPlaylist(title:string,trackIds:string[]=[]){const name=title.trim();if(!name||playlistCreation.current)return;playlistCreation.current=true;setCreatingPlaylist(true);const id=crypto.randomUUID();try{if(await change("playlist",id,true,name,trackIds)){setPlaylistId(id);setTab("My Library");setQuery("");setPlaylistName("");}}finally{playlistCreation.current=false;setCreatingPlaylist(false);}}
 function play(r:Release,source:Release[]=rows,label?:string){playById(r.id,source.length?source:[r],label);}
 async function remember(id:string){if(!userId||remembered.current.has(id))return;remembered.current.add(id);try{const result=await backgroundInteraction<{ok:boolean}>('library',{kind:'recent',id,enabled:true});if(result.ok)setLibrary(old=>[{kind:'recent',item_id:id,label:'',track_ids:[],updated_at:new Date().toISOString()},...old.filter(x=>x.kind!=='recent'||x.item_id!==id)]);else remembered.current.delete(id);}catch{remembered.current.delete(id);}}
 const tabs=userId?['For You','Artists','Albums & EPs','Shows','Billboard','My Library','Following','Recently played','Playlist of the Week']:['For You','Artists','Albums & EPs','Shows','Billboard'];
 const selectTab=(value:string)=>{if(value==="Billboard"){router.push("/billboard");return;}setTab(value);setQuery('');setCollectionId("");};
 const recent=library.filter(item=>item.kind==='recent').map(item=>releases.find(release=>release.id===item.item_id)).filter((item):item is Release=>Boolean(item)).slice(0,5);
 const spotlightTracks=spotlightArtist?releases.filter(r=>releaseHasArtist(r,spotlightArtist.id,spotlightArtist.name)).slice(0,4):[];
 const firstSpotlightTrack=spotlightTracks[0];
 const searchRef=useRef<HTMLInputElement>(null);
 const focusSearch=()=>{searchRef.current?.focus();searchRef.current?.scrollIntoView({block:"start",behavior:"smooth"});};
 const matchingArtists=artistsDirectory.filter(a=>[a.name,a.location,a.tagline,...a.genres].join(" ").toLowerCase().includes(query.trim().toLowerCase())).slice(0,12);
 const matchingTracks=releases.filter(r=>[r.title,r.artist_name,r.collection||"",r.genre||""].join(" ").toLowerCase().includes(query.trim().toLowerCase())).slice(0,40);
 const currentRelease=releases.find(r=>r.id===progress.id)||null;
 const activeArtist=currentRelease?artistsDirectory.find(a=>releaseHasArtist(currentRelease,a.id,a.name)):null;
 const trackList=(tracks:Release[],isChart=false,sourceLabel?:string)=> <div className="fs-track-list">
  {tracks.slice(0,visibleCount).map((release,index)=><StreamTrackRow
    key={release.id} release={release} rank={isChart?index+1:undefined} userId={userId}
    active={progress.id===release.id} isPlaying={progress.isPlaying} liked={likedSet.has(release.id)}
    onPlay={()=>play(release,tracks,sourceLabel||(query.trim()?"Search results":tab==="My Library"?activeList?.label||"Liked songs":tab==="For You"?"Fresh releases":tab))}
    onArtist={verifiedArtistForRelease(release)?()=>openArtist(verifiedArtistForRelease(release)!.id):undefined}
    onSeek={time=>seek(release.id,time)} position={progress.position} duration={progress.duration}
    playlists={lists} playlistPending={id=>itemPending("playlist",id)}
    onAddPlaylist={id=>void addToList(id,release.id)}
    onCreatePlaylist={title=>void createPlaylist(title,[release.id])}
    onMove={tab==="My Library"&&activeList?direction=>{const index=activeList.track_ids.indexOf(release.id);const next=index+direction;if(index>=0&&next>=0&&next<activeList.track_ids.length)void change("playlist",activeList.item_id,true,activeList.label,moveQueueTrack(activeList.track_ids,index,next));}:undefined}
    onRemove={tab==="My Library"&&activeList?()=>void change("playlist",activeList.item_id,true,activeList.label,activeList.track_ids.filter(id=>id!==release.id)):undefined}
    isBillboard={isChart} voted={votedIds.includes(release.id)}
    notice={itemNotices["saved:"+release.id]}
  />)}
  {tracks.length>visibleCount&&<button className="fs-loadmore" type="button" onClick={()=>setVisibleCount(n=>n+20)}>Show more songs · {tracks.length-visibleCount} remaining</button>}
 </div>;
 const shelf=(title:string,items:Release[])=>items.length>0&&<section className="fs-section" aria-label={title}>
   <div className="fs-section-heading"><h2>{title}</h2><button type="button" onClick={()=>selectTab("Albums & EPs")}>See all <ArrowUpRight size={16}/></button></div>
   <div className="fs-album-shelf">{items.slice(0,5).map(r=><button type="button" key={r.id} onClick={()=>play(r,items,title)} className="fs-album-tile">
     <div className="fs-album-art">{r.has_cover?<img src={"/api/releases/"+r.id+"/media?kind=cover"} alt=""/>:<span>♫</span>}<span className="fs-album-hover"><PlayIcon size={18}/></span></div>
     <strong>{r.title}</strong><span>{r.artist_name}</span>
   </button>)}</div>
 </section>;
 return <main className="fm-streaming-ui">
  <StreamSidebar active={tab} onSelect={selectTab} onSearch={focusSearch} userId={userId} lists={lists} playlistId={playlistId}
   onPlaylist={id=>{setPlaylistId(id);setTab("My Library");setQuery("");}}/>
  <div className="fs-content">
   <header className="fs-content-topbar">
    <label className="fs-search"><SearchIcon size={19}/><input ref={searchRef} type="search" value={query}
      onChange={e=>setQuery(e.target.value)} placeholder="Search songs, artists and releases…" aria-label="Search FACKTS Music"/></label>
   </header>
   {loadWarning&&<p className="fs-notice" role="alert">{loadWarning}</p>}
   {notice&&<p className="fs-notice" role="status">{notice}</p>}
   {query.trim()?<div className="fs-main-view">
    <div className="fs-page-heading"><span>SEARCH RESULTS</span><h1>Results for “{query.trim()}”</h1><p>Artists and music already published on FACKTS.</p></div>
    {matchingArtists.length>0&&<section className="fs-section"><div className="fs-section-heading"><h2>Artists</h2></div>
     <div className="fs-artist-grid">{matchingArtists.map(a=><button type="button" className="fs-artist-tile" key={a.id} onClick={()=>openArtist(a.id)}>
       <div>{a.avatar||a.hero?<img src={a.avatar||a.hero||""} alt="" loading="lazy"/>:<span>{a.name.slice(0,1)}</span>}</div>
       <strong>{a.name}</strong><small>{a.genres.slice(0,2).join(" · ")||a.location||"Artist"}</small>
     </button>)}</div></section>}
    <section className="fs-section"><div className="fs-section-heading"><h2>Songs</h2><span>{matchingTracks.length} results</span></div>
      {matchingTracks.length?trackList(matchingTracks):<div className="fs-empty">No published songs match that search.</div>}
    </section>
   </div>:<>
    {tab==="For You"&&<div className="fs-main-view fm-discover-page">
     <div className="fm-discover-intro">
      <div><span>DISCOVER / FACKTS MUSIC</span><strong>Real artists. Real music.</strong></div>
      <small>Handpicked sounds and artwork from our community</small>
     </div>
     <section className={"fm-discover-feature-zone"+(artworkOfWeek?" with-artwork":"")} aria-label="Discover featured music">
      <div className="fm-discover-artist-feature">
       <div className="fm-discover-feature-label"><span aria-hidden="true"/> IN THE SPOTLIGHT</div>
       {hero?<ConfiguredFanHero hero={hero} fallbackImage={featured}/>:<StreamArtistHero artist={spotlightArtist} track={firstSpotlightTrack} onPlay={id=>playById(id,spotlightArtist?releases.filter(r=>releaseHasArtist(r,spotlightArtist.id,spotlightArtist.name)):[],spotlightArtist?.name||"Spotlight")}
        onOpen={openArtist} onFollow={id=>void change("following",id,!has("following",id))}
        following={Boolean(spotlightArtist&&has("following",spotlightArtist.id))}
        followPending={Boolean(spotlightArtist&&followPending(spotlightArtist.id))}
        userId={userId} fallbackImage={featured}/>}
      </div>
      {artworkOfWeek&&<ArtworkOfTheWeek feature={artworkOfWeek}/>}
     </section>
     {rotation&&currentRotationTracks.length>0&&<section className="fs-weekly-feature"><div className="fs-playlist-mosaic">{currentRotationTracks.slice(0,4).map(r=><img key={r.id} src={r.has_cover?`/api/releases/${r.id}/media?kind=cover`:"/branding/fackts-music-mark.webp"} loading="lazy" alt=""/>)}</div><div><span className="fs-weekly-kicker">FORTNIGHTLY PLAYLIST</span><h2>{rotation.name}</h2><p>{rotation.description}</p><div className="fs-playlist-actions"><button type="button" onClick={()=>launchList(currentRotationTracks,rotation.name+" · "+rotation.edition)}><PlayIcon size={18}/> Play</button><Link href="/listen?tab=Playlist%20of%20the%20Week">View playlist · {currentRotationTracks.length} songs</Link></div></div></section>}
     {recent.length>0&&<section className="fs-section">
       <div className="fs-section-heading"><h2>Pick up where you left off</h2><button type="button" onClick={()=>selectTab("Recently played")}>History <ArrowUpRight size={16}/></button></div>
       <div className="fs-recent">{recent.map(r=><button type="button" key={r.id} onClick={()=>play(r,recent,"Recently played")}>
        {r.has_cover?<img src={"/api/releases/"+r.id+"/media?kind=cover"} alt=""/>:<span>♫</span>}
        <span><strong>{r.title}</strong><small>{r.artist_name}</small></span><PlayIcon size={18}/></button>)}</div>
      </section>}
      {shelf("Made on FACKTS",[...releases].sort((a,b)=>b.release_at.localeCompare(a.release_at)))}
      <section className="fs-section"><div className="fs-section-heading"><h2>Discover artists</h2><button type="button" onClick={()=>selectTab("Artists")}>Explore all <ArrowUpRight size={16}/></button></div>
        <div className="fs-artist-grid">{artistHighlights.map(a=><button type="button" className="fs-artist-tile" key={a.id} onClick={()=>openArtist(a.id)}>
          <div>{a.avatar||a.hero?<img src={a.avatar||a.hero||""} alt="" loading="lazy"/>:<span>{a.name.slice(0,1)}</span>}</div>
          <strong>{a.name}</strong><small>{a.genres.slice(0,2).join(" · ")||a.location||"FACKTS artist"}</small>
        </button>)}</div>
        {!artistHighlights.length&&<p className="fs-empty">Public artist profiles will appear here when ready.</p>}
      </section>
      <section className="fs-section"><div className="fs-section-heading"><h2>Fresh releases</h2><button type="button" onClick={()=>selectTab("Albums & EPs")}>View releases <ArrowUpRight size={16}/></button></div>
       {releases.length?trackList([...releases].sort((a,b)=>b.release_at.localeCompare(a.release_at)).slice(0,12)):<p className="fs-empty">Approved releases will appear here once published.</p>}
      </section>
    </div>}
    {tab==="Artists"&&<div className="fs-main-view">{hero&&<ConfiguredFanHero hero={hero} fallbackImage={featured}/>}<ArtistDiscovery artists={artistsDirectory} releases={releases} onPlay={(r,tracks)=>play(r,tracks,r.artist_name)}/></div>}
    {tab==="Albums & EPs"&&<div className="fs-main-view">
      {hero?<ConfiguredFanHero hero={hero} fallbackImage={featured}/>:<div className="fs-page-heading"><span>THE CATALOGUE</span><h1>Albums &amp; EPs</h1><p>Discover real collections and releases from FACKTS artists.</p></div>}
      {selectedCollection?<section className="fs-section"><div className="fs-section-heading"><button type="button" onClick={()=>setCollectionId("")}>← All collections</button><button type="button" onClick={()=>play(selectedCollection.songs[0],selectedCollection.songs,selectedCollection.name)}>Play all <PlayIcon size={16}/></button></div><h2>{selectedCollection.name}</h2><p>{selectedCollection.artist} · {selectedCollection.songs.length} songs</p>{trackList(selectedCollection.songs,false,selectedCollection.name)}</section>:<>
      {collections.length>0&&<section className="fs-section"><div className="fs-section-heading"><h2>Collections</h2><span>{collections.length} collections</span></div>
       <div className="fs-album-shelf">{collections.map(c=><button type="button" className="fs-album-tile" key={c.id}
        onClick={()=>{setCollectionId(c.id);setVisibleCount(20);}}>
        <div className="fs-album-art">{c.songs[0]?.has_cover?<img src={"/api/releases/"+c.songs[0].id+"/media?kind=cover"} alt=""/>:<span>♫</span>}</div>
        <strong>{c.name}</strong><span>{c.artist} · {c.songs.length} tracks</span></button>)}</div>
      </section>}
      <section className="fs-section"><div className="fs-section-heading"><h2>All published music</h2><span>{releases.length} songs</span></div>
       {releases.length?trackList(releases):<p className="fs-empty">Published music will appear here.</p>}
      </section></>}
    </div>}
    {tab==="Billboard"&&<div className="fs-main-view">{hero?<ConfiguredFanHero hero={hero} fallbackImage={featured}/>:<div className="fs-page-heading">
      <span>THE FACKTS CHART</span><h1>Billboard</h1><p>Music making moves across the FACKTS community.</p></div>}
      {rows.length?trackList(rows,true):<p className="fs-empty">The chart will appear once live releases are available.</p>}
    </div>}
    {tab==="Shows"&&<div className="fs-main-view"><ShowsLanding items={editorial}/></div>}
    {tab==="Playlist of the Week"&&<div className="fs-main-view"><Link href="/listen?tab=For%20You">← Discover</Link>
     {weeklyPlaylist?<><section className="fs-weekly-feature"><div className="fs-playlist-mosaic">{weeklyTracks.slice(0,4).map(r=><img key={r.id} src={r.has_cover?`/api/releases/${r.id}/media?kind=cover`:"/branding/fackts-music-mark.webp"} alt=""/>)}</div><div><span className="fs-weekly-kicker">FORTNIGHTLY PLAYLIST · {weeklyPlaylist.edition}</span><h1>{weeklyPlaylist.name}</h1><p>{weeklyPlaylist.description}</p><p>Curated by FACKTS Music · {weeklyTracks.length} songs</p><div className="fs-playlist-actions"><button disabled={!weeklyTracks.length} onClick={()=>launchList(weeklyTracks,weeklyPlaylist.name+" · "+weeklyPlaylist.edition)}><PlayIcon size={18}/> Play</button><button disabled={!weeklyTracks.length} onClick={()=>launchList(weeklyTracks,weeklyPlaylist.name+" · "+weeklyPlaylist.edition,true)}>Shuffle</button>{userId?<button disabled={!weeklyTracks.length||has("playlist",weeklyPlaylist.id)||itemPending("playlist",weeklyPlaylist.id)} onClick={()=>void change("playlist",weeklyPlaylist.id,true,weeklyPlaylist.name+" · "+weeklyPlaylist.edition,weeklyTracks.map(r=>r.id))}>{has("playlist",weeklyPlaylist.id)?"Saved":"Save to library"}</button>:<Link href={"/login?next="+encodeURIComponent("/listen?tab=Playlist%20of%20the%20Week&edition="+weeklyPlaylist.start)}>Sign in to save</Link>}</div></div></section>{weeklyTracks.length?trackList(weeklyTracks,false,weeklyPlaylist.name+" · "+weeklyPlaylist.edition):<p className="fs-empty">The selected releases are currently unavailable.</p>}</>:<p className="fs-empty">The next playlist is not available yet.</p>}
     {rotationArchive.length>0&&<section className="fs-section"><div className="fs-section-heading"><h2>Previous editions</h2></div><div className="fs-playlist-actions">{rotation&&<Link href="/listen?tab=Playlist%20of%20the%20Week">Current edition</Link>}{rotationArchive.map(item=><Link key={item.id} href={"/listen?tab=Playlist%20of%20the%20Week&edition="+item.start}>{item.edition}</Link>)}</div></section>}
    </div>}
    {tab==="My Library"&&<div className="fs-main-view">{hero?<ConfiguredFanHero hero={hero} fallbackImage={featured}/>:<div className="fs-page-heading"><span>YOUR SPACE</span><h1>Your library</h1>
      <p>Your favourite music, playlists and artists. Available when signed in.</p></div>}
     <section className="fs-library-controls">
      <div className="fs-library-pills"><button type="button" aria-pressed={!playlistId} onClick={()=>setPlaylistId("")}>♥ Liked songs</button>
       {lists.map(l=><button key={l.item_id} type="button" aria-pressed={playlistId===l.item_id} onClick={()=>setPlaylistId(l.item_id)}>{l.label}</button>)}
      </div>
      <form onSubmit={e=>{e.preventDefault();void createPlaylist(playlistName);}}>
       <label className="fs-sr-only" htmlFor="fs-playlist-name">Playlist name</label>
       <input id="fs-playlist-name" value={playlistName} onChange={e=>setPlaylistName(e.target.value)} required maxLength={60} placeholder="New playlist name"/>
       <button type="submit" disabled={creatingPlaylist}>{creatingPlaylist?"Creating…":"+ Create playlist"}</button>
      </form>
      {activeList&&<button type="button" className="fs-delete-playlist" disabled={itemPending("playlist",activeList.item_id)}
       onClick={async()=>{if(window.confirm(`Delete "${activeList.label}"? This only removes the playlist.`)&&await change("playlist",activeList.item_id,false))setPlaylistId("");}}>Delete playlist</button>}
     </section>
     <section className="fs-playlist-header"><h2>{activeList?.label||"Liked songs"}</h2><p>{rows.length} {rows.length===1?"song":"songs"}</p><div className="fs-playlist-actions"><button type="button" disabled={!rows.length} onClick={()=>launchList(rows,activeList?.label||"Liked songs")}><PlayIcon size={18}/> Play</button><button type="button" disabled={!rows.length} onClick={()=>launchList(rows,activeList?.label||"Liked songs",true)}>Shuffle</button>{activeList&&<button type="button" onClick={()=>{setTab("For You");setQuery("");}}>Find songs</button>}</div></section>
     {rows.length?trackList(rows):<div className="fs-empty">{activeList?"This playlist is empty. Find songs and add them from the song menu.":"Like a track to start your collection."}</div>}
    </div>}
    {(tab==="Following"||tab==="Recently played")&&<div className="fs-main-view">{hero?<ConfiguredFanHero hero={hero} fallbackImage={featured}/>:<div className="fs-page-heading">
      <span>YOUR MUSIC</span><h1>{tab==="Following"?"Following":"Recently played"}</h1><p>{tab==="Following"?"Latest music from artists you follow.":"Return to the music you listened to."}</p></div>}
      {rows.length?trackList(rows):<div className="fs-empty">{tab==="Following"?"Follow artists and their released music will show here.":"Your listening history will show here after you play music."}
       <button type="button" onClick={()=>selectTab("Artists")}>Explore artists <ArrowUpRight size={16}/></button></div>}
    </div>}
   </>}
  </div>
  <aside className="fs-right-rail" aria-label="Now playing and artist discovery">
   {currentRelease?<><div className="fs-rail-heading"><span className="fs-live-dot"/> NOW PLAYING</div>
    <div className="fs-rail-art">{currentRelease.has_cover?<img src={"/api/releases/"+currentRelease.id+"/media?kind=cover"} alt=""/>:<span>♫</span>}</div>
    <div className="fs-rail-song"><strong>{currentRelease.title}</strong>
     {activeArtist?<button type="button" onClick={()=>openArtist(activeArtist.id)}>{currentRelease.artist_name} ↗</button>:<span>{currentRelease.artist_name}</span>}
    </div>
    <Link href={releasePath(currentRelease)} className="fs-rail-link">Song details &amp; comments <ArrowUpRight size={16}/></Link>
   </>:<><div className="fs-rail-heading">YOUR NEXT DISCOVERY</div>
     <p className="fs-rail-intro">Meet the people behind the sound.</p>
     {artistHighlights.slice(0,4).map(a=><button type="button" className="fs-rail-artist" key={a.id} onClick={()=>openArtist(a.id)}>
      <span>{a.avatar||a.hero?<img src={a.avatar||a.hero||""} alt=""/>:a.name.slice(0,1)}</span>
      <span><strong>{a.name}</strong><small>{a.genres[0]||a.location||"Independent artist"}</small></span>
      <ArrowUpRight size={15}/>
     </button>)}</>}
   <div className="fs-rail-note">Discover artists. Find your sound. Stay close to the music.</div>
  </aside>
  <StreamMobileNav active={tab} onSelect={selectTab} onSearch={focusSearch} userId={userId}/>
 </main>;
}
