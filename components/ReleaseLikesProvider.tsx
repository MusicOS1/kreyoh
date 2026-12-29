"use client";
import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState} from "react";
import {billboardInteraction} from "../lib/billboardInteraction";
import {useMusicIdentity} from "./SessionExperience";
import {confirmedLike,optimisticLike,type LikeState} from "../lib/releaseLikes";

type Entries=Record<string,LikeState>;
type LikeContext={entries:Entries;ready:boolean;scope:string;seed:(id:string,liked:boolean,count:number)=>void;load:(id:string)=>void;toggle:(id:string,initial:LikeState)=>void};
const Context=createContext<LikeContext>({entries:{},ready:false,scope:"public",seed:()=>{},load:()=>{},toggle:()=>{}});
export function ReleaseLikesProvider({children}:{children:React.ReactNode}){
 const {identity,ready}=useMusicIdentity(),scope=identity?.id||"public";
 const [scoped,setScoped]=useState<Record<string,Entries>>({});
 const ref=useRef(scoped);ref.current=scoped;
 const locks=useRef(new Set<string>()),reads=useRef(new Set<string>());
 const put=useCallback((id:string,value:LikeState)=>{
  const next={...ref.current,[scope]:{...ref.current[scope],[id]:value}};
  ref.current=next;setScoped(next);
 },[scope]);
 const seed=useCallback((id:string,liked:boolean,count:number)=>{
  if(!ref.current[scope]?.[id])put(id,{liked,count,pending:false,error:""});
 },[scope,put]);
 const load=useCallback((id:string)=>{
  const key=scope+":"+id;
  if(!ready||!id||ref.current[scope]?.[id]||reads.current.has(key))return;
  reads.current.add(key);
  void fetch("/api/billboard/engagement?releaseId="+encodeURIComponent(id),{cache:"no-store"})
   .then(async response=>{if(!response.ok)throw Error("Likes unavailable");return response.json();})
   .then(result=>{if(result.ok&&typeof result.selected==="boolean"&&typeof result.count==="number")seed(id,result.selected,result.count);})
   .catch(()=>{}).finally(()=>reads.current.delete(key));
 },[scope,ready,seed]);
 const toggle=useCallback((id:string,initial:LikeState)=>{
  const key=scope+":"+id;
  if(!ready||locks.current.has(key))return;
  const previous=ref.current[scope]?.[id]||initial;
  locks.current.add(key);
  const next=optimisticLike(previous);put(id,next);
  void billboardInteraction({action:"like",releaseId:id,enabled:next.liked})
   .then(result=>{
    put(id,confirmedLike(next,result));
    window.dispatchEvent(new CustomEvent("fm-library-change",{detail:{kind:"saved",id,enabled:result.selected??next.liked}}));
   })
   .catch(error=>put(id,{...previous,pending:false,error:error instanceof Error?error.message:"Could not save like."}))
   .finally(()=>locks.current.delete(key));
 },[scope,ready,put]);
 const value=useMemo(()=>({entries:scoped[scope]||{},ready,scope,seed,load,toggle}),[scoped,scope,ready,seed,load,toggle]);
 return <Context.Provider value={value}>{children}</Context.Provider>;
}
export const useReleaseLikes=()=>useContext(Context);
export function useReleaseLike(id:string,initialLiked?:boolean,initialCount?:number){
 const {entries,ready,seed,load,toggle,scope}=useReleaseLikes();
 const known=typeof initialLiked==="boolean"&&typeof initialCount==="number";
 useEffect(()=>{if(!id||!ready)return;if(known)seed(id,initialLiked!,initialCount!);else load(id);},[id,ready,scope,known,initialLiked,initialCount,seed,load]);
 const initial:LikeState={liked:initialLiked??false,count:initialCount??0,pending:false,error:""};
 const reaction=entries[id]||initial;
 return {...reaction,available:ready&&(known||Boolean(entries[id])),toggle:()=>toggle(id,initial)};
}
