import "server-only";
import {hasControlRoomPermission} from "./controlRoom";
import {createAdminClient} from "./supabase/admin";

export async function canEditCover(actor:string|undefined,id:string){
 if(!actor)return false;
 const {data}=await createAdminClient().from('profiles').select('account_status').eq('id',actor).maybeSingle();
 return data?.account_status==='active' && (actor===id || await hasControlRoomPermission(actor,'people'));
}
export async function artistCover(id:string){
 return createAdminClient().from('artist_covers').select('version,image_id,x,y').eq('id',id).maybeSingle();
}
