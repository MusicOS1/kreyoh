import {cache} from "react";
import {readAllRows} from "../../../lib/recordReads";
import {creatorSlugs} from "../../../lib/creatorLinks";
import {creatorShareMetadata} from "../../../lib/creatorShareMetadata";
import { notFound, redirect } from "next/navigation";
import FanPaymentPoint from "../../../components/FanPaymentPoint";
import AppShell from "../../../components/AppShell";
import ReleaseAudienceActions from "../../../components/ReleaseAudienceActions";
import {viewer,chart,publicFollowerCount} from "../../../lib/community";
import Link from "next/link";
import {releasePath} from "../../../lib/releaseLinks";
import PublicNavigation from "../../../components/PublicNavigation";
import PublicFooter from "../../../components/PublicFooter";
import "../../streaming-public.css";
import { creatorDisplayName } from "../../../lib/profileIdentity";
import {releaseHasArtist} from "../../../lib/releaseArtistMatch";
import { createAdminClient } from "../../../lib/supabase/admin";

const clean=(value:unknown)=>typeof value==="string"?value.trim():"";
const strings=(value:unknown):string[]=>Array.isArray(value)?value.map(clean).filter(Boolean):[];
const publicUrl=(value:unknown)=>{const raw=clean(value);try{const url=new URL(raw);return url.protocol==="https:"||url.protocol==="http:"?url.href:"";}catch{return "";}};
const imageUrl=(value:unknown)=>{const raw=clean(value);return raw.startsWith("/")&&!raw.startsWith("//")?raw:publicUrl(raw);};
function interviewEmbed(url:string){
 if(!url)return null;
 try{
  const p=new URL(url),host=p.hostname.toLowerCase().replace(/^www\./,"");
  if(host==="youtu.be"||host==="youtube.com"||host==="m.youtube.com"||host==="youtube-nocookie.com"){
   const id=host==="youtu.be"?p.pathname.split("/")[1]:p.searchParams.get("v")||p.pathname.split("/").filter(Boolean).pop();
   return id&&/^[\w-]{11}$/.test(id)?`https://www.youtube-nocookie.com/embed/${id}`:null;
  }
  if(host==="vimeo.com"||host==="player.vimeo.com"){const id=p.pathname.split("/").filter(Boolean).pop();return id&&/^\d+$/.test(id)?`https://player.vimeo.com/video/${id}`:null;}
 }catch{}
 return null;
}

