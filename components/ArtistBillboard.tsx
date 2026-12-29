import Link from "next/link";
import type {BillboardArtist,BillboardRelease} from "../lib/billboardArtists";
import {artistCreditHref,releaseArtistHref} from "../lib/artistNavigation";
import {releasePath} from "../lib/releaseLinks";

const number=(value:number|null|undefined)=>value==null?"—":value.toLocaleString("en-KE");
const artistHref=(artist:BillboardArtist)=>artist.href||artistCreditHref(artist.name);
function Portrait({artist,hero=false}:{artist:BillboardArtist;hero?:boolean}){
 return artist.image?<img src={artist.image} alt="" loading={hero?"eager":"lazy"} decoding="async"/>:
 <span className="fc-artist-initials" aria-hidden="true">{artist.name.split(/\s+/).slice(0,2).map(word=>word[0]).join("").toUpperCase()}</span>;
}
export default function ArtistBillboard({artists}:{artists:BillboardArtist[]}){
 const leader=artists[0];
 return <section className="fc-dual-panel fc-artists-panel" aria-labelledby="fc-artist-heading">
  <header className="fc-editorial-hero fc-artist-hero">
   {leader&&<div className="fc-hero-picture"><Portrait artist={leader} hero/></div>}
   <div className="fc-editorial-copy"><span>FACKTS MUSIC</span><h2 id="fc-artist-heading">ARTIST <em>10</em></h2>
    {leader?<Link prefetch={false} href={artistHref(leader)}>{leader.name}</Link>:<p>No ranked artists yet</p>}</div>
   {leader&&<span className="fc-hero-rank" aria-label="Number one">01</span>}
  </header>
  <div className="fc-artist-table">
   <div className="fc-artist-row fc-artist-label"><span>Rank</span><span>Artist</span><span>Plays</span><span>Tracks</span></div>
   {artists.slice(0,10).map((artist,index)=><Link className="fc-artist-row fc-artist-row-link" href={artistHref(artist)} prefetch={false} key={artist.key}>
    <strong className="fc-compact-rank">{String(index+1).padStart(2,"0")}</strong>
    <div className="fc-artist-link">
     <div className="fc-artist-photo"><Portrait artist={artist}/></div>
     <div><strong>{artist.name}</strong><small>{number(artist.votes)} weekly votes{!artist.href?" · Published credit":""}</small></div>
    </div>
    <span className="fc-artist-metric">{number(artist.plays)}</span><span className="fc-artist-metric">{artist.tracks}</span>
   </Link>)}
   {!leader&&<p className="fc-no-results">Artists will appear when public tracks are available.</p>}
  </div>
  <p className="fc-compact-method">Qualified lifetime plays across credited tracks; weekly track votes break ties. Unlinked credits use their published artist names.</p>
 </section>;
}
type RecordRow={key:string;name:string;subtitle?:string;artistHref?:string;value:number;href:string;image?:string|null};
function RecordChart({title,rows,unit}:{title:string;rows:RecordRow[];unit:string}){
 const max=Math.max(1,...rows.map(row=>row.value));
 return <section className="fc-record-card"><h3>{title}</h3><span className="fc-record-unit">{unit}</span>
  {!rows.length?<p className="fc-no-results">No verified data yet.</p>:rows.slice(0,5).map(row=><div key={row.key} className="fc-record-row">
   <div className="fc-record-label"><div>{row.image&&<img src={row.image} alt="" loading="lazy" decoding="async"/>}<span><Link href={row.href} prefetch={false}><strong>{row.name}</strong></Link>{row.subtitle&&<small><Link href={row.artistHref||artistCreditHref(row.subtitle)} prefetch={false}>{row.subtitle}</Link></small>}</span></div><strong>{number(row.value)}</strong></div>
   <div className="fc-record-bar" aria-hidden="true"><span style={{width:(row.value/max*100)+"%"}}/></div>
  </div>)}
 </section>;
}
export function BillboardRecords({artists,releases}:{artists:BillboardArtist[];releases:BillboardRelease[]}){
 const artistRows=artists.flatMap(a=>a.plays==null?[]:[{key:a.key,name:a.name,value:a.plays,href:artistHref(a),image:a.image}]);
 const trackRows=releases.flatMap(r=>r.plays==null?[]:[{key:r.id,name:r.title,subtitle:r.artist_name,artistHref:releaseArtistHref(r.id),value:r.plays,href:releasePath(r),image:r.has_cover?"/api/releases/"+encodeURIComponent(r.id)+"/media?kind=cover":null}]).sort((a,b)=>b.value-a.value);
 const catalogueRows=artists.map(a=>({key:a.key,name:a.name,value:a.tracks,href:artistHref(a),image:a.image})).sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name));
 return <section className="fc-records" aria-labelledby="fc-records-heading">
  <header><h2 id="fc-records-heading">Chart records</h2><p>All-time figures for currently published music.</p></header>
  <div className="fc-record-grid">
   <RecordChart title="Most played artists" rows={artistRows} unit="Qualified lifetime plays"/>
   <RecordChart title="Most played tracks" rows={trackRows} unit="Qualified lifetime plays"/>
   <RecordChart title="Most published tracks" rows={catalogueRows} unit="Public tracks"/>
  </div>
  <p className="fc-compact-method">Official historical positions, peak ranks and weeks at No. 1 are not available yet. We only display recorded statistics.</p>
 </section>;
}
