// This endpoint is public; only its explicit Billboard action allowlist is accepted.
export async function billboardInteraction(input:Record<string,unknown>):Promise<{ok:boolean;error?:string;count?:number;selected?:boolean}>{
 const response=await fetch("/api/billboard/engagement",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input),signal:AbortSignal.timeout(15000)});
 const result=await response.json();
 if(!response.ok||!result.ok)throw Error(result.error||"Could not save. Please retry.");
 return result;
}
