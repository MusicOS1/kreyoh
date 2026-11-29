import "./splitsResponsive.css";
import Link from "next/link";
import AppShell from "../../components/AppShell";
import TrackRightsPanel from "../../components/TrackRightsPanel";
import {studioArtistOptions} from "../../lib/studioInvitations";
import {creditManageRoles} from "../../lib/trackCreditRoles";
import { creatorDisplayName } from "../../lib/profileIdentity";
import { getWorkspace, hasAnyRole } from "../../lib/workspace";
import { projectLink } from "../../lib/navigation";
const first = (value: any) => Array.isArray(value) ? value[0] : value;

export default async function SplitsPage({ searchParams }: { searchParams: Promise<{track?: string; view?: string; q?: string}> }) {
  const params = await searchParams;
  const { admin, user, project, membership, roles, activeProjects } = await getWorkspace();
  if (params.view === "mine") {
    const {data, error} = await admin.from("track_splits").select("id,track_id,project_id,percentage,tracks(working_title),projects(name)").eq("contributor_id",user.id).eq("status","awaiting_confirmation").in("project_id",activeProjects.length ? activeProjects.map((p:any)=>p.id) : ["00000000-0000-0000-0000-000000000000"]);
    return <AppShell><div className="content fm-splits-v2"><h1>Splits to review</h1>{error ? <p role="alert">We couldn’t load your shares. Please refresh or contact support.</p> : !data?.length ? <p>No shares are waiting for your confirmation.</p> : data.map((row:any)=><article className="panel" key={row.id}><h2>{first(row.tracks)?.working_title || "Song"}</h2><p>{first(row.projects)?.name} · Your share: {row.percentage}%</p><Link className="rights-button rights-primary" href={projectLink(row.project_id,`/splits?track=${row.track_id}`)}>Review agreement →</Link></article>)}<Link href="/home">Back to home</Link></div></AppShell>;
  }
  if (!project || !membership) return <AppShell><div className="content fm-splits-v2"><h1>Credits & Splits</h1><p>Join or open a project to review its song splits.</p><Link href="/projects">Open my projects →</Link></div></AppShell>;
  const [tracksR, membersR, splitsR, plansR] = await Promise.all([
    admin.from("tracks").select("id,working_title,track_code").eq("project_id",project.id).order("working_title"),
    admin.from("project_members").select("user_id,profiles(full_name,stage_name,nickname)").eq("project_id",project.id).eq("status","active"),
    admin.from("track_splits").select("id,track_id,contributor_id,external_credit_id,contribution_role,percentage,status,confirmed_at,profiles!track_splits_contributor_id_fkey(full_name,stage_name,nickname)").eq("project_id",project.id).order("created_at"),
    admin.from("track_split_plans").select("track_id,version,status").eq("project_id",project.id),
  ]);
  const error = tracksR.error || membersR.error || splitsR.error || plansR.error;
  if (error) {
    console.error("Splits load failed",error.code);
    return <AppShell><div className="content fm-splits-v2"><h1>Credits & Splits</h1><div role="alert" className="panel"><h2>We couldn’t load the split proposals</h2><p>Your saved shares have not been changed. Please refresh or ask the project administrator to check the split-workflow database upgrade.</p><Link href="/splits">Try again →</Link></div></div></AppShell>;
  }
  const tracks = tracksR.data || [], splits = splitsR.data || [], plans = plansR.data || [];
  const selected = params.track ? tracks.find((track:any)=>track.id===params.track) : null;
  const canManage = hasAnyRole(roles,["Super Admin","Admin","Project Lead","Project Admin"]);
  const canEditCredits=hasAnyRole(roles,creditManageRoles);
  const creditsR=selected?await admin.from("track_contributors").select("id,user_id,contribution_role,approved,profiles(full_name,stage_name,nickname)").eq("track_id",selected.id).order("id"):{data:[],error:null};
  const members = (membersR.data || []).map((member:any)=>({id:member.user_id,name:creatorDisplayName(first(member.profiles))}));
  const externalR=selected?await admin.from("external_track_credits").select(canEditCredits?"id,profile_id,credited_name,contribution_role,approved,contact,evidence_reference":"id,profile_id,credited_name,contribution_role,approved").eq("track_id",selected.id).order("credited_name"):{data:[],error:null};
  let directory=members;
  if(selected&&canEditCredits){try{directory=await studioArtistOptions(admin,members);}catch{ /* Existing project members remain usable. */ }}
  const filtered = tracks.filter((track:any)=>`${track.working_title} ${track.track_code}`.toLowerCase().includes((params.q || "").toLowerCase()));
  return <AppShell><div className="content splits-page fm-splits-v2">
    <div className="heading"><div><span className="eyebrow">{project.name}</span><h1>Credits & Splits</h1><p>Choose a song to manage its credits, ownership percentages and contributor agreement.</p></div><Link className="rights-button rights-secondary" href="/splits?view=mine">My pending approvals →</Link></div>
    {params.track && !selected ? <div className="panel"><h2>Song not found in this project</h2><Link href="/splits">View this project’s songs →</Link></div> : !selected ? <>
      <form method="get" className="split-search"><label>Find a song<input type="search" name="q" defaultValue={params.q || ""} placeholder="Song title or code"/></label><button className="rights-button rights-primary">Search songs</button></form>
      {!filtered.length && <p>No songs found.</p>}
      {filtered.map((track:any)=>{const rows=splits.filter((s:any)=>s.track_id===track.id);const total=rows.reduce((sum:number,s:any)=>sum+Number(s.percentage),0);const mine=rows.some((s:any)=>s.contributor_id===user.id&&s.status==="awaiting_confirmation");const plan=plans.find((p:any)=>p.track_id===track.id);const state=plan?.status||"draft";const label=state==="confirmed"?"Agreement confirmed":state==="awaiting_confirmation"?"Awaiting signatures":total===100&&rows.length?"Ready to send":rows.length?"Draft · incomplete":"Not started";return <article className="panel split-summary" key={track.id}><div><h2>{track.working_title || "Untitled song"}</h2><span className="rights-status" data-status={state}>{label}</span><p>{total.toFixed(2)}% allocated · {rows.filter((s:any)=>s.status==="confirmed").length}/{rows.length} shares confirmed{mine?" · Your review is needed":""}</p></div><Link className="rights-button rights-primary" href={`/splits?track=${track.id}`}>{mine?"Review my share":"Open credits & splits"} →</Link></article>;})}
    </> : (()=>{
      const rows=splits.filter((row:any)=>row.track_id===selected.id);
      const plan=plans.find((p:any)=>p.track_id===selected.id);
      const version=plan?.version || 0, status=plan?.status || "draft";
      return creditsR.error||externalR.error?<section id="credits" className="panel"><p role="alert">Credits could not be loaded. Refresh before editing; existing credits and allocations have not been changed.</p><Link className="rights-button rights-secondary" href="/splits">Back to songs</Link></section>:<TrackRightsPanel key={selected.id} projectId={project.id} track={{id:selected.id,working_title:selected.working_title}} userId={user.id} canManage={canManage} canEditCredits={canEditCredits} members={members} directory={directory} initial={{rows,version,status}} initialCredits={creditsR.data||[]} initialExternal={(externalR.data||[]) as any[]}/>;
    })()}
  </div></AppShell>;
}
