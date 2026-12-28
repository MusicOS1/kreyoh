import Link from "next/link";
import { createAdminClient } from "../../../../lib/supabase/admin";
import {projectNameKey} from "../../../../lib/projectNames";
import { requireControlRoomPermission } from "../../../../lib/controlRoom";

export default async function AdminProjects({searchParams}:{searchParams:Promise<{view?:string}>}){
  await requireControlRoomPermission("projects");
  const admin=createAdminClient();
  const {view}=await searchParams;
  const {data:projects}=await admin.from("projects").select("id,code,name,description,status,owner_id,created_by,owner:profiles!projects_owner_id_fkey(stage_name,full_name),creator:profiles!projects_created_by_fkey(stage_name,full_name),artwork_url,hero_image_url,next_action,project_members(id,status),beats(id),tracks(id,status),studio_sessions(id),project_tasks(id,status)").order("created_at",{ascending:false});
  const safeProjects = projects ?? [];
  const active=safeProjects.filter(p=>p.status!=="archived"), archived=safeProjects.filter(p=>p.status==="archived");
  const key=(p:any)=>p.owner_id||p.created_by?String(p.owner_id||p.created_by)+":"+projectNameKey(p.name):"";
  const counts=new Map<string,number>();for(const p of active){const k=key(p);if(k)counts.set(k,(counts.get(k)||0)+1);}
  const duplicates=active.filter(p=>(counts.get(key(p))||0)>1);
  const visible=view==="archived"?archived:view==="duplicates"?duplicates:active;
  return <><section className="control-page-hero projects"><span className="control-eyebrow">PROJECT PORTFOLIO</span><h1>Every venture in view.</h1><p>Operate across the portfolio according to Super Admin permissions.</p></section>
  <nav aria-label="Project portfolio filters" style={{display:"flex",gap:10,flexWrap:"wrap",margin:"16px 0"}}><Link className="control-secondary-button" href="/admin/projects">Active ({active.length})</Link><Link className="control-secondary-button" href="/admin/projects?view=duplicates">Duplicate names ({duplicates.length})</Link><Link className="control-secondary-button" href="/admin/projects?view=archived">Archived ({archived.length})</Link></nav>
  {!visible.length&&<p className="control-empty">No projects in this view.</p>}
  <section className="control-project-list">{visible.map((p:any)=><article className="control-project-card" key={p.id}>
    <div>{p.artwork_url&&<img src={p.artwork_url} alt="" style={{width:"100%",aspectRatio:"16/6",objectFit:"cover",borderRadius:"14px",marginBottom:"14px"}}/>}<span>{p.code}</span><Link href={`/admin/projects/${p.id}`}><h2>{p.name}</h2></Link><p>{(Array.isArray(p.owner)?p.owner[0]:p.owner)?.stage_name||(Array.isArray(p.owner)?p.owner[0]:p.owner)?.full_name||(Array.isArray(p.creator)?p.creator[0]:p.creator)?.stage_name||(Array.isArray(p.creator)?p.creator[0]:p.creator)?.full_name||"Owner not assigned"} · {p.status||"active"}</p>{(counts.get(key(p))||0)>1&&<strong style={{color:"#b65c15"}}>Duplicate name · {counts.get(key(p))} projects</strong>}<p>{p.description||"No description yet."}</p>
    <div className="control-project-kpis"><small>{(p.project_members||[]).filter((m:any)=>m.status==="active").length} members</small><small>{p.beats?.length||0} beats</small><small>{p.tracks?.length||0} tracks</small><small>{p.studio_sessions?.length||0} sessions</small><small>{(p.project_tasks||[]).filter((t:any)=>t.status!=="done").length} open actions</small></div>
    <div style={{display:"flex",gap:"8px",flexWrap:"wrap",marginTop:"14px"}}><Link className="control-secondary-button" href={`/admin/projects/${p.id}`}>Manage Project</Link><Link className="control-secondary-button" href={`/admin/projects/${p.id}#project-lifecycle`}>{p.status==="archived"?"Restore":"Archive"}</Link><a className="control-secondary-button" href={`/api/projects/${p.id}/report`}>Download Project Report</a></div></div>
  </article>)}</section></>;
}
