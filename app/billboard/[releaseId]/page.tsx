import Link from 'next/link';
import {cache,Suspense} from 'react';
import {notFound,permanentRedirect} from 'next/navigation';
import {releasePath,releaseSlugPattern,provisionalReleaseSlugs} from '../../../lib/releaseLinks';
import {readAllRows} from '../../../lib/recordReads';
import PublicNavigation from '../../../components/PublicNavigation';
import PublicFooter from '../../../components/PublicFooter';
import ReleaseAudienceActions from '../../../components/ReleaseAudienceActions';
import {VoteButton,ShareRelease,ReleaseVoteCount} from '../../../components/ReleaseControls';
import ReleaseComments from '../../../components/ReleaseComments';
import FanPaymentPoint from '../../../components/FanPaymentPoint';
import MusicPlayCount from '../../../components/MusicPlayCount';
import {readBulkProjectDescription} from '../../../lib/bulkReleaseProject';
import '../billboard.css';
import {viewer,currentChartWeek,uuidPattern} from '../../../lib/community';
import {createAdminClient} from '../../../lib/supabase/admin';
const provisionalIndex=cache(async()=>{const admin=createAdminClient();const {data,error}=await readAllRows(()=>admin.from('music_weekly_chart').select('id,title,artist_name,created_at').order('created_at').order('id'));if(error)throw Error('Release unavailable.');return provisionalReleaseSlugs(data||[]);});
const getRelease=cache(async(handle:string)=>{
 const legacy=uuidPattern.test(handle);if(!legacy&&(handle.length>160||!releaseSlugPattern.test(handle)))notFound();
 const admin=createAdminClient();
 let [release,count]=await Promise.all([admin.from('music_weekly_chart').select('*').eq(legacy?'id':'public_slug',handle).maybeSingle(),legacy?admin.rpc('public_release_play_counts',{p_release_ids:[handle]}):Promise.resolve(null)]);
 if(!legacy&&release.error?.code==='42703'){
  const slugs=await provisionalIndex();const id=[...slugs].find(([,slug])=>slug===handle)?.[0];if(!id)notFound();
  release=await admin.from('music_weekly_chart').select('*').eq('id',id).maybeSingle();
 }
 if(release.error)throw new Error('Release unavailable.');if(!release.data)notFound();
 const row=release.data;
 if(!count)count=await admin.rpc('public_release_play_counts',{p_release_ids:[row.id]});
 if(count.error)console.error('release-play-count-unavailable',count.error);
 return {...row,public_slug:row.public_slug||(await provisionalIndex()).get(row.id),plays:count.error?null:Number(count.data?.[0]?.plays||0)};
});
export async function generateMetadata({params}:{params:Promise<{releaseId:string}>}){const r=await getRelease((await params).releaseId);const projectInfo=readBulkProjectDescription(r.description);return{title:`${r.title} — ${r.artist_name}`,alternates:{canonical:"https://music.facktsafrica.co.ke"+releasePath(r)},description:`Listen to ${r.title} by ${r.artist_name} on FACKTS Music and vote this week.`,openGraph:{images:r.has_cover?[`/api/releases/${r.id}/media?kind=cover`]:[],title:`${r.title} — ${r.artist_name}`,description:(projectInfo?.about||r.description||'Listen and vote on FACKTS Music.').slice(0,160)}};}
export default async function Release({params}:{params:Promise<{releaseId:string}>}){
 const [r,user]=await Promise.all([params.then(p=>getRelease(p.releaseId)),viewer()]);const admin=createAdminClient();
 const requested=(await params).releaseId;const canonical=releasePath(r);
 if(r.public_slug&&requested!==r.public_slug)permanentRedirect(canonical);
 const projectInfo=readBulkProjectDescription(r.description);
 const [{data:vote},{data:featured=[]},{data:library=[]}]=await Promise.all([user?admin.from('music_votes').select('release_id').eq('release_id',r.id).eq('user_id',user.id).eq('week_start',currentChartWeek()).maybeSingle():{data:null},r.featured_artist_ids?.length?admin.from('profiles').select('id,stage_name,full_name').in('id',r.featured_artist_ids).eq('profile_visibility','public').eq('account_status','active'):{data:[]},user?admin.from('fan_music_library').select('kind,item_id,label,track_ids').eq('user_id',user.id):{data:[]}]);
 return <><Suspense fallback={<div style={{minHeight:64}} aria-hidden="true"/>}><PublicNavigation/></Suspense><main className="community-page fm-chart-detail-page"><Link href="/billboard">← FACKTS Billboard</Link><header className="billboard-hero fm-billboard-photo-hero"><img className="fm-billboard-hero-art" src={r.has_cover?`/api/releases/${r.id}/media?kind=cover`:"/branding/fackts-creator-sky.jpg"} alt=""/><span className="eyebrow">{r.debut?'FIRST RELEASE ON FACKTS':'FACKTS MUSIC RELEASE'}</span><h1>{r.title}</h1><p>{r.artist_name}{r.explicit?' · Explicit':''}</p>{r.collection&&<Link href={`/billboard?collection=${encodeURIComponent(r.collection)}&artist=${r.artist_id}`}>{projectInfo?"Project: ":""}{r.collection} · Track {r.track_number}</Link>}
 {projectInfo&&(projectInfo.releaseContext||projectInfo.recordingQuality)&&<div className="fm-project-disclosure" aria-label="Recording disclosure">
  {projectInfo.releaseContext&&<span>{projectInfo.releaseContext}</span>}
  {projectInfo.recordingQuality&&<span>{projectInfo.recordingQuality}</span>}
 </div>}</header>
 <ReleaseAudienceActions releaseId={r.id} artistId={r.artist_id} userId={user?.id} saved={Boolean(library?.some((x:any)=>x.kind==='saved'&&x.item_id===r.id))} following={Boolean(library?.some((x:any)=>x.kind==='following'&&x.item_id===r.artist_id))} playlists={(library||[]).filter((x:any)=>x.kind==='playlist')}/>
 <Link href={'/creators/'+r.artist_id}>Artist profile →</Link>{featured?.map((person:any)=><Link key={person.id} href={'/creators/'+person.id}>Featuring {person.stage_name||person.full_name}</Link>)}

 <section className="community-card"><h2><MusicPlayCount id={r.id} count={r.plays}/> · <ReleaseVoteCount id={r.id} count={r.votes}/> this week</h2><p className="fc-voting-note">Voting resets Mondays at 00:00 EAT.</p><div className="community-actions">{user?<VoteButton id={r.id} voted={Boolean(vote)} own={r.artist_id===user.id}/>:<Link href={"/login?next="+encodeURIComponent(canonical)}>Sign in to vote</Link>}<ShareRelease id={r.id} title={r.title} publicSlug={r.public_slug}/><Link href={`/messages/${r.artist_id}`}>Message the artist</Link></div></section>
 <FanPaymentPoint artistName={r.artist_name} kind="release"/>
 <section className="community-card"><ReleaseComments releaseId={r.id} viewerId={user?.id} initialOpen/></section>
 <section className="community-card"><h2>{projectInfo?"About the project":"About the release"}</h2>
 {projectInfo&&r.collection&&<h3>{r.collection}</h3>}
 <p className="preserve-lines">{projectInfo?(projectInfo.about||"Project background has not been added."):r.description||'The artist has not added a description yet.'}</p>
 {projectInfo&&(projectInfo.releaseContext||projectInfo.recordingQuality)&&<p className="fm-project-disclosure-note">Recording labels supplied by the uploader describe this version; they do not represent a FACKTS mastering or sound-quality certification.</p>}
 <p>{r.genre} · Released {new Date(r.release_at).toLocaleDateString('en-KE',{timeZone:'Africa/Nairobi'})}</p>
 <h3>Credits</h3><p className="preserve-lines">{r.credits||'Credits pending artist verification.'}</p></section>
 </main><PublicFooter/></>;
}
