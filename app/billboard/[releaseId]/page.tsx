import Link from 'next/link';
import {cache,Suspense} from 'react';
import {notFound,permanentRedirect} from 'next/navigation';
import {releasePath,releaseSlugPattern,provisionalReleaseSlugs} from '../../../lib/releaseLinks';
import {readAllRows} from '../../../lib/recordReads';
import PublicNavigation from '../../../components/PublicNavigation';
import PublicFooter from '../../../components/PublicFooter';
import ReleaseAudienceActions from '../../../components/ReleaseAudienceActions';
import {VoteButton,BillboardLike,ShareRelease,ReleaseVoteCount} from '../../../components/ReleaseControls';
import ReleaseComments from '../../../components/ReleaseComments';
import MusicPlayCount from '../../../components/MusicPlayCount';
import {readBulkProjectDescription} from '../../../lib/bulkReleaseProject';
import {songShareMetadata} from '../../../lib/songShareMetadata';
import '../billboard.css';
import {billboardSelections} from '../../../lib/billboardGuest';
import {viewer,uuidPattern} from '../../../lib/community';
import {publicReleaseProfiles} from '../../../lib/publicReleaseProfiles';
import {createAdminClient} from '../../../lib/supabase/admin';
const provisionalIndex=cache(async()=>{const admin=createAdminClient();const {data,error}=await readAllRows(()=>admin.from('music_weekly_chart').select('id,title,artist_name,created_at').order('created_at').order('id'));if(error)throw Error('Release unavailable.');return provisionalReleaseSlugs(data||[]);});
const getRelease=cache(async(handle:string)=>{
 const legacy=uuidPattern.test(handle);if(!legacy&&(handle.length>160||!releaseSlugPattern.test(handle)))notFound();
 const admin=createAdminClient();
 let release=await admin.from('music_weekly_chart').select('*').eq(legacy?'id':'public_slug',handle).maybeSingle();
 if(!legacy&&release.error?.code==='42703'){
  const slugs=await provisionalIndex();const id=[...slugs].find(([,slug])=>slug===handle)?.[0];if(!id)notFound();
  release=await admin.from('music_weekly_chart').select('*').eq('id',id).maybeSingle();
 }
 if(release.error)throw new Error('Release unavailable.');if(!release.data)notFound();
 const row=release.data;
 return {...row,public_slug:row.public_slug||(await provisionalIndex()).get(row.id)};
});
export async function generateMetadata({params}:{params:Promise<{releaseId:string}>}){
 const r=await getRelease((await params).releaseId);
 return songShareMetadata(r);
}
export default async function Release({params}:{params:Promise<{releaseId:string}>}){
 const [r,user]=await Promise.all([params.then(p=>getRelease(p.releaseId)),viewer()]);const admin=createAdminClient();
 const requested=(await params).releaseId;const canonical=releasePath(r);
 if(r.public_slug&&requested!==r.public_slug)permanentRedirect(canonical);
 const projectInfo=readBulkProjectDescription(r.description);
 const [selections,profiles,{data:library=[]},count]=await Promise.all([billboardSelections(user?.id,[r.id]),publicReleaseProfiles([r]),user?admin.from('fan_music_library').select('kind,item_id,label,track_ids').eq('user_id',user.id):{data:[]},admin.rpc('public_release_play_counts',{p_release_ids:[r.id]})]);
 const {primary,featured}=profiles.get(r.id)||{primary:null,featured:[]};
 if(count.error)console.error('release-play-count-unavailable',count.error);
 const plays=count.error?null:Number(count.data?.[0]?.plays||0);
 return <><Suspense fallback={<div style={{minHeight:64}} aria-hidden="true"/>}><PublicNavigation/></Suspense><div className="fm-song-page">{r.has_cover&&<div className="fm-song-page-background" aria-hidden="true"><img src={`/api/releases/${r.id}/media?kind=cover`} alt="" decoding="async" loading="eager"/></div>}<main className="community-page fm-chart-detail-page"><Link href="/billboard">← FACKTS Billboard</Link><header className="billboard-hero fm-song-hero"><span className="eyebrow">{r.debut?'FIRST RELEASE ON FACKTS':'FACKTS MUSIC RELEASE'}</span><h1>{r.title}</h1><p>{primary?<Link href={primary.href}>{r.artist_name}</Link>:r.artist_name}{r.explicit?' · Explicit':''}</p>{r.collection&&<Link href={`/billboard?collection=${encodeURIComponent(r.collection)}&artist=${r.artist_id}`}>{projectInfo?"Project: ":""}{r.collection} · Track {r.track_number}</Link>}
 {projectInfo&&(projectInfo.releaseContext||projectInfo.recordingQuality)&&<div className="fm-project-disclosure" aria-label="Recording disclosure">
  {projectInfo.releaseContext&&<span>{projectInfo.releaseContext}</span>}
  {projectInfo.recordingQuality&&<span>{projectInfo.recordingQuality}</span>}
 </div>}</header>
 <ReleaseAudienceActions releaseId={r.id} catalogue={[{id:r.id,title:r.title,artist_name:r.artist_name,has_cover:r.has_cover}]} queueSource={r.title} artistId={primary?.id||r.artist_id} allowFollow={Boolean(primary)} userId={user?.id} saved={Boolean(library?.some((x:any)=>x.kind==='saved'&&x.item_id===r.id))} following={Boolean(library?.some((x:any)=>x.kind==='following'&&x.item_id===primary?.id))} playlists={(library||[]).filter((x:any)=>x.kind==='playlist')}/>
 {primary&&<Link href={primary.href}>Artist profile →</Link>}{featured.map(person=><Link key={person.id} href={person.href}>Featuring {person.name}</Link>)}

 <section className="community-card"><h2><MusicPlayCount id={r.id} count={plays}/> · <ReleaseVoteCount id={r.id} count={r.votes}/> this week</h2><p className="fc-voting-note">Voting resets Mondays at 00:00 EAT.</p><div className="community-actions"><VoteButton id={r.id} voted={selections.votedIds.includes(r.id)} own={r.artist_id===user?.id} publicBillboard/><BillboardLike id={r.id} liked={selections.likedIds.includes(r.id)} count={Number(r.likes||0)}/><ShareRelease id={r.id} title={r.title} publicSlug={r.public_slug}/>{primary&&<Link href={`/messages/${primary.id}`}>Message the artist</Link>}</div></section>
 <div className="community-actions"><Link href={"/fan-support?release="+encodeURIComponent(r.id)} className="secondary-button-inline">Support this release</Link></div>
 <section id="song-comments" className="community-card"><ReleaseComments releaseId={r.id} viewerId={user?.id} initialOpen publicBillboard/></section>
 <section className="community-card"><h2>{projectInfo?"About the project":"About the release"}</h2>
 {projectInfo&&r.collection&&<h3>{r.collection}</h3>}
 <p className="preserve-lines">{projectInfo?(projectInfo.about||"Project background has not been added."):r.description||'The artist has not added a description yet.'}</p>
 {projectInfo&&(projectInfo.releaseContext||projectInfo.recordingQuality)&&<p className="fm-project-disclosure-note">Recording labels supplied by the uploader describe this version; they do not represent a FACKTS mastering or sound-quality certification.</p>}
 <p>{r.genre} · Released {new Date(r.release_at).toLocaleDateString('en-KE',{timeZone:'Africa/Nairobi'})}</p>
 <h3>Credits</h3><p className="preserve-lines">{r.credits||'Credits pending artist verification.'}</p></section>
 </main></div><PublicFooter/></>;
}
