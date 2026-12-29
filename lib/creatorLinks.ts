type Creator={id:string;stage_name?:string|null;nickname?:string|null;public_slug?:string|null};
export function creatorNameSlug(name:string){
 return name.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,70).replace(/-+$/g,"")||"creator";
}
// Preserve existing public handles; give older profiles a collision-safe readable handle.
export function creatorSlugs(rows:Creator[]){
 const used=new Set(rows.flatMap(r=>r.public_slug?[r.public_slug.toLowerCase()]:[]));
 const result=new Map<string,string>();
 for(const r of [...rows].sort((a,b)=>a.id.localeCompare(b.id))){
  if(r.public_slug){result.set(r.id,r.public_slug);continue;}
  const base=creatorNameSlug(r.stage_name?.trim()||r.nickname?.trim()||"creator");
  let slug=base,index=2;
  if(used.has(slug))slug=base+"-"+r.id.slice(0,8);
  while(used.has(slug))slug=base+"-"+r.id.slice(0,8)+"-"+index++;
  used.add(slug);result.set(r.id,slug);
 }
 return result;
}
