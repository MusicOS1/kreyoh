"use client";
import {useState} from "react";
import SplitPanel from "./SplitPanel";
import TrackCreditsEditor from "./TrackCreditsEditor";
export default function TrackRightsPanel({projectId,track,userId,canManage,canEditCredits,members,directory,initial,initialCredits,initialExternal}:{projectId:string;track:any;userId:string;canManage:boolean;canEditCredits:boolean;members:any[];directory:any[];initial:any;initialCredits:any[];initialExternal:any[]}){
 const [external,setExternal]=useState(initialExternal);
 return <><SplitPanel projectId={projectId} track={track} userId={userId} canManage={canManage} members={members} external={external} initial={initial}/><TrackCreditsEditor projectId={projectId} trackId={track.id} canManage={canEditCredits} members={members} directory={directory} initial={initialCredits} external={external} onExternal={setExternal}/></>;
}
