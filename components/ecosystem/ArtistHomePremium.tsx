import Link from "../ProjectNavigationLink";
import {Suspense} from "react";
import {loadArtistInsights} from "../../lib/artistInsights";
import {getWorkspace} from "../../lib/workspace";
import {getExperienceIdentity} from "../../lib/experienceIdentity";
import {projectLink} from "../../lib/navigation";
import {STUDIO_PROJECT_TOOLS} from "../../lib/studioNavigation";
import {notFound} from "next/navigation";
import AndroidDownloadLink from "../AndroidDownloadLink";
import {loadStudioNumbers} from "../../lib/studioNumbers";
import StudioClock from "./StudioClock";
import StudioWallet from "./StudioWallet";
import studio from "./MyStudio.module.css";
import styles from "./ArtistHomePremium.module.css";
const format=(n:number|null)=>n===null?"—":n.toLocaleString("en-KE");
async function StudioNumbers(){
 const data=await loadStudioNumbers();
 return <div className={studio.metrics}>{[["Published releases",data.releases],["Total plays",data.totalPlays],["Followers",data.followers]].map(([label,value])=><div key={String(label)} className={studio.metric}><span>{label}</span><strong>{format(value as number|null)}</strong></div>)}</div>;
}
export default async function ArtistHomePremium({insightDays=30,insightsOpen=false}:{insightDays?:7|30|90;insightsOpen?:boolean}){
 const [workspace,identity]=await Promise.all([getWorkspace(),getExperienceIdentity()]);
 if(!identity.workspaces.some(item=>item.kind==="artist"))notFound();
 const projects=workspace.activeProjects.filter(Boolean);
 const name=workspace.profile?.full_name||identity.name;
 return <main className={studio.page}>
  <div className={studio.studioBackdrop}>
  <header className={studio.hero}><StudioClock name={name}/>{identity.avatar&&<img className={studio.avatar} src={identity.avatar} alt=""/>}</header>
  <div className={studio.actions}><Link className={studio.primary} href="/projects?new=1#start-project">+ New project</Link><Link className={studio.secondary} href="/billboard/submit">Release music</Link><Link className={studio.secondary} href="/messages">Messages</Link><AndroidDownloadLink/></div>
  </div>
  <section className={studio.section}><div className={studio.heading}><h2>My projects <small style={{color:"#999"}}>({projects.length})</small></h2><Link href="/projects">View all →</Link></div>
  {projects.length?<div className={studio.projects}>{projects.slice(0,6).map((p:any)=><Link className={studio.project} key={p.id} href={projectLink(p.id,"/production")}>{p.artwork_url?<img src={p.artwork_url} alt="" loading="lazy"/>:<span className={studio.art}>♫</span>}<span className={studio.copy}><strong>{p.name||p.code}</strong><small>{p.project_type||"Project"} · {p.current_stage||"Open project"}</small></span><span className={studio.arrow}>›</span></Link>)}</div>:<p className={studio.empty}>Your first project starts here. Create one or accept an invitation.</p>}</section>
  <section className={studio.section}><div className={studio.heading}><h2>My numbers</h2><Link href={insightsOpen?"/workspaces/artist":"/workspaces/artist?insights=1#your-insights"} aria-expanded={insightsOpen}>{insightsOpen?"Hide insights":"See insights →"}</Link></div><Suspense fallback={<p role="status">Loading your numbers…</p>}><StudioNumbers/></Suspense></section>
  <Suspense fallback={<section className={studio.wallet}><h2>My wallet</h2><p role="status">Loading your wallet…</p></section>}><StudioWallet/></Suspense>
  <section className={studio.section}><div className={studio.heading}><h2>Create & manage</h2></div><div className={studio.tools}>{["upload","tracks","beats","sessions","splits","production"].map(k=><Link className={studio.tool} key={k} href={"/projects/choose?tool="+k}>{STUDIO_PROJECT_TOOLS[k as keyof typeof STUDIO_PROJECT_TOOLS].label}<span className={studio.arrow}>›</span></Link>)}</div><details><summary>More tools</summary><div className={studio.tools}>{Object.entries(STUDIO_PROJECT_TOOLS).filter(([k])=>!["upload","tracks","beats","sessions","splits","production"].includes(k)).map(([k,tool])=><Link className={studio.tool} key={k} href={"/projects/choose?tool="+k}>{tool.label}<span className={studio.arrow}>›</span></Link>)}<Link className={studio.tool} href="/professional-record">Professional record</Link><Link className={studio.tool} href="/settings">Profile settings</Link><Link className={studio.tool} href="/opportunities">Opportunities</Link></div></details></section>
  {insightsOpen&&<section id="your-insights" className={studio.section}><div className={studio.heading}><h2>Your insights</h2><Link href="/workspaces/artist">Hide</Link></div><Suspense fallback={<p>Loading insights…</p>}><ArtistInsightsContent insightDays={insightDays}/></Suspense></section>}
 </main>;
}
async function ArtistInsightsContent({insightDays}:{insightDays:7|30|90}){
 const insights=await loadArtistInsights(insightDays);
 const hasPublished=Boolean(insights.releases&&insights.releases>0);
 const hasPlays=Boolean(insights.plays&&insights.plays>0);
 const metricCards=[
   {label:"Published releases",value:format(insights.releases),sub:"Currently live",icon:"♫"},
   {label:"Total plays",value:format(insights.totalPlays),sub:"All-time qualified plays",icon:"▶"},
   {label:"Total comments",value:format(insights.totalComments),sub:"All-time on published songs",icon:"✎"},
   {label:"Qualified plays",value:format(insights.plays),sub:"Last "+insightDays+" days",icon:"▶"},
   {label:"Unique listeners",value:format(insights.listeners),sub:"Distinct identifiable listeners",icon:"◉"},
   {label:"Followers",value:format(insights.followers),sub:"Currently following",icon:"♧"},
   {label:"New followers",value:format(insights.newFollowers),sub:"Last "+insightDays+" days",icon:"+"},
   {label:"Likes",value:format(insights.likes),sub:"On your published songs",icon:"♥"},
   {label:"Comments",value:format(insights.comments),sub:"Last "+insightDays+" days",icon:"✎"},
 ];
 const max=Math.max(1,...(insights.days||[]).map(d=>d.plays));
 const points=(insights.days||[]).map((d,i)=>String(14+i*541/Math.max(1,(insights.days?.length||1)-1))+","+String(140-(d.plays/max)*110)).join(" ");
 const startLabel=insights.days?.[0]?.day.slice(5)||"";
 const endLabel=insights.days?.at(-1)?.day.slice(5)||"";
 return <section className={styles.insights} aria-label="Your artist insights">
     <header className={styles.sectionHeading}>
       <div><p>Real performance and audience activity on FACKTS Music.</p></div>
       <nav className={styles.periodFilter} aria-label="Artist insights date range">
         {([7,30,90] as const).map(days=><Link key={days} href={"/workspaces/artist?period="+days+"&insights=1#your-insights"} aria-current={insightDays===days?"page":undefined}>{days} days</Link>)}
       </nav>
     </header>
     <div className={styles.metrics}>
       {metricCards.map(card=><article className={styles.metric} key={card.label}>
         <span aria-hidden="true" className={styles.metricIcon}>{card.icon}</span>
         <div><span>{card.label}</span><strong>{card.value}</strong><small>{card.value==="—"?"Currently unavailable":card.sub}</small></div>
       </article>)}
     </div>
     <div className={styles.insightsContent}>
       <section className={styles.trend}>
         <h3>Plays over time</h3>
         {insights.plays===null?
           <div className={styles.emptyPanel}><span aria-hidden="true">▥</span><strong>Listening data unavailable</strong><p>We couldn't load verified plays. No estimates are shown.</p></div>:
         !hasPlays?
           <div className={styles.emptyPanel}><span aria-hidden="true">▥</span><strong>No performance data yet</strong><p>{hasPublished?"Your first qualified play will appear here.":"Publish your first song and share its link. Your listening activity will appear here."}</p></div>:
         !insights.days?
           <div className={styles.emptyPanel}><strong>Detailed trend unavailable</strong><p>The total above is exact, but the full daily trend is not available.</p></div>:
           <div className={styles.plot}>
             <svg viewBox="0 0 568 168" preserveAspectRatio="none" role="img" aria-label={"Recorded qualified plays for the last "+insightDays+" days: "+insights.plays}>
               {[35,70,105,140].map(y=><line key={y} x1="14" x2="555" y1={y} y2={y} stroke="#ffffff18" strokeWidth="1"/>)}
               <polygon points={"14,140 "+points+" 555,140"} fill="#FF6A0020"/>
               <polyline points={points} fill="none" stroke="#FF6A00" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/>
             </svg>
             <div className={styles.plotAxis}><span>{startLabel}</span><span>{insightDays}-day listening trend</span><span>{endLabel}</span></div>
           </div>}
       </section>
       <section className={styles.topReleases}>
         <div className={styles.topHeader}><h3>Top releases</h3><Link href="/billboard/submit">Manage releases ↗</Link></div>
         {insights.releases===null?
           <div className={styles.emptyPanel}><strong>Releases unavailable</strong><p>Please try again later.</p></div>:
         !hasPublished?
           <div className={styles.emptyPanel}><span aria-hidden="true">♫</span><strong>No releases yet</strong><p>When your first release is approved and published, it will appear here.</p><Link href="/billboard/submit">Prepare a release ↗</Link></div>:
         insights.top===null?
           <div className={styles.emptyPanel}><strong>Top releases unavailable</strong><p>We won't rank songs from incomplete listening records.</p></div>:
           <div className={styles.topList}>{insights.top.map((release,index)=><Link key={release.id} href={"/billboard/"+release.id} className={styles.topRow}>
             <span className={styles.topNumber}>{String(index+1).padStart(2,"0")}</span>
             <span className={styles.topCopy}><strong>{release.title}</strong><small>{format(release.plays)} qualified plays · {insightDays} days</small></span>
             <span className={styles.rowArrow} aria-hidden="true">↗</span>
           </Link>)}</div>}
       </section>
     </div>
     <p className={styles.trackingNote}>Plays count qualifying listens: 30 seconds for songs over a minute, or at least half for shorter recordings. Listeners are distinct identifiable listeners, not total plays. New followers means accounts following you whose follow was last saved in this period. All dates use UTC. Profile visits, profile clicks and paid subscribers are not yet tracked as artist statistics. Membership dues and project invoices are not artist earnings; payouts and revenue shares remain unreported until an approved allocation exists.</p>
   </section>;
}
