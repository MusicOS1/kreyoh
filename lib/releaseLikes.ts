export type LikeState={liked:boolean;count:number;pending:boolean;error:string;changed?:boolean};
export function optimisticLike(previous:LikeState):LikeState{
 return {liked:!previous.liked,count:Math.max(0,previous.count+(previous.liked?-1:1)),pending:true,error:"",changed:true};
}
export function confirmedLike(optimistic:LikeState,result:{selected?:boolean;count?:number}):LikeState{
 return {liked:result.selected??optimistic.liked,count:typeof result.count==="number"?Math.max(0,result.count):optimistic.count,pending:false,error:"",changed:true};
}
