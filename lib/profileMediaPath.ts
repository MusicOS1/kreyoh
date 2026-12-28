const uuid="[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
export const profileMediaId=new RegExp("^"+uuid+"$","i");
export const profileMediaFile=new RegExp("^"+uuid+"\\.jpg$","i");
export function profileMediaPath(id:string,file:string){return "/api/profile-media/"+id+"/"+file;}
export const isManagedProfileMedia=(value:string)=>new RegExp("^/api/profile-media/"+uuid+"/"+uuid+"\\.jpg$","i").test(value);
export function isProfileImageUrl(value:string){return isManagedProfileMedia(value)||/^https?:\/\//i.test(value);}
