import {requireControlRoomPermission} from '../../../../lib/controlRoom';
import {getAndroidRelease} from '../../../../lib/androidReleaseServer';
import {createAdminClient} from '../../../../lib/supabase/admin';
import UpdateForm from './UpdateForm';
export const dynamic='force-dynamic';
export default async function AppUpdates(){
 await requireControlRoomPermission('system');
 const release=await getAndroidRelease();
 const {data,error,count}=await createAdminClient().from('platform_events').select('user_id,metadata,created_at',{count:'exact'}).eq('event_name','android_version_seen').gte('created_at',new Date(Date.now()-7*86400000).toISOString()).order('created_at',{ascending:false}).limit(1000);
 const unique=new Map<string,{version:number;estimated:boolean}>();
 for(const row of data||[]){const v=row.metadata?.versionCode;if(row.user_id&&!unique.has(row.user_id)&&Number.isInteger(v))unique.set(row.user_id,{version:v,estimated:Boolean(row.metadata?.estimated)});}
 const versions=new Map<number,{users:number;estimated:number}>();
 for(const value of unique.values()){const row=versions.get(value.version)||{users:0,estimated:0};row.users++;if(value.estimated)row.estimated++;versions.set(value.version,row);}
 const updated=[...unique.values()].filter(v=>v.version>=release.versionCode).length;
 return <><section className="control-page-hero system"><span className="control-eyebrow">PLATFORM · ANDROID</span><h1>App updates</h1><p>Publish release notes, announce verified APKs and monitor adoption.</p></section>
 <section className="control-grid"><article className="control-panel"><span className="control-eyebrow">CURRENT DOWNLOAD</span><h2>Version {release.versionName}</h2><p>{release.announce?'Announcement active':release.publishedAt?'Announcement paused':'No new announcement published'}</p><a href={release.downloadUrl}>Official APK · {(release.size/1000000).toFixed(1)} MB</a><p style={{overflowWrap:'anywhere'}}>SHA-256: {release.sha256}</p><p>{release.publishedAt?new Date(release.publishedAt).toLocaleString('en-KE',{timeZone:'Africa/Nairobi'}):'Existing beta download retained.'}</p></article>
 <article className="control-panel"><span className="control-eyebrow">LAST 7 DAYS</span><h2>{error?'Adoption unavailable':unique.size+' observed signed-in users'}</h2>{!error&&<><p>{updated} on the latest or newer version · {unique.size?Math.round(updated*100/unique.size):0}%</p>{[...versions.entries()].sort((a,b)=>b[0]-a[0]).map(([version,row])=><div className="control-row" key={version}><strong>Version code {version}</strong><span>{row.users} users{row.estimated?' ('+row.estimated+' legacy estimates)':''}</span></div>)}<small>Latest observed version per account, not installation counts. Unversioned WebViews are estimated as the old beta. {(count||0)>1000?'Sample limited to 1,000 most recent events.':''}</small></>}</article></section>
 <UpdateForm release={release}/></>;
}
