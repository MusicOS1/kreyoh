export type LyricLine = { time: number; text: string };

// Standard LRC timestamps, including multiple timestamps on one line and global offset.
export function parseLrc(source: string): LyricLine[] {
 if (source.length > 32768) return [];
 const offsetMs = Number(source.match(/^\s*\[offset:([+-]?\d+)\]/im)?.[1] || 0);
 const offset=Number.isFinite(offsetMs)?offsetMs/1000:0;
 const lines: LyricLine[] = [];
 for (const row of source.split(/\r?\n/)) {
  const tags = Array.from(row.matchAll(/\[(\d{1,3}):([0-5]\d)(?:[.:](\d{1,3}))?\]/g));
  if (!tags.length || !/^\s*\[\d/.test(row)) continue;
  const text = row.slice((tags.at(-1)!.index ?? 0) + tags.at(-1)![0].length).trim();
  for (const tag of tags) {
   const seconds = Number(tag[1]) * 60 + Number(tag[2]) + Number("0." + (tag[3] || "0"));
   lines.push({time: Math.max(0, seconds + offset), text});
  }
 }
 return lines.sort((a,b)=>a.time-b.time).slice(0,2000);
}

// Last line at or before the real audio clock; no independent timer.
export function activeLyricIndex(lines: readonly LyricLine[], position: number): number {
 if (!Number.isFinite(position)) return -1;
 let low=0, high=lines.length;
 while(low<high){const mid=(low+high)>>>1;if(lines[mid].time<=position)low=mid+1;else high=mid;}
 return low-1;
}

const cache = new Map<string,{expires:number;lines:LyricLine[]}>();
const pending = new Map<string,Promise<LyricLine[]>>();
export async function loadLyrics(id:string):Promise<LyricLine[]> {
 const hit=cache.get(id);
 if(hit && hit.expires>Date.now())return hit.lines;
 const existing=pending.get(id);if(existing)return existing;
 const request=(async()=>{
  const response=await fetch(`/api/releases/${encodeURIComponent(id)}/lyrics`,{cache:"no-store"});
  if(!response.ok)throw Error("Lyrics could not be loaded.");
  const result=await response.json();
  if(!Array.isArray(result.lines)||!result.lines.every((line:LyricLine)=>line&&typeof line.text==="string"&&Number.isFinite(line.time)&&line.time>=0))throw Error("Invalid lyrics.");
  const lines=(result.lines as LyricLine[]).sort((a,b)=>a.time-b.time);
  cache.delete(id);
  cache.set(id,{lines,expires:Date.now()+(lines.length?300000:60000)});
  while(cache.size>40)cache.delete(cache.keys().next().value!);
  return lines;
 })();
 pending.set(id,request);
 try{return await request;}finally{pending.delete(id);}
}
