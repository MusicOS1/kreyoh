import {assertProductionOrigin,productionJson} from "../../../../../lib/productionAccess";
import {prepareAdminCoverReplacement,finishAdminCoverReplacement} from "../../../../admin/(control)/releases/coverActions";
export const runtime="nodejs";
export const maxDuration=60;
const headers={"Cache-Control":"private, no-store"};
// Each existing operation independently checks the music-admin grant, target,
 // rights confirmation, authorised attempt and current release state.
export async function POST(request:Request){
 try{
  assertProductionOrigin(request);
  const body=await productionJson(request,12000);
  if(body?.action==="prepare"){
   const fd=new FormData();
   for(const field of ["release_id","reason","file_name","file_size","rights"]){
    if(typeof body[field]!=="string")throw Error("Invalid artwork request.");
    fd.set(field,body[field]);
   }
   const result=await prepareAdminCoverReplacement(fd);
   return Response.json(result,{status:result.ok?200:400,headers});
  }
  if(body?.action==="finish"&&typeof body.release_id==="string"&&typeof body.attempt_id==="string"){
   const result=await finishAdminCoverReplacement(body.release_id,body.attempt_id);
   return Response.json(result,{status:result.ok?200:400,headers});
  }
  return Response.json({ok:false,error:"Invalid artwork request."},{status:400,headers});
 }catch(error){console.warn("admin-cover-save-request",error instanceof Error?error.name:"unknown");return Response.json({ok:false,error:"Artwork request could not be completed. Retry saving or sign in again."},{status:400,headers});}
}