const fields="id,stage_name,nickname,avatar_url,hero_image_url,bio,epk_tagline,location,skills_genres,social_links,streaming_links,top_songs,photo_catalog,interview_title,interview_url,creator_types,profile_visibility,public_slug";
const readableSlugs=cache(async()=>{
 const admin=createAdminClient();
 const result=await readAllRows(()=>admin.from("profiles").select("id,stage_name,nickname,public_slug").eq("profile_visibility","public").eq("account_status","active").order("id"));
 return creatorSlugs(result.data||[]);
});
const publicCreator=cache(async(handle:string)=>{
 const admin=createAdminClient();
 const lookup=(column:string,value:string)=>admin.from("profiles").select(fields).eq(column,value).eq("profile_visibility","public").eq("account_status","active").maybeSingle();
 let {data:profile}=await lookup("public_slug",handle);
 if(!profile&&/^[0-9a-f-]{36}$/i.test(handle))({data:profile}=await lookup("id",handle));
 if(!profile&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(handle)){
  const id=[...(await readableSlugs())].find(([,slug])=>slug===handle)?.[0];
  if(id)({data:profile}=await lookup("id",id));
 }
 if(!profile)return null;
 return {profile,slug:profile.public_slug||(await readableSlugs()).get(profile.id)||profile.id};
});
export async function generateMetadata({params}:{params:Promise<{userId:string}>}){
 const found=await publicCreator((await params).userId);
 if(!found)return {title:"Artist unavailable",robots:{index:false,follow:false}};
 const {profile,slug}=found;
 return creatorShareMetadata({name:creatorDisplayName(profile),slug,avatar:imageUrl(profile.avatar_url),hero:imageUrl(profile.hero_image_url),tagline:clean(profile.epk_tagline),bio:clean(profile.bio)});
}
export default async function PublicCreatorPage({params,searchParams}:{params:Promise<{userId:string}>;searchParams:Promise<{songsPage?:string|string[];tab?:string|string[]}>}) {
 const {userId:handle}=await params,admin=createAdminClient();
 const found=await publicCreator(handle);
 if(!found)notFound();
 const {profile,slug}=found;
 const query=await searchParams;
 if(handle!==slug){
  const next=new URLSearchParams();
  if(typeof query.tab==="string")next.set("tab",query.tab);
  if(typeof query.songsPage==="string")next.set("songsPage",query.songsPage);
  redirect("/creators/"+encodeURIComponent(slug)+(next.size?"?"+next.toString():""));
 }
 const [published,sessionUser]=await Promise.all([chart(),viewer()]);
 const name=creatorDisplayName(profile),verifiedReleases=published.filter(song=>releaseHasArtist(song,profile.id,name));
 const photos=[...new Set(strings(profile.photo_catalog).map(imageUrl).filter(Boolean))].slice(0,5);
 const interviewUrl=publicUrl(profile.interview_url),interview=interviewEmbed(interviewUrl);
 const isJoseph=profile.id==="27ccbdf0-6561-4c13-a846-3844c2deab40";
 const roles=strings(profile.creator_types),genres=strings(profile.skills_genres);
 const location=clean(profile.location),nickname=clean(profile.nickname),tagline=clean(profile.epk_tagline),bio=clean(profile.bio);
 const identity=[nickname!==name?nickname:"",isJoseph?"Hip-hop / Rap":genres.slice(0,2).join(" · ")||roles.slice(0,2).join(" · "),location].filter(Boolean).join(" · ");
 const picks=(Array.isArray(profile.top_songs)?profile.top_songs:[]).filter((song:any)=>clean(song?.title)).slice(0,5);
 const socialUrl=publicUrl(profile.social_links?.primary),streamingUrl=publicUrl(profile.streaming_links?.primary);
 const hasPlayCount=(value:unknown):value is number=>typeof value==="number"&&Number.isFinite(value)&&value>=0;
 const formatPlayCount=(value:number)=>new Intl.NumberFormat("en-KE").format(value);
 const cataloguePlays=verifiedReleases.length&&verifiedReleases.every(song=>hasPlayCount(song.plays))?verifiedReleases.reduce((sum,song)=>sum+(song.plays??0),0):null;
 const songsPageSize=5;
 const totalSongsPages=Math.max(1,Math.ceil(verifiedReleases.length/songsPageSize));
 const tabs=[{key:"music",label:"Music"},{key:"about",label:"About"},...(photos.length?[{key:"photos",label:"Photos"}]:[]),...(interviewUrl?[{key:"interview",label:"Interview"}]:[])];
 const activeTab=typeof query.tab==="string"&&(query.tab==="support"||tabs.some(tab=>tab.key===query.tab))?query.tab:"music";
 const requestedPage=typeof query.songsPage==="string"?Number(query.songsPage):1;
 const songsPage=Number.isSafeInteger(requestedPage)?Math.min(totalSongsPages,Math.max(1,requestedPage)):1;
 const songsOffset=(songsPage-1)*songsPageSize;
 const pageHref=(page:number)=>`?tab=music&songsPage=${page}#artist-music`;
 const tabHref=(tab:string)=>`?tab=${tab}${songsPage>1?`&songsPage=${songsPage}`:""}`;
 // The artist's chosen profile photo takes precedence; never pick a gallery image.
 const portrait=imageUrl(profile.avatar_url)||imageUrl(profile.hero_image_url);
 const profilePath='/creators/'+encodeURIComponent(slug);
 const [{data:follow},followerCount]=await Promise.all([
  sessionUser?admin.from('fan_music_library').select('item_id').eq('user_id',sessionUser.id).eq('kind','following').eq('item_id',profile.id).maybeSingle():Promise.resolve({data:null}),
  publicFollowerCount(admin,profile.id)
 ]);
 const artistQueue=verifiedReleases.map(({id,title,artist_name,has_cover})=>({id,title,artist_name,has_cover}));
 const renderRelease=(song:(typeof verifiedReleases)[number])=><article key={song.id}>
   <Link className="fm-creator-release-art" href={releasePath(song)} aria-label={"View "+song.title}>{song.has_cover?<img src={"/api/releases/"+song.id+"/media?kind=cover"} alt=""/>:<span>♫</span>}</Link>
   <div className="epk-track-info"><Link className="epk-track-title" href={releasePath(song)}>{song.title}</Link>{hasPlayCount(song.plays)&&<small className="epk-track-plays">{formatPlayCount(song.plays)} {song.plays===1?"play":"plays"}</small>}</div>
   <ReleaseAudienceActions releaseId={song.id} catalogue={artistQueue} queueSource={name} artistId={profile.id} userId={sessionUser?.id} listenOnly variant="artistTrack" releaseTitle={song.title}/>
 </article>;
 const content=<main className="public-creator-shell fm-mixtape-profile artist-epk"><style>{ARTIST_EPK_CSS+ARTIST_BACKGROUND_CSS}</style>{portrait&&<div className="epk-page-background" aria-hidden="true"><div><img src={portrait} alt="" loading="eager"/></div></div>}<div className="content creator-profile-page public-creator-page">
  <div className="fm-mixtape-profile-toolbar"><Link href="/creators">← Meet more artists</Link></div>
  <section className="epk-fan-hero" aria-label={name+" public profile"}>
    <div className="epk-fan-identity">
      <h1>{name}</h1>
      {identity&&<p className="epk-sound-meta">{identity}</p>}
      <ReleaseAudienceActions key={profile.id} variant="artistHero" artistId={profile.id} artistName={name} profilePath={profilePath} supportHref={tabHref("support")+"#artist-support"} releaseId={verifiedReleases[0]?.id} catalogue={artistQueue} queueSource={name} userId={sessionUser?.id} following={Boolean(follow)} followerCount={followerCount} cataloguePlays={cataloguePlays}/>
    </div>
  </section>
  <nav className="fm-mixtape-profile-nav epk-section-tabs" aria-label="Artist profile sections">{tabs.map(tab=><Link key={tab.key} href={tabHref(tab.key)} scroll={false} prefetch={false} aria-current={activeTab===tab.key?"page":undefined}>{tab.label}</Link>)}</nav>
  {activeTab==="support"&&<div id="artist-support" style={{order:3}}><FanPaymentPoint artistName={name} targetId={profile.id}/></div>}
  {activeTab==="music"&&<section id="artist-music" className="fm-creator-published panel" aria-label="Official FACKTS releases"><div className="creator-section-heading"><h2>Tracks</h2><span className="epk-track-count">{verifiedReleases.length} {verifiedReleases.length===1?"track":"tracks"}</span></div>
    {verifiedReleases.length?<div className="fm-creator-published-list">{verifiedReleases.slice(songsOffset,songsOffset+songsPageSize).map(renderRelease)}</div>:<p className="fm-creator-empty-releases">No published tracks yet.</p>}
    {totalSongsPages>1&&<nav className="epk-pagination" aria-label="Music catalogue pagination"><span aria-live="polite">Songs {songsOffset+1}–{Math.min(songsOffset+songsPageSize,verifiedReleases.length)} of {verifiedReleases.length}</span><div>{songsPage>1?<Link href={pageHref(songsPage-1)} aria-label="Previous songs page">← Previous</Link>:<span aria-disabled="true">← Previous</span>}<span className="epk-page-count">Page {songsPage} of {totalSongsPages}</span>{songsPage<totalSongsPages?<Link href={pageHref(songsPage+1)} aria-label="Next songs page">Next →</Link>:<span aria-disabled="true">Next →</span>}</div></nav>}
  </section>}
  {activeTab==="about"&&<section id="artist-story" className="creator-profile-grid compact"><article className="panel"><h2>{isJoseph?"About Joseph":`About ${name}`}</h2>
    {tagline&&<p className="epk-tagline">{tagline}</p>}
    {isJoseph&&<p>Joseph Millighan (Joe Millz) is a Nairobi-based hip-hop artist whose sound moves between hard-edged rap and deeply reflective storytelling. His sharp wordplay and freestyle energy carry stories of ambition, faith, pressure and self-belief, shifting from the intensity of drill to more intimate, personal verses. Beyond the mic, he builds creative opportunities through Piecebypeace Records and FACKTS Africa Group.</p>}
    {bio&&bio!==tagline?<p className={isJoseph?"epk-story-quote":undefined}>{bio}</p>:!tagline&&!isJoseph&&<p>Bio coming soon.</p>}
    {(location||genres.length>0||roles.length>0)&&<dl>{location&&<div><dt>Location</dt><dd>{location}</dd></div>}{genres.length>0&&<div><dt>Sound</dt><dd>{genres.join(" · ")}</dd></div>}{roles.length>0&&<div><dt>Creator</dt><dd>{roles.join(" · ")}</dd></div>}</dl>}
    {(socialUrl||streamingUrl)&&<div className="public-profile-links">{socialUrl&&<a href={socialUrl} target="_blank" rel="noreferrer">Social ↗</a>}{streamingUrl&&<a href={streamingUrl} target="_blank" rel="noreferrer">Streaming ↗</a>}</div>}
  </article>{picks.length>0&&<article className="panel epk-artist-picks"><h2>Artist picks</h2><div className="epk-pick-list">{picks.map((song:any,index:number)=>{const url=publicUrl(song.url);return url?<a href={url} key={index} target="_blank" rel="noreferrer"><span>{clean(song.title)}</span><span aria-hidden="true">↗</span></a>:<span key={index}>{clean(song.title)}</span>})}</div></article>}</section>}
  {activeTab==="photos"&&<section className="creator-photo-catalog" id="artist-media"><div className="creator-section-heading"><h2>Photos</h2></div><div>{photos.map((photo,index)=><img src={photo} alt={`${name} ${index+1}`} key={photo} loading="lazy"/>)}</div></section>}
  {activeTab==="interview"&&<section className="panel creator-interview compact" id="artist-interview"><div><h2>{clean(profile.interview_title)||`Meet ${name}`}</h2></div>{interview?<iframe src={interview} title={clean(profile.interview_title)||`${name} interview`} allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowFullScreen loading="lazy"/>:<a className="secondary-button-inline" href={interviewUrl} target="_blank" rel="noreferrer">Watch interview ↗</a>}</section>}
 </div></main>;
 return sessionUser?<AppShell>{content}</AppShell>:<><PublicNavigation/>{content}<PublicFooter/></>;
}

