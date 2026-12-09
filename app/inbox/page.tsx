import {NotificationSoundControl} from "../../components/useMessageAlerts";
import NotificationReadButton from "../../components/NotificationReadButton";
import NotificationOpenLink from "../../components/NotificationOpenLink";
import Link from "next/link";
import AppShell from "../../components/AppShell";
import {getWorkspace} from "../../lib/workspace";

import { notificationLink } from "../../lib/navigation";

export default async function InboxPage(){
  const{supabase,user,admin}=await getWorkspace();
  const [{count:unreadMessages},{data:incoming},{data:items=[]}]=await Promise.all([
    admin.from("member_messages").select("id",{count:"exact",head:true}).eq("recipient_id",user.id).is("read_at",null),
    admin.from("member_messages").select("id,sender_id,body,created_at").eq("recipient_id",user.id).is("read_at",null).order("created_at",{ascending:false}).limit(50),
    supabase.from("notifications").select("*").eq("user_id",user.id).neq("type","chat_message").order("created_at",{ascending:false}).limit(100)
  ]);
  const threads=Array.from(new Map([...(incoming||[])].reverse().map(message=>[message.sender_id,message])).values()).reverse();
  const {data:senders}=threads.length?await admin.from("profiles").select("id,stage_name,nickname,full_name").in("id",threads.map(message=>message.sender_id)):{data:[]};
  const senderNames=new Map((senders||[]).map(person=>[person.id,person.stage_name||person.nickname||person.full_name||"Member"]));

  const unread=(items||[]).filter((item:any)=>!item.read_at).length;

  return<AppShell>
    <style>{`
      .inbox-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:14px 0 22px}
      .inbox-summary article{padding:15px;border:1px solid rgba(255,255,255,.07);border-radius:14px;background:rgba(255,255,255,.025)}
      .inbox-summary span{display:block;color:rgba(255,255,255,.4);font-size:9px;text-transform:uppercase}.inbox-summary strong{display:block;margin-top:5px;font-size:20px}
      .inbox-list{display:grid;gap:10px}.inbox-item{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:18px;padding:18px}.inbox-item.unread{border-color:rgba(255,138,31,.34);box-shadow:inset 3px 0 #ff8a1f}
      .inbox-meta{display:flex;gap:8px;flex-wrap:wrap}.inbox-meta span{font-size:9px;color:rgba(255,255,255,.45);text-transform:uppercase}
      .inbox-item p{white-space:pre-line}.inbox-actions{display:flex;gap:8px;align-items:flex-start;flex-wrap:wrap}
      @media(max-width:700px){.inbox-summary{grid-template-columns:1fr}.inbox-item{grid-template-columns:1fr}}
    `}</style>
    <div className="content operations-page">
      <p><Link className="track-file-download" href="/messages">Private messages{unreadMessages?` · ${unreadMessages} unread`:""} →</Link></p>
      <div className="heading">
        <div><span className="eyebrow">YOUR FACKTS MUSIC INBOX</span><h1>Inbox</h1><p>Invitations, project updates, approvals and role-specific messages live here so important changes do not disappear inside a bell menu.</p></div>
        <div><NotificationSoundControl/><NotificationReadButton label="Mark all read"/></div>
      </div>

      <section className="inbox-summary">
        <article><span>Unread</span><strong>{unread}</strong></article>
        <article><span>Total messages</span><strong>{items?.length||0}</strong></article>
        <article><span>Status</span><strong>{unread?"Needs attention":"Caught up"}</strong></article>
      </section>

      {threads.length>0&&<section className="inbox-list" aria-label="Unread private messages"><h2>New private messages</h2>{threads.map(message=><Link key={message.sender_id} prefetch={false} href={`/messages/${message.sender_id}`} className="panel inbox-item unread"><div><h2>{senderNames.get(message.sender_id)||"Member"}</h2><p>{message.body}</p></div><span>Open chat →</span></Link>)}</section>}
      <section className="inbox-list">
        {!items?.length&&<div className="panel empty-state"><h2>Your Inbox is clear</h2><p>Project updates and actions requiring your attention will appear here.</p></div>}
        {(items||[]).map((item:any)=><article className={`panel inbox-item ${item.read_at?"":"unread"}`} key={item.id} id={`notification-${item.id}`}>
          <NotificationOpenLink id={item.id} unread={!item.read_at} href={notificationLink(item)==="/home"?`/inbox#notification-${item.id}`:notificationLink(item)} className="inbox-notification-content">
            <div className="inbox-meta"><span>{String(item.type).replaceAll("_"," ")}</span>{item.audience_role&&<span>For {item.audience_role}</span>}<span>{item.importance||"normal"}</span></div>
            <h2>{item.title}</h2>
            {item.body&&<p>{item.body}</p>}
            <small>{new Date(item.created_at).toLocaleString("en-KE")}</small>
          </NotificationOpenLink>
          <div className="inbox-actions">
            <NotificationOpenLink id={item.id} unread={!item.read_at} className="secondary-button-inline" href={notificationLink(item)==="/home"?`/inbox#notification-${item.id}`:notificationLink(item)}>Open →</NotificationOpenLink>
            {!item.read_at&&<NotificationReadButton id={item.id}/>}
          </div>
        </article>)}
      </section>
    </div>
  </AppShell>;
}
