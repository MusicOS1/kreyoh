import NotificationReadButton from "../../components/NotificationReadButton";
import NotificationOpenLink from "../../components/NotificationOpenLink";
import AppShell from "../../components/AppShell";
import { getWorkspace } from "../../lib/workspace";

import { notificationLink } from "../../lib/navigation";

export default async function NotificationsPage() {
  const { supabase, user } = await getWorkspace();
  const { data: items = [] } = await supabase.from("notifications").select("*").eq("user_id", user.id).neq("type","chat_message").order("created_at", { ascending: false }).limit(50);
  return <AppShell><div className="content notifications-page">
    <div className="heading"><div><span className="eyebrow">YOUR SIGNALS</span><h1>Notifications</h1><p>Only the activity that needs your attention.</p></div><NotificationReadButton label="Mark all read"/></div>
    <div className="operations-list">{!items?.length && <div className="empty-state"><h2>You are all caught up</h2></div>}{(items ?? []).map((item: any) => <article className={`panel notification-card ${item.read_at ? "" : "unread"}`} key={item.id} id={`notification-${item.id}`}>
      <NotificationOpenLink id={item.id} unread={!item.read_at} href={notificationLink(item)==="/home"?`/notifications#notification-${item.id}`:notificationLink(item)}><span className="eyebrow">{item.type.replaceAll("_", " ")}</span><h2>{item.title}</h2>{item.body && <p>{item.body}</p>}<small>{new Date(item.created_at).toLocaleString("en-KE")}</small></NotificationOpenLink>
      <div className="notification-actions"><NotificationOpenLink id={item.id} unread={!item.read_at} href={notificationLink(item)==="/home"?`/notifications#notification-${item.id}`:notificationLink(item)} className="creative-section-link">Open →</NotificationOpenLink>{!item.read_at && <NotificationReadButton id={item.id} label="Mark as read"/>}</div>
    </article>)}</div>
  </div></AppShell>;
}
