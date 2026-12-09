import Link from "next/link";
import MessageThreadList from "../../components/MessageThreadList";
import {loadMessageThreads} from "../../lib/messageThreads";
import {NotificationSoundControl} from "../../components/useMessageAlerts";
import AppShell from "../../components/AppShell";
import FanShell from "../../components/FanShell";
import {getWorkspace} from "../../lib/workspace";
import {fanHeroSettings,heroImage} from "../../lib/fanHero";
import {isFanProfile} from "../../lib/fanProfile";
import {creatorDisplayName} from "../../lib/profileIdentity";

export default async function Messages({searchParams}:{searchParams:Promise<{q?:string}>}){
 const term=String((await searchParams).q||"").trim().slice(0,70).toLowerCase();
 const[{admin,user,profile,activeProjects},heroes]=await Promise.all([getWorkspace(),fanHeroSettings()]);
 const hero=heroes.inbox.enabled?heroes.inbox:undefined;
 const[threads,{data:publicPeople},{data:artists},{data:blocked}]=await Promise.all([
  loadMessageThreads(admin,user.id),
  admin.from("profiles").select("id,stage_name,nickname,full_name,avatar_url").eq("profile_visibility","public").eq("account_status","active").limit(200),
  admin.from("music_releases").select("artist_id").eq("status","published").lte("release_at",new Date().toISOString()),
  admin.from("member_blocks").select("blocked_id").eq("blocker_id",user.id)
 ]);
 const projectIds=activeProjects.map((p:any)=>p.id);
 const{data:members}=projectIds.length?await admin.from("project_members").select("user_id").in("project_id",projectIds).eq("status","active"):{data:[]};
 const ids=Array.from(new Set([...(members||[]).map(m=>m.user_id),...(artists||[]).map(a=>a.artist_id),...threads.map(t=>t.id),...(blocked||[]).map(b=>b.blocked_id)]));
 const{data:profiles}=ids.length?await admin.from("profiles").select("id,stage_name,nickname,full_name,avatar_url").in("id",ids).eq("account_status","active"):{data:[]};
 const people=new Map([...(publicPeople||[]),...(profiles||[])].map(p=>[p.id,{name:creatorDisplayName(p),avatar:p.avatar_url as string|null}]));
 people.delete(user.id);
 const filteredPeople=Array.from(people).filter(([,person])=>person.name.toLowerCase().includes(term));
 const view=<main className="community-page member-community fm-inbox">
  <style>{`.fm-inbox .fm-inbox-thread.has-unread{background:rgba(255,138,31,.065);border-radius:12px}.fm-inbox .has-unread .fm-inbox-thread-copy strong,.fm-inbox .has-unread .fm-inbox-thread-copy>span{color:#fff;font-weight:700}.fm-inbox .has-unread .fm-inbox-thread-side time,.fm-inbox-unread-summary{color:#efb66c;font-weight:700}.fm-inbox .fm-inbox-unread-count{display:inline-flex;align-items:center;justify-content:center;min-width:23px;height:23px;padding:0 6px;border-radius:20px;background:#eab16a;color:#16100b;font-size:12px;font-weight:800}.fm-inbox-unread-summary{font-size:13px;margin:10px 0}`}</style>
  <header className={"fm-inbox-hero fm-hero-"+(hero?.layout||"editorial")}>
   <img src={heroImage(hero,"/branding/fackts-creative-community.jpg")} alt="" aria-hidden="true" />
   <div className="fm-inbox-hero-content"><span className="eyebrow">{hero?.eyebrow||"FACKTS MUSIC / COMMUNITY"}</span><h1>{hero?.title||<>Real conversations.<br/>Real connections.</>}</h1><p>{hero?.description||"Talk to the artists and people shaping your sound. Every good story starts with a hello."}</p>{hero?.ctaLabel&&hero.ctaHref&&<Link href={hero.ctaHref} className="fm-hero-custom-cta">{hero.ctaLabel} ↗</Link>}</div>
  </header>
  <div className="fm-inbox-main">
   <section className="fm-inbox-threads">
    <div className="fm-inbox-section-head"><div><span className="eyebrow">YOUR PEOPLE</span><h2>Messages</h2></div><Link href="/fan">Discover music ↗</Link></div>
    <details><summary>Notification settings</summary><NotificationSoundControl/></details>
    <form className="fm-inbox-search"><label htmlFor="fm-find-person" className="sr-only">Find a person</label><span aria-hidden="true">⌕</span><input id="fm-find-person" type="search" name="q" defaultValue={term} placeholder="Search conversations or artists"/><button type="submit">Find</button></form>
    <MessageThreadList key={user.id} initial={threads} viewerId={user.id} term={term}/>
   </section>
   <aside className="fm-inbox-discover"><span className="eyebrow">EXPLORE THE COMMUNITY</span><h2>Start a conversation</h2><p>Connect with creators and artists across FACKTS.</p>
    <div className="fm-inbox-directory">{filteredPeople.slice(0,40).map(([id,person])=><Link prefetch={false} href={`/messages/${id}`} key={id}>
      <span className="fm-inbox-avatar">{person.avatar?<img src={person.avatar} alt=""/>:person.name.slice(0,1).toUpperCase()}</span>
      <strong>{person.name}</strong><span aria-hidden="true">↗</span>
    </Link>)}</div>
    <small>Private messages · Only available where members can contact one another.</small>
   </aside>
  </div>
 </main>;
 return isFanProfile(profile)?<FanShell name={profile?.nickname||profile?.full_name||"Listener"} avatarUrl={profile?.avatar_url} activeTab="Messages">{view}</FanShell>:<AppShell>{view}</AppShell>;
}
