"use client";
import {useState} from "react";
import CampaignComposer from "./CampaignComposer";
import CorrespondenceComposer from "./CorrespondenceComposer";
type Props=Parameters<typeof CampaignComposer>[0];
export default function CommunicationComposer(props:Props){const [mode,setMode]=useState<"campaign"|"individual">("campaign");return <><section className="control-panel"><div className="control-picker"><button type="button" aria-pressed={mode==="campaign"} onClick={()=>setMode("campaign")}>Member campaigns</button><button type="button" aria-pressed={mode==="individual"} onClick={()=>setMode("individual")}>Individual email</button></div></section><div hidden={mode!=="campaign"}><CampaignComposer {...props}/></div><div hidden={mode!=="individual"}><CorrespondenceComposer enabled={props.enabled} testEnabled={props.testEnabled}/></div></>;}
