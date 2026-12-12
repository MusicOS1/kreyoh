import {notFound} from 'next/navigation';
import AppShell from '../../../../components/AppShell';
import ArtistCover from '../../../../components/ArtistCover';
import {viewer,uuidPattern} from '../../../../lib/community';
import {artistCover,canEditCover} from '../../../../lib/artistCover';
import {createAdminClient} from '../../../../lib/supabase/admin';
import {creatorDisplayName} from '../../../../lib/profileIdentity';

export default async function ManageArtistProfile({params,searchParams}:{
  params:Promise<{kind:string}>,searchParams:Promise<{artist?:string}>
}){
  const user=await viewer();
  if(!user||(await params).kind!=='artist')notFound();
  const id=(await searchParams).artist??user.id;
  if(typeof id!=='string'||!uuidPattern.test(id)||!await canEditCover(user.id,id))notFound();
  const {data:p}=await createAdminClient().from('profiles')
    .select('stage_name,nickname,public_slug,avatar_url,hero_image_url,creator_types,profile_visibility,location,skills_genres')
    .eq('id',id).eq('account_status','active').maybeSingle();
  if(!p?.creator_types?.includes('Artist'))notFound();
  const cover=await artistCover(id);
  return <AppShell><main className="content">
    <a href={id===user.id?'/workspaces/artist':'/admin/users'}>← {id===user.id?'My Workspace':'Users'}</a>
    <h2>Manage Artist Profile</h2>
    {p.profile_visibility!=='public'?<p>This profile is private. Cover editing is available for public profiles.</p>:
      cover.error?<p role="alert">Could not load the cover. Refresh to try again.</p>:<>
      <ArtistCover key={id} id={id} name={creatorDisplayName(p)} avatar={p.avatar_url} legacy={p.hero_image_url}
        initial={cover.data} editable following={false} details={[p.location,...(p.skills_genres||[]).slice(0,2)].filter(Boolean).join(' · ')}/>
      <a href={'/creators/'+encodeURIComponent(p.public_slug||id)}>View Public Profile ↗</a>
    </>}
    {id===user.id&&<p><a href="/settings">Edit profile details and photo</a></p>}
  </main></AppShell>;
}
