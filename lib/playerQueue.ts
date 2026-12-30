export type RepeatMode = 'off' | 'all' | 'one';
export function nextPlaybackIndex(count:number,current:number,shuffle:boolean,repeat:RepeatMode,played:number[],ended:boolean,random=Math.random()):number|null {
 if(count<1)return null;
 if(ended&&repeat==='one')return current;
 if(!shuffle){if(current+1<count)return current+1;return !ended||repeat==='all'?0:null;}
 const available=Array.from({length:count},(_,i)=>i).filter(i=>i!==current&&!played.includes(i));
 if(available.length)return available[Math.min(available.length-1,Math.floor(random*available.length))];
 if(ended&&repeat==='off')return null;
 const fresh=Array.from({length:count},(_,i)=>i).filter(i=>i!==current);
 return fresh.length?fresh[Math.min(fresh.length-1,Math.floor(random*fresh.length))]:0;
}

export function moveQueueTrack<T>(items:T[],from:number,to:number):T[]{
 if(from<0||from>=items.length||to<0||to>=items.length||from===to)return items;
 const next=[...items];const [item]=next.splice(from,1);next.splice(to,0,item);return next;
}

// Materialize the shuffled order so the displayed Up next list is the actual order.
export function shuffleUpcoming<T>(items:T[],current:number,random=Math.random):T[]{
 const next=[...items];
 for(let i=next.length-1;i>current+1;i--){
  const j=current+1+Math.floor(random()*(i-current));
  [next[i],next[j]]=[next[j],next[i]];
 }
 return next;
}

// Shuffle a collection from a chosen first song, preserving every distinct item once.
export function shuffleFrom<T extends {id:string}>(items:T[],firstId:string|undefined,random=Math.random):T[]{
 const unique=[...new Map(items.map(item=>[item.id,item])).values()];
 const selected=unique.find(item=>item.id===firstId);
 return selected?shuffleUpcoming([selected,...unique.filter(item=>item.id!==firstId)],0,random):unique;
}
