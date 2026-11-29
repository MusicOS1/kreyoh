import Link from "next/link";
import {selectProject} from "../app/projects/actions";
import styles from "./ProjectTracksNavigator.module.css";
type ProjectChoice={id:string;name?:string;code?:string;project_type?:string;current_stage?:string};
export default function ProjectTracksNavigator({projects,currentProjectId,overviewPeriod}:{
  projects:ProjectChoice[];currentProjectId?:string|null;overviewPeriod?:7|30|90;
}){
 const selected=projects.find(item=>item.id===currentProjectId);
 if(overviewPeriod)return <section className={styles.overviewProjects} aria-label="Choose project tracks">
   <header className={styles.projectsHeading}><div><span className={styles.kicker}>YOUR PROJECTS</span><h2>My projects</h2></div><Link href="/projects?new=1#start-project">+ New project</Link></header>
   {projects.length?<div className={styles.projectList}>{projects.map(item=><article className={styles.projectItem} data-selected={item.id===currentProjectId} key={item.id}><div className={styles.projectItemCopy}><strong>{item.name||item.code||"Untitled project"}</strong><small>{[item.project_type,item.current_stage].filter(Boolean).join(" · ")||"Music project"}</small>{item.id===currentProjectId&&<span className={styles.currentLabel}>Current project</span>}</div>{item.id===currentProjectId?<Link className={styles.projectOpen} href="/tracks#project-player">Open tracks ↗</Link>:<form action={selectProject}><input type="hidden" name="project_id" value={item.id}/><input type="hidden" name="next" value={`/workspaces/artist?period=${overviewPeriod}`}/><button type="submit">Open project</button></form>}</article>)}</div>:<p>No joined projects yet. <Link href="/projects">Explore projects or accept an invitation ↗</Link></p>}
   <Link className={styles.allProjects} href="/projects">All projects & invitations ↗</Link>
 </section>;
 return <section className={styles.root} aria-label="Choose project tracks">
   <div className={styles.intro}>
     <span className={styles.kicker}>YOUR PROJECT MUSIC</span>
     <h2>{selected?.name||"Choose a project"}</h2>
     <p>Each project has its own tracks and listening queue. Switch projects to hear that project's recordings.</p>
   </div>
   <div className={styles.actions}>
     {projects.length?<form action={selectProject} className={styles.form}>
       <input type="hidden" name="next" value={overviewPeriod?`/workspaces/artist?period=${overviewPeriod}`:"/tracks"}/>
       <label htmlFor="artist-project-tracks-select">Choose a project</label>
       <select id="artist-project-tracks-select" key={currentProjectId||"none"} name="project_id" defaultValue={selected?.id||projects[0].id}>
         {projects.map(item=><option key={item.id} value={item.id}>{item.name||item.code||"Untitled project"}</option>)}
       </select>
       <button type="submit">{overviewPeriod?"Switch project":"Open project tracks"}</button>
     </form>:<Link className={styles.create} href="/projects">Explore or create projects →</Link>}
     {selected&&<nav className={styles.links} aria-label="Project recording shortcuts">
       <Link href="/tracks#project-player">Listen to this project</Link>
       <Link href="/tracks#project-tracks">Find a track</Link>
       <Link href="/production">Production & readiness</Link><Link href="/splits">Credits & splits</Link>
     </nav>}
   </div>
 </section>;
}
