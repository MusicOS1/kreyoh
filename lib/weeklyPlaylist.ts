// Biweekly FACKTS editorial rotation. All dates and boundaries are Nairobi time.
export const ROTATION_DAYS=14;
export const ROTATION_SIZE=30;
const DAY=86_400_000;
const EAT=3*3_600_000;
const ANCHOR=Date.UTC(2026,11,28)-EAT;
export type RotationTrack={id:string;artist_name:string;release_at:string;created_at?:string|null};
export type PlaylistEdition={id:string;start:string;edition:string;name:string;description:string;trackIds:string[]};
export function rotationStart(now=Date.now()):string{
 const period=Math.max(0,Math.floor((now-ANCHOR)/(ROTATION_DAYS*DAY)));
 return new Date(ANCHOR+period*ROTATION_DAYS*DAY+EAT).toISOString().slice(0,10);
}
export function rotationBoundary(start:string):number{return Date.parse(start+"T00:00:00+03:00");}
export function previousRotation(start:string):string|null{
 const time=rotationBoundary(start)-ROTATION_DAYS*DAY;
 return time<ANCHOR?null:rotationStart(time);
}
const format=(ms:number)=>new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"Africa/Nairobi"}).format(ms);
function hash(text:string){let v=2166136261;for(let i=0;i<text.length;i++)v=Math.imul(v^text.charCodeAt(i),16777619);return v>>>0;}
function ordered<T extends {id:string}>(items:T[],seed:string):T[]{return [...items].sort((a,b)=>hash(seed+":"+a.id)-hash(seed+":"+b.id)||a.id.localeCompare(b.id));}
export function editionName(start:string){const t=rotationBoundary(start);return format(t)+" – "+format(t+(ROTATION_DAYS-1)*DAY);}
export function editionId(start:string){return "91bf4714-cfa1-4d33-bd80-"+start.replaceAll("-","")+"0000";}
export function makeRotation(catalogue:RotationTrack[],start:string,previousIds:readonly string[]=[]):PlaylistEdition{
 const boundary=rotationBoundary(start),previous=new Set(previousIds);
 const source=[...new Map(catalogue.filter(r=>{
  const released=Date.parse(r.release_at),created=r.created_at?Date.parse(r.created_at):released;
  return Number.isFinite(released)&&released<=boundary&&(!Number.isFinite(created)||created<=boundary);
 }).map(r=>[r.id,r])).values()];
 const picked:RotationTrack[]=[],used=new Set<string>();
 const artist=(r:RotationTrack)=>r.artist_name.trim().toLocaleLowerCase("en")||"unknown";
 const counts=new Map<string,number>();
 function add(r:RotationTrack){if(!used.has(r.id)&&picked.length<ROTATION_SIZE){picked.push(r);used.add(r.id);const key=artist(r);counts.set(key,(counts.get(key)||0)+1);}}
 // Give the newest available releases a small featured allocation, then rotate artists fairly.
 const fresh=ordered(source.filter(r=>Date.parse(r.release_at)>=boundary-ROTATION_DAYS*DAY&&!previous.has(r.id)),start+":fresh");
 for(const r of fresh){if(picked.length>=6)break;if(!counts.has(artist(r)))add(r);}
 function fill(pool:RotationTrack[]){
  const groups=new Map<string,RotationTrack[]>();
  for(const r of ordered(pool,start+":tracks").sort((a,b)=>Number(previous.has(a.id))-Number(previous.has(b.id)))){if(used.has(r.id))continue;const key=artist(r);groups.set(key,[...(groups.get(key)||[]),r]);}
  while(picked.length<ROTATION_SIZE&&groups.size){
   const keys=[...groups.keys()].sort((a,b)=>(counts.get(a)||0)-(counts.get(b)||0)||hash(start+":"+a)-hash(start+":"+b)||a.localeCompare(b));
   const key=keys[0],songs=groups.get(key)!;add(songs.shift()!);if(!songs.length)groups.delete(key);
  }
 }
 fill(source);
 return {id:editionId(start),start,edition:editionName(start),name:"The Nairobi Rotation",description:"Up to 30 tracks from the FACKTS catalogue, refreshed every two weeks. Discover new releases and revisit independent favourites.",trackIds:picked.map(r=>r.id)};
}
export function resolvePlaylist<T extends {id:string}>(catalogue:T[],ids:readonly string[]):T[]{const byId=new Map(catalogue.map(r=>[r.id,r]));return [...new Set(ids)].flatMap(id=>{const r=byId.get(id);return r?[r]:[];});}