const ARTIST_EPK_CSS = " .artist-epk .epk-hero-actions .epk-support-action{border:1px solid #ff6a00!important;color:#ff9a4d!important;background:transparent!important;min-height:44px;font-weight:750;padding:0 18px}.artist-epk .epk-hero-actions .epk-support-action:hover{background:#ff6a001a!important}.artist-epk #artist-support{width:100%;max-width:480px;margin-inline:auto}.artist-epk .epk-hero-actions:has(.epk-support-action) .epk-share-action{margin-left:0!important} \n.artist-epk .public-creator-page{display:flex;flex-direction:column;gap:0;width:100%;max-width:1100px;margin:auto;padding:18px clamp(20px,4vw,44px) 115px}\n.artist-epk .fm-mixtape-profile-toolbar{order:0;margin:0 0 14px!important}\n.artist-epk .fm-mixtape-profile-toolbar a{color:#b8b8b8!important}\n.artist-epk .epk-fan-hero{order:1;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:34px;align-items:center;padding:0 0 26px;margin:0;background:#0b0b0b}\n.artist-epk .epk-fan-portrait{width:100%;aspect-ratio:1.3;overflow:hidden;background:#1b1b1b;border-radius:16px}\n.artist-epk .epk-fan-portrait img{width:100%;height:100%;display:block;object-fit:cover;object-position:center 10%}\n.artist-epk .epk-portrait-fallback{width:100%;height:100%;display:grid;place-items:center;font-size:50px;color:#777}\n.artist-epk .epk-fan-identity{min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:8px}\n.artist-epk .epk-fan-identity h1{font-size:clamp(34px,4.7vw,64px)!important;line-height:1.05!important;letter-spacing:-.057em!important;font-weight:900!important;margin:2px 0!important;overflow-wrap:break-word}\n.artist-epk .epk-fan-identity p{margin:0!important;line-height:1.45}\n.artist-epk .epk-fan-identity .epk-identity-meta{font-size:12px;text-transform:uppercase;letter-spacing:.045em;color:#a5a5a5!important}\n.artist-epk .epk-fan-identity .epk-sound-meta{font-size:14px;color:#aaa!important}\n.artist-epk .epk-fan-identity .epk-tagline{font-size:17px;color:#f3f3f3!important;margin-top:3px!important}\n.artist-epk .epk-hero-actions{display:flex;align-items:center;gap:9px;flex-wrap:wrap;width:100%;margin-top:14px}\n.artist-epk .epk-hero-actions :is(button,a){display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:0 17px;border-radius:999px!important;font:700 14px \"DM Sans\",sans-serif;text-decoration:none!important;white-space:nowrap;cursor:pointer;box-shadow:none}\n.artist-epk .epk-hero-actions .epk-primary-action{background:#ff6a00!important;border:1px solid #ff6a00!important;color:#0b0b0b!important;flex:1 1 auto}\n.artist-epk .epk-hero-actions .epk-follow-action{background:#151515!important;border:1px solid #555!important;color:#f4f4f4!important;flex:0 1 auto}\n.artist-epk .epk-hero-actions .epk-follow-action span{font-size:20px;font-weight:500;line-height:1}\n.artist-epk .epk-hero-actions .epk-share-action{background:#151515!important;border:1px solid #555!important;color:#f4f4f4!important;width:46px;min-width:46px;padding:0;flex:0 0 46px}\n.artist-epk .epk-hero-actions button:not(:disabled):hover,.artist-epk .epk-hero-actions a:hover{filter:brightness(1.14)}\n.artist-epk .epk-hero-actions .epk-action-notice{flex-basis:100%;overflow-wrap:anywhere}\n.artist-epk .epk-play-icon{display:inline-block;width:0;height:0;border-top:7px solid transparent;border-bottom:7px solid transparent;border-left:11px solid currentColor;flex:none;margin-left:2px}\n.artist-epk .fm-mixtape-profile-nav{order:2;display:flex;justify-content:space-between;gap:18px;border-top:1px solid #282828;border-bottom:1px solid #282828;padding:0;margin:0!important;overflow:auto}\n.artist-epk .fm-mixtape-profile-nav a{font-size:14px;font-weight:650;color:#aaa!important;padding:16px 0;white-space:nowrap;border-bottom:2px solid transparent}\n.artist-epk .fm-mixtape-profile-nav a:hover,.artist-epk .fm-mixtape-profile-nav a:focus-visible{color:#ff6a00!important}\n.artist-epk #artist-music{order:3;scroll-margin-top:85px}\n.artist-epk #artist-story{order:4}\n.artist-epk .creator-photo-catalog{order:5}\n.artist-epk .creator-interview{order:6}\n.artist-epk .creator-achievements{order:7}\n.artist-epk .compact-public-credits{order:8}\n.artist-epk .public-creator-page>div:not(.fm-mixtape-profile-toolbar){order:9}\n.artist-epk :is(#artist-story,#artist-media,#artist-press){scroll-margin-top:85px}\n.artist-epk .public-creator-page>section:not(.epk-fan-hero){border:0!important;border-bottom:1px solid #282828!important;border-radius:0!important;background:transparent!important;padding:28px 0!important;margin:0!important}\n.artist-epk .creator-section-heading{display:flex!important;align-items:baseline;justify-content:space-between;gap:10px;margin:0 0 14px!important}\n.artist-epk .creator-section-heading h2,.artist-epk .creator-profile-grid h2,.artist-epk .creator-achievements h2,.artist-epk .creator-interview h2{font-size:clamp(24px,3.4vw,40px)!important;letter-spacing:-.045em!important;line-height:1.12!important;margin:0!important}\n.artist-epk .epk-track-count{color:#a5a5a5;font-size:13px;white-space:nowrap}\n.artist-epk .fm-creator-published-list{display:block!important;padding:0!important;margin:0!important}\n.artist-epk .fm-creator-published-list article{display:grid!important;grid-template-columns:48px minmax(0,1fr) 42px!important;gap:13px!important;align-items:center!important;min-height:62px!important;padding:8px 0!important;margin:0!important;background:transparent!important;border-radius:0!important;border:0!important;border-bottom:1px solid #282828!important}\n.artist-epk .fm-creator-release-art{display:grid!important;place-items:center;width:48px!important;height:48px!important;min-width:48px!important;border-radius:7px!important;overflow:hidden;background:#222!important}\n.artist-epk .fm-creator-release-art img{width:100%;height:100%;display:block;object-fit:cover}\n.artist-epk .epk-track-title{min-width:0;font-size:14px;line-height:1.3;font-weight:700;text-decoration:none!important;color:#f7f7f7!important;overflow-wrap:anywhere}\n.artist-epk .epk-track-action{display:flex;justify-content:end;align-items:center}\n.artist-epk .epk-track-play{width:40px;height:40px;padding:0!important;display:grid;place-items:center;background:#1b1b1b!important;color:#f4f4f4!important;border:1px solid #484848!important;border-radius:999px!important;cursor:pointer}\n.artist-epk .epk-track-play:hover{background:#ff6a00!important;color:#0b0b0b!important;border-color:#ff6a00!important}\n.artist-epk .epk-pagination{display:flex;flex-direction:column;gap:12px;align-items:flex-start;border:0!important;margin:18px 0 0;padding:0;color:#a1a1aa;font-size:13px}\n.artist-epk .epk-pagination>div{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%}\n.artist-epk .epk-pagination :is(a,span[aria-disabled]){display:inline-flex;align-items:center;justify-content:center;min-height:40px;min-width:90px;padding:0 13px;border:1px solid #505050;border-radius:999px;background:#151515;color:#ff6a00!important;text-decoration:none;font-weight:700}\n.artist-epk .epk-pagination span[aria-disabled]{opacity:.4;color:#aaa!important}\n.artist-epk .epk-pagination .epk-page-count{font-size:12px;color:#ddd;white-space:nowrap}\n.artist-epk .creator-profile-grid .panel{border:0!important;background:transparent!important;border-radius:0!important;padding:0!important}\n.artist-epk .creator-profile-grid p{font-size:16px;line-height:1.65}\n.artist-epk .epk-story-quote{font-size:19px!important;color:#fff!important;font-weight:700;border-left:3px solid #ff6a00;padding-left:14px}\n.artist-epk .creator-photo-catalog img{object-fit:contain!important;background:#171717;border-radius:9px}\n.artist-epk .creator-interview iframe{aspect-ratio:16/9;max-width:100%}\n.artist-epk .creator-achievements h3{font-size:16px;margin:16px 0}\n@media(max-width:720px){\n.artist-epk .public-creator-page{padding:12px 20px 110px}\n.artist-epk .epk-fan-hero{grid-template-columns:minmax(0,1fr);gap:17px;padding:0 0 24px}\n.artist-epk .epk-fan-portrait{aspect-ratio:1.51;border-radius:16px}\n.artist-epk .epk-fan-portrait img{object-position:center top}\n.artist-epk .epk-fan-identity{gap:6px}\n.artist-epk .epk-fan-identity h1{font-size:clamp(27px,7.6vw,41px)!important;letter-spacing:-.045em!important}\n.artist-epk .epk-fan-identity .epk-tagline{font-size:15px}\n.artist-epk .epk-hero-actions{margin-top:10px}\n.artist-epk .epk-hero-actions :is(button,a){font-size:13px;padding:0 12px}\n.artist-epk .epk-hero-actions .epk-share-action{padding:0}\n.artist-epk .public-creator-page>section:not(.epk-fan-hero){padding:22px 0!important}\n.artist-epk .creator-profile-grid{display:grid!important;grid-template-columns:1fr!important;gap:24px!important}\n}\n@media(max-width:360px){.artist-epk .public-creator-page{padding-left:15px;padding-right:15px}.artist-epk .epk-hero-actions{gap:6px}.artist-epk .epk-hero-actions :is(button,a){padding:0 9px}.artist-epk .epk-hero-actions .epk-share-action{padding:0}.artist-epk .epk-pagination :is(a,span[aria-disabled]){min-width:76px;padding:0 8px;font-size:12px}}\n\n/* Streaming-first Joseph pilot: keep the artist name outside the photograph. */\n.artist-epk .epk-fan-portrait{position:relative;isolation:isolate;border-radius:8px;background:#0b0b0b}\n.artist-epk .epk-fan-portrait:after{content:\"\";position:absolute;inset:auto 0 0;height:25%;background:linear-gradient(180deg,transparent,#0b0b0b);pointer-events:none}\n.artist-epk .epk-fan-identity{gap:6px}\n.artist-epk .epk-fan-identity h1{color:#fff!important}\n.artist-epk .epk-fan-identity .epk-listening-stats{font-size:13px;color:#b6b6b6!important;margin-top:3px!important}\n.artist-epk .epk-listening-stats strong{font-weight:800;color:#fff!important;font-variant-numeric:tabular-nums}\n.artist-epk .epk-hero-actions{gap:12px;margin-top:10px}\n.artist-epk .epk-hero-actions .epk-primary-action{width:56px;min-width:56px;height:56px;min-height:56px;flex:0 0 56px;padding:0;box-shadow:0 5px 24px #ff6a0030}\n.artist-epk .epk-primary-action .epk-play-icon{border-top-width:10px;border-bottom-width:10px;border-left-width:16px;margin-left:4px;color:#0b0b0b!important}\n.artist-epk .epk-hero-actions .epk-follow-action{padding:0 22px;min-height:44px;background:transparent!important;border-color:#6a6a6a!important}\n.artist-epk .epk-hero-actions .epk-share-action{background:transparent!important;border-color:#393939!important;margin-left:auto}\n.artist-epk .fm-mixtape-profile-nav a{padding:12px 0}\n.artist-epk #artist-music{padding-top:19px!important}\n.artist-epk .fm-creator-published-list article{grid-template-columns:46px minmax(0,1fr) 44px!important;min-height:62px!important;gap:12px!important;border-bottom:1px solid #1d1d1d!important}\n.artist-epk .fm-creator-release-art{width:46px!important;height:46px!important;min-width:46px!important;border-radius:4px!important}\n.artist-epk .epk-track-info{display:flex!important;flex-direction:column;gap:3px!important;min-width:0}\n.artist-epk .epk-track-title{font-size:15px;font-weight:700}\n.artist-epk .epk-track-info .epk-track-plays{font-size:12px!important;line-height:1.2;color:#aaa!important;font-variant-numeric:tabular-nums}\n.artist-epk .epk-track-play{width:44px;height:44px;background:transparent!important;border-color:transparent!important}\n.artist-epk .epk-track-play:hover,.artist-epk .epk-track-play:focus-visible{background:#ff6a00!important;color:#0b0b0b!important}\n.artist-epk .epk-hero-actions :is(button,a):focus-visible,.artist-epk .epk-track-play:focus-visible{outline:2px solid #ff6a00;outline-offset:3px}\n@media(max-width:720px){\n.artist-epk .public-creator-page{--epk-edge:20px;padding-inline:var(--epk-edge)}\n.artist-epk .fm-mixtape-profile-toolbar{margin-bottom:8px!important}\n.artist-epk .epk-fan-hero{gap:4px;padding-bottom:16px}\n.artist-epk .epk-fan-portrait{width:calc(100% + 2 * var(--epk-edge));margin-inline:calc(-1 * var(--epk-edge));max-width:none;border-radius:0;aspect-ratio:1.48;max-height:300px}\n.artist-epk .epk-fan-portrait img{object-position:center 12%}\n.artist-epk .epk-fan-identity h1{font-size:clamp(29px,8.4vw,43px)!important}\n.artist-epk .epk-fan-identity .epk-sound-meta{font-size:12px}\n.artist-epk .epk-hero-actions{margin-top:8px}\n.artist-epk #artist-music{padding-top:18px!important}\n}\n@media(max-width:360px){.artist-epk .public-creator-page{--epk-edge:15px}}\n\n/* One section at a time; native links retain shareable sections and browser history. */\n.artist-epk .epk-section-tabs{justify-content:flex-start;gap:9px!important;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;border-top:1px solid #252525;border-bottom:1px solid #252525;padding:8px 0!important}\n.artist-epk .epk-section-tabs::-webkit-scrollbar{display:none}\n.artist-epk .epk-section-tabs a{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 22px!important;border:1px solid transparent!important;border-radius:24px;color:#c4c4c4!important;font-size:14px;text-decoration:none!important}\n.artist-epk .epk-section-tabs a[aria-current=\"page\"]{background:#ff6a00!important;color:#0b0b0b!important;font-weight:800}\n.artist-epk .epk-section-tabs a:not([aria-current=\"page\"]):hover{background:#1e1e1e}\n.artist-epk #artist-story{margin-top:0!important}\n.artist-epk .epk-artist-picks{min-width:0}\n.artist-epk .epk-pick-list{margin-top:12px;display:grid;gap:0}\n.artist-epk .epk-pick-list>a,.artist-epk .epk-pick-list>span{display:flex;justify-content:space-between;align-items:center;min-height:44px;padding:9px 0;border-bottom:1px solid #282828;color:#eee!important;text-decoration:none}\n.artist-epk .epk-pick-list>a:hover{color:#ff6a00!important}\n.artist-epk .creator-photo-catalog>div:not(.creator-section-heading){display:flex!important;gap:12px!important;overflow-x:auto;scroll-snap-type:x mandatory;overscroll-behavior-x:contain;padding:0 0 12px!important}\n.artist-epk .creator-photo-catalog>div:not(.creator-section-heading)>img{flex:0 0 min(70%,340px);width:min(70%,340px)!important;aspect-ratio:3/4;height:auto!important;max-height:460px;scroll-snap-align:start;object-fit:contain!important}\n@media(max-width:720px){.artist-epk .epk-section-tabs{gap:4px!important}.artist-epk .epk-section-tabs a{padding:0 16px!important;font-size:13px}.artist-epk .creator-photo-catalog>div:not(.creator-section-heading)>img{flex-basis:82%;width:82%!important}}\n\n.artist-epk .epk-fan-identity .epk-sound-meta{overflow-wrap:anywhere}\n.artist-epk .epk-fan-portrait:has(.epk-portrait-fallback){background:radial-gradient(ellipse at 50% 20%,#252525,#0b0b0b 78%)}\n.artist-epk #artist-story:has(>article:only-child){grid-template-columns:minmax(0,1fr)!important}\n.artist-epk #artist-story .epk-tagline{font-size:17px;color:#eee!important}\n.artist-epk .epk-hero-actions:not(:has(.epk-primary-action)) .epk-share-action{margin-left:0}\n.artist-epk .epk-fan-identity h1{overflow-wrap:anywhere}\n.artist-epk .creator-profile-grid .panel{min-width:0}\n";

