'use client';
import {useEffect,useState} from "react";
export default function StudioClock({name}:{name:string}){
 const [now,setNow]=useState<Date|null>(null);
 useEffect(()=>{const tick=()=>setNow(new Date());tick();const timer=setInterval(tick,15000);return()=>clearInterval(timer);},[]);
 const hour=now?Number(new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Nairobi",hour:"2-digit",hourCycle:"h23"}).format(now)):null;
 const greeting=hour===null?"Welcome":hour<12?"Good morning":hour<18?"Good afternoon":"Good evening";
 return <div><p style={{color:"#a6a6a6",margin:"0 0 7px"}}>{now?new Intl.DateTimeFormat("en-KE",{timeZone:"Africa/Nairobi",weekday:"long",day:"numeric",month:"short",hour:"numeric",minute:"2-digit",hour12:true}).format(now)+" · Nairobi (EAT)":"Nairobi · East Africa Time"}</p><h1>{greeting}, {name}.</h1></div>;
}
