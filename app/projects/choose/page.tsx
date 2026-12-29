import Link from "../../../components/ProjectNavigationLink";
import EcosystemShell from "../../../components/ecosystem/EcosystemShell";
import {getWorkspace} from "../../../lib/workspace";
import {projectLink} from "../../../lib/navigation";
import {studioProjectTool} from "../../../lib/studioNavigation";
import styles from "../../../components/ecosystem/MyStudio.module.css";
export default async function ChooseProject({searchParams}:{searchParams:Promise<{tool?:string}>}){
 const {activeProjects}=await getWorkspace();
 const tool=studioProjectTool((await searchParams).tool);
 return <EcosystemShell personal><main className={styles.page}><div className={styles.heading}><Link href="/home">← My Studio</Link></div><header className={styles.hero}><div><h1>{tool.label}</h1><p>Choose the project you want to open.</p></div></header><div className={styles.projects}>{activeProjects.filter(Boolean).map((p:any)=><Link prefetch={false} className={styles.project} key={p.id} href={projectLink(p.id,tool.href)}><span className={styles.art}>♫</span><span className={styles.copy}><strong>{p.name||p.code}</strong><small>{p.project_type||"Project"}</small></span><span className={styles.arrow}>›</span></Link>)}</div>{!activeProjects.length&&<p className={styles.empty}>No active projects yet. Create a project or accept an invitation to continue.</p>}<div className={styles.actions} style={{marginTop:20}}><Link className={styles.primary} href="/projects?new=1#start-project">Create project</Link><Link className={styles.secondary} href="/projects">All projects</Link></div></main></EcosystemShell>;
}