const ARTIST_BACKGROUND_CSS=`
.artist-epk.public-creator-shell{position:relative;isolation:isolate;overflow:clip;background:#0b0b0b!important;min-height:100dvh}
.artist-epk .epk-page-background{position:absolute;inset:0;z-index:-1;pointer-events:none;overflow:clip}
.artist-epk .epk-page-background>div{position:sticky;top:0;height:100dvh;width:100%;overflow:hidden}
.artist-epk .epk-page-background img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 32%;display:block}
.artist-epk .epk-page-background>div::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,6,6,.18) 0%,rgba(6,6,6,.32) 28%,rgba(6,6,6,.82) 61%,rgba(11,11,11,.96) 100%),linear-gradient(90deg,rgba(7,7,7,.60),rgba(7,7,7,.04) 70%)}
.artist-epk .public-creator-page{position:relative;z-index:1;background:transparent!important}
.artist-epk .epk-fan-hero{display:flex!important;align-items:flex-end!important;justify-content:flex-start!important;min-height:clamp(310px,49vh,490px);padding:32px 0!important;background:transparent!important;margin:0!important}
.artist-epk .epk-fan-identity{width:min(720px,100%);text-shadow:0 2px 15px #000}
.artist-epk .epk-fan-identity h1{font-size:clamp(40px,6.5vw,90px)!important;color:#fff!important;text-shadow:0 3px 22px #000a}
.artist-epk .epk-fan-identity .epk-sound-meta,.artist-epk .epk-listening-stats{color:#eee!important}
.artist-epk .epk-hero-actions{width:auto!important}
.artist-epk .epk-hero-actions .epk-primary-action{flex:0 0 auto!important;min-width:62px}
.artist-epk .fm-mixtape-profile-nav{background:#1010106b}
.artist-epk #artist-support{scroll-margin-top:90px}
/* About and Artist Picks share the backdrop, not adjoining glass cards. */
.artist-epk #artist-story{display:grid!important;grid-template-columns:minmax(0,1.12fr) minmax(0,.88fr)!important;gap:clamp(36px,5vw,76px)!important;align-items:start}
.artist-epk #artist-story>article{min-width:0;max-width:100%;padding:0!important;margin:0!important;background:transparent!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
.artist-epk #artist-story>article p{overflow-wrap:anywhere}
.artist-epk #artist-story .epk-pick-list>a>span:first-child{min-width:0;overflow-wrap:anywhere}
.artist-epk #artist-story .epk-pick-list>a{gap:16px}
.artist-epk #artist-story:has(>article:only-child){grid-template-columns:minmax(0,1fr)!important}
@media(max-width:820px){
 .artist-epk #artist-story{grid-template-columns:minmax(0,1fr)!important;gap:30px!important}
 .artist-epk #artist-story .epk-artist-picks{padding-top:24px!important;border-top:1px solid #ffffff26!important}
}
@media(max-width:720px){
 .artist-epk .epk-fan-hero{min-height:clamp(300px,46vh,430px);padding:20px 0 22px!important}
 .artist-epk .epk-page-background img{object-position:center 18%}
 .artist-epk .epk-page-background>div::after{background:linear-gradient(180deg,#0002 0%,#0004 24%,#080808ce 57%,#0b0b0bf5 100%)}
 .artist-epk .epk-hero-actions{width:100%!important}
}
`;
