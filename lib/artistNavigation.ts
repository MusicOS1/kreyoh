/** Keep profile links internal, and resolve unhydrated credits against published releases on click. */
export function artistCreditHref(name:string){
 return "/creators?q="+encodeURIComponent(name.trim());
}
export function releaseArtistHref(id:string,verifiedHref?:string){
 return verifiedHref&&/^\/creators\/[^/?#]+$/.test(verifiedHref)?verifiedHref:"/artist-for-release/"+encodeURIComponent(id);
}
