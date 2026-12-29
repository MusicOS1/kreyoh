import Link from "next/link";
import {Suspense} from "react";
import {chartPage,chartPageHref} from "../../lib/chartPagination";
import {fanHeroSettings} from "../../lib/fanHero";
import ConfiguredFanHero from "../../components/ConfiguredFanHero";
import PublicNavigation from "../../components/PublicNavigation";
import PublicFooter from "../../components/PublicFooter";
import BillboardChart,{type ChartEntry} from "../../components/BillboardChart";
import {billboardSelections} from "../../lib/billboardGuest";
import {chart,viewer,currentChartWeek} from "../../lib/community";
import {publicReleaseProfiles} from "../../lib/publicReleaseProfiles";
import {createAdminClient} from "../../lib/supabase/admin";
import ArtistBillboard,{BillboardRecords} from "../../components/ArtistBillboard";
import {loadBillboardArtists} from "../../lib/billboardArtistData";
import "./billboard.css";

export const dynamic="force-dynamic";
export const metadata={title:"FACKTS Billboard | Weekly Music Chart",description:"The ranked music chart for independent FACKTS artists. Discover, play and support real releases."};
type ChartParams={collection?:string;artist?:string;q?:string;page?:string;tab?:string};
export default function Billboard({searchParams}:{searchParams:Promise<ChartParams>}){
 return <><Suspense fallback={<div style={{minHeight:64}} aria-hidden="true"/>}><PublicNavigation/></Suspense><main className="fm-chart-page"><Suspense fallback={<ChartLoading/>}><BillboardContent searchParams={searchParams}/></Suspense></main><PublicFooter/></>;
}
function ChartLoading(){return <header className="fc-chart-header" role="status"><div className="fc-brand-kicker">FACKTS MUSIC CHARTS</div><h1>FACKTS <span>BILLBOARD.</span></h1><p>Loading current rankings…</p><div className="fc-chart-loading" aria-hidden="true"><span/><span/><span/></div></header>;}
async function chartAccount(){const user=await viewer();if(!user)return {user:null,savedIds:[] as string[]};const admin=createAdminClient();const {data:saved}=await admin.from("fan_music_library").select("item_id").eq("user_id",user.id).eq("kind","saved").limit(1000);return {user,savedIds:(saved||[]).map(row=>row.item_id)};}
async function BillboardContent({searchParams}:{searchParams:Promise<ChartParams>}){
 const [params,releases,account,heroSettings]=await Promise.all([searchParams,chart({summary:true}),chartAccount(),fanHeroSettings().catch(()=>null)]);
 const {user,savedIds}=account;
 const customHero=heroSettings?.billboard.enabled?heroSettings.billboard:undefined;
 const query=(typeof params.q==="string"?params.q:"").trim().slice(0,120).toLowerCase();
 const isFiltered=Boolean(params.collection||params.artist||query);
 const tab=params.tab==="artists"||params.tab==="records"||params.tab==="tracks"?params.tab:isFiltered||params.page?"tracks":"overview";
 const showTracks=tab==="tracks"||tab==="overview";
 const showArtists=tab==="artists"||tab==="overview";
 const artistsPromise=tab==="tracks"?Promise.resolve([]):loadBillboardArtists(releases);
 const filtered=releases.filter(r=>
  (!params.collection||r.collection===params.collection)&&(!params.artist||r.artist_id===params.artist)&&
  (!query||[r.title,r.artist_name,r.collection||""].join(" ").toLowerCase().includes(query)));
 const ranks=new Map(releases.map((r,index)=>[r.id,index+1]));
 const page=chartPage(filtered.length,params.page);
 const visible=filtered.slice(page.offset,page.offset+page.size);
 const [selections,profileLinks,artists]=await Promise.all([
  showTracks&&visible.length?billboardSelections(user?.id,visible.map(r=>r.id)):Promise.resolve({votedIds:[],likedIds:[]}),
  (async()=>{
   if(!showTracks||!visible.length)return new Map();
   // Only hydrate performer links for the currently visible page, preserving the summary chart path.
   const {data}=await createAdminClient().from("music_weekly_chart").select("*").in("id",visible.map(r=>r.id));
   return publicReleaseProfiles(data||visible);
  })(),artistsPromise
 ]);
 const {votedIds,likedIds}=selections;
 const entries:ChartEntry[]=visible.map(r=>({
  id:r.id,public_slug:r.public_slug,artist_id:r.artist_id,title:r.title,artist_name:r.artist_name,artistProfileHref:profileLinks.get(r.id)?.primary?.href,
  collection:r.collection,has_cover:r.has_cover,votes:r.votes,likes:r.likes,plays:r.plays,explicit:r.explicit,debut:r.debut,
  release_at:r.release_at,position:ranks.get(r.id)!
 }));
 const week=new Date(currentChartWeek()+"T12:00:00+03:00");
 const dateLabel=new Intl.DateTimeFormat("en-KE",{day:"numeric",month:"long",year:"numeric",timeZone:"Africa/Nairobi"}).format(week);
 const catalogue=filtered.map(r=>({id:r.id,title:r.title,artist_name:r.artist_name,has_cover:r.has_cover,artistProfileHref:profileLinks.get(r.id)?.primary?.href}));
 return <>
  {customHero?<div className="fm-billboard-custom">
   <ConfiguredFanHero hero={customHero}/>
   <div className="fc-chart-meta"><span>WEEK OF {dateLabel.toUpperCase()}</span><span>{releases.length} LIVE SONGS</span><span>LIVE RANKINGS</span></div>
  </div>:<header className="fc-chart-header">
   <div className="fc-brand-kicker"><span className="fc-orange-bar"/> FACKTS MUSIC CHARTS</div>
   <div className="fc-header-grid">
    <div><h1>FACKTS <span>BILLBOARD.</span></h1>
     <p>The artists and tracks moving the FACKTS community.</p>
     <div className="fc-chart-meta"><span>WEEK OF {dateLabel.toUpperCase()}</span><span>{releases.length} LIVE SONGS</span><span>LIVE RANKINGS</span></div></div>

   </div>
  </header>}
  <nav className="fc-chart-tabs" aria-label="Billboard charts">
   {([{id:"overview",name:"Overview"},{id:"artists",name:"Artists"},{id:"tracks",name:"Tracks"},{id:"records",name:"Records"}] as const).map(item=><Link key={item.id} prefetch={false} href={item.id==="overview"?"/billboard":"/billboard?tab="+item.id} aria-current={tab===item.id?"page":undefined}>{item.name}</Link>)}
  </nav>
  {showTracks&&<div className="fc-chart-toolbar">
   <div className="fc-chart-toolbar-copy"><strong>{isFiltered?"Filtered chart":"Current rankings"}</strong><span>Listen, vote, like and comment — no account needed.</span></div>
   <form className="fc-chart-search" method="get" action="/billboard">
    <input type="hidden" name="tab" value="tracks"/>
    <label className="fc-sr-only" htmlFor="fc-chart-q">Search songs or artists</label>
    {params.collection&&<input type="hidden" name="collection" value={params.collection}/>} {params.artist&&<input type="hidden" name="artist" value={params.artist}/>}
    <input id="fc-chart-q" name="q" defaultValue={params.q||""} maxLength={120} placeholder="Search songs or artists"/>
    <button type="submit">Search</button>
   </form>
  </div>}
  {showTracks&&isFiltered&&<div className="fc-back-chart"><Link href="/billboard">← Full Billboard</Link></div>}
  <div className={"fc-dual-layout"+(tab==="overview"?" fc-two-charts":"")}>
  {showArtists&&<ArtistBillboard artists={artists}/>}
  {showTracks&&<div className="fc-dual-panel fc-tracks-panel"><BillboardChart entries={entries} catalogue={catalogue} savedIds={savedIds} allCount={filtered.length} userId={user?.id} votedIds={votedIds} likedIds={likedIds} featured={!isFiltered&&page.number===1}/>
  {page.pages>1&&<nav className="fc-pagination" aria-label="Billboard pages">{page.number>1?<Link prefetch={false} href={chartPageHref({...params,tab:"tracks"},page.number-1)}>← Previous</Link>:<span/>}<span>Page {page.number} of {page.pages} · {page.offset+1}–{Math.min(page.offset+page.size,filtered.length)} of {filtered.length}</span>{page.number<page.pages?<Link prefetch={false} href={chartPageHref({...params,tab:"tracks"},page.number+1)}>Next →</Link>:<span/>}</nav>}
  </div>}
  </div>
  {(tab==="records"||tab==="overview")&&<BillboardRecords artists={artists} releases={releases}/>}
  <div className="fc-chart-outro"><div><span>YOUR NEXT FAVOURITE</span><h2>Starts with an artist.</h2></div><Link href="/creators">Discover FACKTS artists ↗</Link></div>
 </>;
}
