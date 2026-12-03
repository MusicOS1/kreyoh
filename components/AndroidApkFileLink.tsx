"use client";
import {DownloadIcon} from "./Icons";
import {markAndroidDownloadRequested} from "./useAndroidDownloadVisibility";
export default function AndroidApkFileLink({href,className}:{href:string;className?:string}){
  return <a className={className} href={href} onClick={markAndroidDownloadRequested}><DownloadIcon size={18}/> Download Android App (1.85 MB)</a>;
}
