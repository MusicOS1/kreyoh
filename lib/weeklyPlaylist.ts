// FACKTS editorial selection — week beginning 28 December 2026. Only published IDs are resolved.
export const weeklyPlaylist={id:"81273fb8-c15f-49da-a908-28c6a034a1a5",name:"The Nairobi Rotation",edition:"28 Dec 2026 – 3 Jan 2027",description:"New releases and catalogue picks from the FACKTS community: hip-hop, rap and dancehall.",trackIds:[
 "b6adb3dd-1b97-4f65-94b8-2b935923993a", // Chimney
 "0005ba5e-92a5-44e4-abee-e7d0644a1333", // Uradi
 "83f98c3d-b42e-45bd-aa5a-2644c5349ff7", // Dunda
 "2e568cd0-8557-4bf0-9bcf-c3e53b709e10", // Made in Kenya
 "0d29f103-e322-4747-81e7-9ccd2e07d345", // Nuh Beg
 "ed66cd88-11ab-4885-a4a2-0e3419b61ee8", // Some Days
 "2a4b4e12-13d1-4ee9-98be-00d89d2141a3", // Zimeripoti
 "b7dfe5de-78bf-409b-b607-400d40eb28ce", // Slide
 "da47502f-4322-48d5-9a2b-8c97cbf981c9", // Stay Fly
 "6cd0ae9e-6b82-42d5-a371-93096a613ae0" // Mahali Tuko
]};
export function resolvePlaylist<T extends {id:string}>(catalogue:T[],ids:readonly string[]):T[]{const byId=new Map(catalogue.map(r=>[r.id,r]));return [...new Set(ids)].flatMap(id=>{const r=byId.get(id);return r?[r]:[];});}
