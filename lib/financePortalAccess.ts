import {verifiedSession} from "./verifiedSession";
import {getControlRoomPermissions} from "./controlRoom";

// A finance appointment is a scoped platform permission, never inferred from
// membership in Third Culture or a separate music production project.
export async function getFinancePortalAccess(){
 const {data:{user},error}=await verifiedSession();
 if(error||!user)return {user:null,authorised:false,superAdmin:false};
 const permissions=await getControlRoomPermissions(user.id);
 return {user,authorised:permissions.includes("finance")||permissions.includes("all"),
   superAdmin:permissions.includes("all")};
}
