'use client';
import Link from 'next/link';
import {backgroundInteraction} from '../lib/backgroundInteraction';
export default function NotificationOpenLink({id,href,unread,children,className}:{id:string;href:string;unread:boolean;children:React.ReactNode;className?:string}){
 return <Link prefetch={false} href={href} className={className} onClick={()=>{
  if(unread)void backgroundInteraction('notificationRead',{id}).then(()=>{window.dispatchEvent(new CustomEvent('fm-notification-read',{detail:{id}}));window.dispatchEvent(new Event('fm-identity-refresh'));}).catch(()=>{});
 }}>{children}</Link>;
}
