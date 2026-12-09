"use client";
import {DownloadIcon} from "./Icons";
import {markAndroidDownloadRequested} from "./useAndroidDownloadVisibility";
export default function AndroidApkFileLink({href,className,size=1849371}:{href:string;className?:string;size?:number}){
  return <a className={className} href={href} onClick={markAndroidDownloadRequested}><DownloadIcon size={18}/> Download Android App ({(size/1000000).toFixed(2)} MB)</a>;
}
