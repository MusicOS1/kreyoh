'use client';
import {useActionState} from 'react';
import {manageAndroidUpdate,type UpdateActionState} from './actions';
import type {AndroidRelease} from '../../../../lib/androidRelease';
const initial:UpdateActionState={};
export default function UpdateForm({release}:{release:AndroidRelease}){
 const [state,action,pending]=useActionState(manageAndroidUpdate,initial);
 return <form action={action} className="control-panel" style={{display:'grid',gap:12}}>
 <h2>Publish an APK update</h2>
 <p>Upload a tested, signed APK and SHA256SUMS.txt to the official GitHub release first. Publishing here does not build or install an APK.</p>
 <label>Version name<input name="versionName" placeholder="0.3.0" required defaultValue={release.publishedAt?release.versionName:''}/></label>
 <label>Android version code<input name="versionCode" type="number" min={release.versionCode} step={1} defaultValue={release.publishedAt?release.versionCode:release.versionCode+1} required/></label>
 <label>Announcement title<input name="title" maxLength={100} defaultValue={release.publishedAt?release.title:'A better experience awaits.'} required/></label>
 <label>Release notes<textarea name="notes" rows={6} maxLength={2000} defaultValue={release.publishedAt?release.notes:''} placeholder="What has changed?"/></label>
 <label>Update priority<select name="mode" defaultValue={release.mode}><option value="optional">Optional — remind after 24 hours</option><option value="required">Required — remind each app launch (no beta lockout)</option></select></label>
 <label style={{display:'flex',gap:8,alignItems:'start'}}><input type="checkbox" name="verified" required/> I confirm the signed APK has been tested on devices and the migration from the previous version has been tested, including the one-time reinstall for the old debug-signed APK.</label>
 <button type="submit" name="intent" value="publish" disabled={pending}>{pending?'Saving…':'Publish update announcement'}</button>
 {release.publishedAt&&<div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button type="submit" name="intent" value="remind" formNoValidate disabled={pending}>Send reminder</button><button type="submit" name="intent" value="pause" formNoValidate disabled={pending}>Pause announcements</button></div>}
 {state.error&&<p role="alert" style={{color:'#fca5a5'}}>{state.error}</p>}{state.success&&<p role="status">{state.success}</p>}
 </form>;
}
