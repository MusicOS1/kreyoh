// Browser-only preparation. Never crop, upscale, or modify a file that already fits.
export const COVER_UPLOAD_BYTES=10*1024*1024;
export const COVER_SOURCE_BYTES=80*1024*1024;
const types:Record<string,string>={jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp"};
export const coverFileType=(name:string)=>types[name.split(".").pop()?.toLowerCase()||""];
export const coverSizeLabel=(size:number)=>(size/1024/1024).toFixed(2)+" MB";
export function coverDimensions(width:number,height:number,maxSide:number){
 const scale=Math.min(1,maxSide/Math.max(width,height));return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
}
async function decode(file:File){
 if(typeof createImageBitmap==="function"){
  try{const bitmap=await createImageBitmap(file);return {image:bitmap,width:bitmap.width,height:bitmap.height,close:()=>bitmap.close()};}catch{/* Try browser image decoder. */}
 }
 const url=URL.createObjectURL(file);
 try{const image=new Image();image.src=url;await image.decode();return {image,width:image.naturalWidth,height:image.naturalHeight,close:()=>URL.revokeObjectURL(url)};}
 catch{URL.revokeObjectURL(url);throw Error("This image could not be opened. Export a valid JPG, PNG or WebP and try again.");}
}
export async function prepareCoverArtwork(file:File):Promise<File>{
 const type=coverFileType(file.name);
 if(!type)throw Error("Unsupported artwork format. Choose JPG, PNG or WebP.");
 if(file.size<1)throw Error("The selected image is empty.");
 if(file.size<=COVER_UPLOAD_BYTES)return file;
 if(file.size>COVER_SOURCE_BYTES)throw Error("The image is "+coverSizeLabel(file.size)+". Export a copy below 80 MB so this device can process it safely.");
 const decoded=await decode(file);
 const canvas=document.createElement("canvas");
 try{
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("This browser cannot resize artwork. Try a smaller exported copy.");
  if(!decoded.width||!decoded.height)throw Error("The image dimensions are invalid.");
  for(const maxSide of [3000,2400,1800,1200]){
   const {width,height}=coverDimensions(decoded.width,decoded.height,maxSide);canvas.width=width;canvas.height=height;
   ctx.drawImage(decoded.image,0,0,width,height);
   // Prefer WebP; preserve transparency even for PNG covers. Some browsers
   // fall back to PNG automatically, so inspect the resulting MIME type.
   const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/webp",0.92));
   if(blob&&blob.size>0&&blob.size<=COVER_UPLOAD_BYTES&&["image/webp","image/png","image/jpeg"].includes(blob.type)){
    const ext=blob.type==="image/webp"?"webp":blob.type==="image/png"?"png":"jpg";
    return new File([blob],file.name.replace(/\.[^.]+$/,"")+"."+ext,{type:blob.type,lastModified:file.lastModified});
   }
  }
  throw Error("Could not reduce this image below 10 MB. Export a smaller JPG, PNG or WebP copy.");
 }finally{decoded.close();canvas.width=0;canvas.height=0;}
}
