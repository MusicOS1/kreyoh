import {requireControlRoomPermission} from "../../../../../lib/controlRoom";
import AdminPasswordResetForm from "../../../../../components/AdminPasswordResetForm";
import { notFound } from "next/navigation";
import Link from "next/link";
import { createAdminClient } from "../../../../../lib/supabase/admin";
import { addUsersToManagedProject, removeManagedMember, restoreManagedMember } from "../../actions";

import AdminEpkForm from "../../../../../components/AdminEpkForm";
import AdminProfileMedia from "../../../../../components/AdminProfileMedia";

const first = (value: any) => Array.isArray(value) ? value[0] : value;

export default async function AdminUserProfile({ params }: { params: Promise<{ userId: string }> }) {
  await requireControlRoomPermission("people");
  const { userId } = await params;
  const admin = createAdminClient();
  const [{ data: user }, { data: projects = [] }, { data: roles = [] }, { data: events = [] }, { count: uploads }, { count: claims }, { count: tasks }] = await Promise.all([
    admin.from("profiles").select("*,project_members(id,status,projects(id,name),member_roles(roles(name)))").eq("id", userId).maybeSingle(),
    admin.from("projects").select("id,name").order("name"),
    admin.from("roles").select("name").not("name", "in", "(Admin,Super Admin,Control Room Admin)").order("name"),
    admin.from("platform_events").select("id,event_name,category,created_at,projects(name)").eq("user_id", userId).order("created_at", { ascending: false }).limit(15),
    admin.from("beats").select("id", { count: "exact", head: true }).eq("created_by", userId),
    admin.from("beat_claims").select("id", { count: "exact", head: true }).eq("artist_id", userId),
    admin.from("project_tasks").select("id", { count: "exact", head: true }).eq("assignee_id", userId).eq("status", "done"),
  ]);
  if (!projects || !roles || !events) throw new Error("Control Room user details could not be loaded.");
  if (!user) notFound();
  const active = (user.project_members || []).filter((member: any) => member.status === "active");
  const removed = (user.project_members || []).filter((member: any) => member.status === "removed");
  const creatorTypes=["Artist","Producer","Songwriter","Composer","Engineer","A&R","Manager","Studio Owner","Videographer","Photographer","Designer","Visual Creative","Content","Media","Session Musician","Other Creative"];

  return <>
    <section className="control-page-hero users"><span className="control-eyebrow">ACCOUNT AND ACCESS</span><h1>{user.stage_name || user.full_name || "Creator"}</h1><p>{user.email} / {(user.creator_types || []).join(" / ") || "Needs classification"}</p></section>
    <section className="control-panel control-epk" id="artist-profile">
      <header><div><span className="control-eyebrow">ARTIST ONBOARDING</span><h2>Edit artist profile / EPK</h2><p>Manage the same profile fans see. No separate EPK or paid onboarding required.</p></div>{user.profile_visibility==="public"&&user.account_status==="active"&&<Link className="control-epk-view" href={"/creators/"+encodeURIComponent(user.public_slug||user.id)} target="_blank">View public profile ↗</Link>}</header>
      <AdminProfileMedia userId={user.id} initial={{avatar:user.avatar_url||"",cover:user.hero_image_url||"",photos:Array.isArray(user.photo_catalog)?user.photo_catalog:[]}}/>
      <AdminEpkForm>
        <input type="hidden" name="user_id" value={user.id}/>
        <fieldset className="control-epk-section"><legend>Identity and visibility</legend>
          <div className="control-epk-fields">
            <label>Full legal name<input name="full_name" defaultValue={user.full_name||""} required maxLength={160}/></label>
            <label>Stage name<input name="stage_name" defaultValue={user.stage_name||""} maxLength={160}/></label>
            <label>Nickname<input name="nickname" defaultValue={user.nickname||""} maxLength={160}/></label>
            <label>Location<input name="location" defaultValue={user.location||""} maxLength={160}/></label>
            <label>Profile visibility<select name="profile_visibility" defaultValue={user.profile_visibility==="public"?"public":"project"}><option value="project">Private / project only</option><option value="public">Public profile</option></select></label>
            <label>Account category<select name="account_kind" defaultValue={(user.creator_types||[]).length>0&&(user.creator_types||[]).every((type:string)=>type==="Fan"||type==="Listener")?"fan":"creative"} required><option value="fan">Fan / Listener</option><option value="creative">Creative professional</option></select></label>
          </div>
          <fieldset className="control-creator-types"><legend>Creative disciplines (creative accounts only)</legend><div className="control-creator-types-grid">{creatorTypes.map(type=><label key={type}><input type="checkbox" name="creator_types" value={type} defaultChecked={(user.creator_types||[]).includes(type)}/><span>{type}</span></label>)}</div></fieldset>
          <label>Other creative discipline (if selected)<input name="other_creative_type" defaultValue={(user.creator_types||[]).includes("Other Creative")?(user.skills_genres||[]).at(-1)||"":""} maxLength={80}/></label>
          <p className="control-epk-hint">Account classification does not grant project or administrator permissions. Existing profile links stay the same.</p>
        </fieldset>
        <fieldset className="control-epk-section"><legend>Artist story and sound</legend>
          <label>Artist tagline<input name="epk_tagline" defaultValue={user.epk_tagline||""} maxLength={240} placeholder="A short introduction to the artist"/></label>
          <label>Genres and sound<input name="skills_genres" defaultValue={(user.skills_genres||[]).join(", ")} placeholder="Hip-hop, rap, afro fusion…"/></label>
          <label>Artist biography / EPK story<textarea name="bio" defaultValue={user.bio||""} rows={7} maxLength={12000} placeholder="Describe the artist’s story, influences and sound."/></label>
        </fieldset>
        <fieldset className="control-epk-section"><legend>Socials, streaming and interview</legend>
          <div className="control-epk-fields">
            <label>Primary social link<input type="url" name="social_url" defaultValue={user.social_links?.primary||""} placeholder="https://…"/></label>
            <label>Primary streaming link<input type="url" name="streaming_url" defaultValue={user.streaming_links?.primary||""} placeholder="https://…"/></label>
            <label>Interview title<input name="interview_title" defaultValue={user.interview_title||""} maxLength={200}/></label>
            <label>Interview video link<input type="url" name="interview_url" defaultValue={user.interview_url||""} placeholder="YouTube or Vimeo URL"/></label>
          </div>
        </fieldset>
        <fieldset className="control-epk-section"><legend>Artist picks</legend><p className="control-epk-hint">Optional featured music links. Official FACKTS releases and play counts remain managed by the catalogue.</p>
          {Array.from({length:5},(_,index)=>{const song=user.top_songs?.[index]||{};return <div className="control-epk-fields" key={index}><label>Pick {index+1} title<input name={`song_${index+1}_title`} defaultValue={song.title||""} maxLength={140}/></label><label>Music link<input type="url" name={`song_${index+1}_url`} defaultValue={song.url||""} placeholder="https://…"/></label></div>})}
        </fieldset>
      </AdminEpkForm>
    </section>
    <section className="control-panel control-admin-profile-shortcut"><div><strong>Platform administrator access</strong><p>Appoint or review this account as a Control Room administrator, separately from project memberships. Only full-access platform administrators can save changes.</p></div><Link href={"/admin/administrators?admin_user="+encodeURIComponent(user.id)+"#grant-admin"}>Manage administrator access →</Link></section>
    <section className="control-panel"><header><div><span className="control-eyebrow">ACCOUNT RECOVERY</span><h2>Password assistance</h2></div></header><p>Send a secure one-time password reset email to this account’s registered address. The user sets their own new password on the FACKTS Music website; administrators do not see passwords.</p><AdminPasswordResetForm userId={user.id}/></section>
    <section className="control-metrics"><article><span>Projects</span><strong>{active.length}</strong><small>Active memberships</small></article><article><span>Removed</span><strong>{removed.length}</strong><small>Restorable access</small></article><article><span>Beats uploaded</span><strong>{uploads || 0}</strong><small>Creative activity</small></article><article><span>Claims</span><strong>{claims || 0}</strong><small>Development slots</small></article><article><span>Tasks done</span><strong>{tasks || 0}</strong><small>Recorded completions</small></article><article><span>Status</span><strong className="control-date-value">{user.account_status || "active"}</strong><small>{user.global_role || "creator"}</small></article></section>
    <section className="control-grid">
      <article className="control-panel"><header><div><span className="control-eyebrow">CURRENT ACCESS</span><h2>Active projects</h2></div></header>{active.map((member: any) => <form action={removeManagedMember} className="control-row" key={member.id}><input type="hidden" name="member_id" value={member.id} /><div><strong>{first(member.projects)?.name}</strong><small>{(member.member_roles || []).map((item: any) => first(item.roles)?.name).filter(Boolean).join(", ")}</small></div><button className="control-danger">Remove access</button></form>)}{!active.length && <p className="control-empty">No active project access.</p>}</article>
      <article className="control-panel"><header><div><span className="control-eyebrow">RESTORE</span><h2>Removed memberships</h2></div></header>{removed.map((member: any) => <form action={restoreManagedMember} className="control-row" key={member.id}><input type="hidden" name="member_id" value={member.id} /><div><strong>{first(member.projects)?.name}</strong><small>Previous roles remain attached</small></div><button className="control-restore">Restore access</button></form>)}{!removed.length && <p className="control-empty">Nothing has been removed.</p>}</article>
      <article className="control-panel"><header><div><span className="control-eyebrow">ADD ACCESS</span><h2>Place in a project</h2></div></header><form action={addUsersToManagedProject} className="control-profile-add"><input type="hidden" name="user_ids" value={user.id} /><select name="project_id" required defaultValue=""><option value="" disabled>Select project</option>{projects.map((project: any) => <option key={project.id} value={project.id}>{project.name}</option>)}</select><select name="role_name" required defaultValue="Artist">{roles.map((role: any) => <option key={role.name}>{role.name}</option>)}</select><button>Add to project</button></form></article>
    </section>
    <section className="control-panel control-activity"><header><div><span className="control-eyebrow">RECENT ACTIVITY</span><h2>Meaningful user events</h2></div></header><div className="control-event-feed">{!events.length && <p className="control-empty">No app events recorded yet.</p>}{events.map((event: any) => <article key={event.id}><span className="control-activity-dot" /><div><strong>{event.event_name.replaceAll("_", " ")}</strong><p>{event.category}{first(event.projects)?.name ? ` / ${first(event.projects).name}` : ""}</p></div><time>{new Date(event.created_at).toLocaleString("en-KE")}</time></article>)}</div></section>
  </>;
}
