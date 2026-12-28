import "server-only";
import {revalidatePath} from "next/cache";
export function refreshManagedProfile(id:string,slug?:string|null){
 for(const path of ["/admin/users",`/admin/users/${id}`,"/creators",`/creators/${id}`,...(slug?[`/creators/${slug}`]:[]),"/listen","/fan","/people",`/people/${id}`,"/settings","/workspace"])revalidatePath(path);
}
