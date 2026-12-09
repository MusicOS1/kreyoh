import Link from "next/link";
import {studioArtistOptions,studioTimeLabel} from "../../lib/studioInvitations";
import ShareStudioInvitation from "../../components/ShareStudioInvitation";
import SessionParticipantsDropdown from "../../components/SessionParticipantsDropdown";
import SearchableSessionTrack from "../../components/SearchableSessionTrack";
import "../../components/session-participants.css";
import {readAllRows} from "../../lib/recordReads";
import RecordBrowser from "../../components/RecordBrowser";
import {loadProjectSessions,sessionIsRelevant} from "../../lib/sessionAccess";
import AppShell from "../../components/AppShell";
import { creatorDisplayName } from "../../lib/profileIdentity";
import { getWorkspace, hasAnyRole } from "../../lib/workspace";
import ProductionActionForm from "../../components/ProductionActionForm";
import { assignSessionAction, createSession, recordContribution, updateSession } from "./actions";

const first = (value: any) => Array.isArray(value) ? value[0] : value;
const contributionTypes = ["verse", "hook", "songwriting", "harmonies", "lead_vocal", "background_vocals", "production", "recording", "mixing", "mastering", "instrumentation", "creative_direction", "other"];

export default async function SessionsPage({searchParams}:{searchParams:Promise<{created?:string;warning?:string}>}) {
  const params=await searchParams;
  const { admin, user, project, membership, roles } = await getWorkspace();
  if (!project || !membership) return <AppShell><div className="content empty-state"><h2>Project invitation required</h2></div></AppShell>;
  const [sessionResult, { data: members = [], error: membersError }, { data: tracks = [], error: tracksError }] = await Promise.all([
    loadProjectSessions(admin,project.id,user.id,roles,true),
    admin.from("project_members").select("user_id,profiles(full_name,stage_name)").eq("project_id", project.id).eq("status", "active"),
    admin.from("tracks").select("id,working_title").eq("project_id", project.id).order("working_title"),
  ]);
  const sessions=sessionResult.data||[];
  if(sessionResult.error||membersError||tracksError)return <AppShell><div className="content"><h1>Studio Sessions</h1><p role="alert">Sessions could not be loaded. Your records have not been deleted. Please retry.</p><Link href="/studio-sessions">Retry loading sessions</Link></div></AppShell>;
  const historyResult=sessions.length?await readAllRows(()=>admin.from('activity_log').select('id,entity_id,user_id,action,created_at').eq('project_id',project.id).in('entity_id',sessions.map((s:any)=>s.id)).in('entity_type',['session','studio_session']).order('created_at',{ascending:false}).order('id')):{data:[],error:null};
  const canManage = hasAnyRole(roles, ["Super Admin", "Admin", "Project Lead", "A&R", "Manager", "Project Coordinator", "Engineer"]);
  const memberOptions = (members || []).map((member: any) => ({ id: member.user_id, name: creatorDisplayName(first(member.profiles)) }));
  let artistOptions=memberOptions;
  let artistDirectoryError=false;
  if(canManage){try{artistOptions=await studioArtistOptions(admin,memberOptions);}catch{artistDirectoryError=true;}}
  return <AppShell><div className="content studio-history-page">
    <div className="heading"><div><span className="eyebrow">{project.code} / STUDIO MEMORY</span><h1>Studio Sessions</h1><p>{project.name} · {sessions.length} accessible sessions, including historical records.</p></div></div>
    {params.created&&<p role="status">Session recorded.</p>}
    {params.warning&&<p role="alert">Session created. {params.warning}</p>}
    {canManage && <section className="session-quick-booking" id="schedule-session" aria-labelledby="schedule-title">
      <div className="session-booking-heading">
        <span className="eyebrow">QUICK BOOKING</span>
        <h2 id="schedule-title">Schedule a session</h2>
        <p>Choose the date, time and participants. Add other production details only when needed.</p>
      </div>
      <form action={createSession} className="panel operations-form session-booking-form">
        <label>Session start (Kenya time) <span aria-hidden="true">*</span><input type="datetime-local" name="starts_at" required /></label>
        <label>Location (optional)<input name="location" placeholder="Studio / room" /></label>
        <label>End time (Kenya time)<input type="datetime-local" name="ends_at" /></label>
        {artistDirectoryError&&<p role="alert">Registered artists could not be loaded. Refresh to retry; project members remain available.</p>}
        <SessionParticipantsDropdown key={project.id} options={artistOptions} label="Participants — registered artists"/>
        <p className="session-invite-hint">After scheduling, open the session to invite external guests via WhatsApp or email.</p>
        <button className="session-book-submit" type="submit">Schedule session ↗</button>
        <details className="session-booking-optional">
          <summary>Add track, production roles, notes or past-session details (optional)</summary>
          <div className="session-optional-grid">
            <label>Session type
              <select name="is_backlog" defaultValue="false">
                <option value="false">Upcoming / live session</option>
                <option value="true">Past session / backlog</option>
              </select>
            </label>
            <SearchableSessionTrack options={(tracks??[]).map((track:any)=>({id:track.id,title:track.working_title||'Untitled track'}))}/>
            <label>Engineer (optional)<select name="engineer_id" defaultValue=""><option value="">Not assigned</option>{memberOptions.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
            <label>Producer (optional)<select name="producer_id" defaultValue=""><option value="">Not assigned</option>{memberOptions.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
            <label>Focus / session notes<textarea name="notes" placeholder="What are you planning?" /></label>
            <label>Outcome<textarea name="outcomes" placeholder="For completed sessions" /></label>
            <label>Media folder link<input type="url" name="media_source_url" placeholder="Drive or Dropbox URL" /></label>
            <label>Media notes<textarea name="media_notes" placeholder="Clips, filenames or details" /></label>
          </div>
        </details>
      </form>
    </section>}
    <RecordBrowser label="sessions" timeFilter items={sessions.map((s:any)=>({id:`session-${s.id}`,title:first(s.tracks)?.working_title||"Project-wide session",code:s.location||"",status:s.status,date:s.starts_at}))}>{(sessions ?? []).map((session: any) => { const linkedTrack = first(session.tracks); return <details className="session-history-card" key={session.id} id={`session-${session.id}`}>
      <summary><strong>{linkedTrack?.working_title||"Project-wide session"}</strong> · {studioTimeLabel(session.starts_at)} · {session.status.replaceAll("_"," ")}</summary><Link href={`/studio-sessions#session-${session.id}`}>Link to this session →</Link><header><div><span className="eyebrow">{session.is_backlog ? "HISTORICAL RECORD" : "STUDIO SESSION"}</span><h2>{linkedTrack?.working_title || "Project-wide session"}</h2><p>{studioTimeLabel(session.starts_at)} · {session.location || "Location pending"}</p></div><span className={`status-pill ${session.status}`}>{session.status.replaceAll("_", " ")}</span></header>
      {session.ends_at&&<p>Ends: {studioTimeLabel(session.ends_at)}</p>}{session.created_at&&<p>Created: {studioTimeLabel(session.created_at)}{session.updated_at?" · Updated: "+studioTimeLabel(session.updated_at):""}</p>}
      {canManage&&<ShareStudioInvitation start={session.starts_at} end={session.ends_at} location={session.location}/>}
      <p>{session.notes || "No session notes yet."}</p>{session.media_notes&&<p>{session.media_notes}</p>}
      <details className="session-inline-tool"><summary>Session history</summary>{historyResult.error?<p role="alert">Session history could not be loaded. Retry before relying on it.</p>:<ul>{(historyResult.data||[]).filter((e:any)=>e.entity_id===session.id).map((e:any)=><li key={e.id}>{e.action} · {studioTimeLabel(e.created_at)}</li>)}</ul>}</details>
      <details className="session-inline-tool"><summary>Participants &amp; attendance</summary>{!session.session_participants?.length&&<p>No participants or attendance recorded.</p>}{(session.session_participants||[]).map((p:any)=><div key={p.user_id}><p>{creatorDisplayName(first(p.profiles))} · {p.attendance||'unrecorded'}</p>{canManage&&<ProductionActionForm action="attendance" target={session.id} label={`Save attendance for ${creatorDisplayName(first(p.profiles))}`}><input type="hidden" name="participant" value={p.user_id}/><label>Attendance<select name="attendance" defaultValue={p.attendance||'unrecorded'}>{['unrecorded','attended','absent','excused'].map(s=><option key={s}>{s}</option>)}</select></label></ProductionActionForm>}</div>)}</details>{session.outcomes && <blockquote>{session.outcomes}</blockquote>}{session.media_source_url && <a className="secondary-button-inline" target="_blank" rel="noreferrer" href={session.media_source_url}>Open session media folder ↗</a>}
      <div className="session-contribution-list"><span className="eyebrow">RECORDED CONTRIBUTIONS</span>{!(session.session_contributions || []).length && <p>No contributions recorded yet.</p>}{(session.session_contributions || []).map((item: any) => <div key={item.id}><strong>{creatorDisplayName(first(item.profiles))}</strong><span>{item.contribution_type.replaceAll("_", " ")}</span><p>{item.description}</p></div>)}</div>
      <details className="session-inline-tool"><summary>Record what I did +</summary><form action={recordContribution}><input type="hidden" name="session_id" value={session.id} /><label>Contribution<select name="contribution_type">{contributionTypes.map((type) => <option key={type} value={type}>{type.replaceAll("_", " ")}</option>)}</select></label><label>Track<select name="track_id" defaultValue={session.track_id || ""}><option value="">Project-wide</option>{(tracks ?? []).map((track: any) => <option key={track.id} value={track.id}>{track.working_title}</option>)}</select></label><textarea name="description" required placeholder="e.g. Laid Verse 2, helped write the hook, arranged harmonies…" /><button>Record contribution</button></form></details>
      {canManage&&<details className="session-inline-tool"><summary>Assign follow-up work +</summary><form action={assignSessionAction}><input type="hidden" name="session_id" value={session.id} /><label>Assign to<select name="assignee_id" required defaultValue=""><option value="" disabled>Choose project member</option>{memberOptions.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select></label><label>Track<select name="track_id" defaultValue={session.track_id || ""}><option value="">Project-wide</option>{(tracks ?? []).map((track: any) => <option key={track.id} value={track.id}>{track.working_title}</option>)}</select></label><input name="title" required placeholder="e.g. Harmonize the hook" /><textarea name="description" placeholder="Add the exact note or direction" /><input type="date" name="due_date" /><button>Assign action</button></form></details>}
      {!!session.project_tasks?.length && <div className="session-task-list">{session.project_tasks.map((task: any) => <div key={task.id}><strong>{task.title}</strong><span>{creatorDisplayName(first(task.profiles))} · {task.status.replaceAll("_", " ")}</span></div>)}</div>}
      {canManage && <details className="session-inline-tool"><summary>Manage session +</summary><form action={updateSession}><input type="hidden" name="session_id" value={session.id} /><select key={session.status} name="status" defaultValue={session.status}><option value="scheduled">Scheduled</option><option value="in_session">In Session</option><option value="follow_up_required">Follow-Up Required</option><option value="complete">Complete</option><option value="cancelled">Cancelled</option></select><input name="outcomes" placeholder="Outcome / follow-up" defaultValue={session.outcomes || ""} /><input type="url" name="media_source_url" defaultValue={session.media_source_url || ""} placeholder="Drive / Dropbox folder" /><textarea name="media_notes" defaultValue={session.media_notes || ""} placeholder="Media notes" /><button>Update session</button></form></details>}
    </details>; })}</RecordBrowser>
  </div></AppShell>;
}
