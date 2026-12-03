"use client";
import {useEffect,useState} from "react";
import {useFormStatus} from "react-dom";
export default function ResetSubmitButton({cooldown}:{cooldown:boolean}){
 const {pending}=useFormStatus();
 const [seconds,setSeconds]=useState(cooldown?60:0);
 useEffect(()=>{
  if(!cooldown){setSeconds(0);return;}
  const until=Date.now()+60000;
  setSeconds(60);
  const timer=window.setInterval(()=>{const remaining=Math.max(0,Math.ceil((until-Date.now())/1000));setSeconds(remaining);if(!remaining)window.clearInterval(timer);},1000);
  return()=>window.clearInterval(timer);
 },[cooldown]);
 return <button type="submit" className="login-submit-btn" disabled={pending||seconds>0}>{pending?"Requesting reset link…":seconds>0?"Try again in "+seconds+"s":"Send Reset Link →"}</button>;
}
