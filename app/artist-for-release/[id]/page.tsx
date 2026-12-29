import {notFound,redirect} from "next/navigation";
import {createAdminClient} from "../../../lib/supabase/admin";
import {publicReleaseProfiles} from "../../../lib/publicReleaseProfiles";
import {artistCreditHref} from "../../../lib/artistNavigation";
import {uuidPattern} from "../../../lib/community";

export const dynamic="force-dynamic";
// Resolve only published releases; never identify a performer by the uploading account alone.
// This is an App Router navigation, so the root listening provider remains mounted.
export default async function ReleaseArtist({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 if(!uuidPattern.test(id))notFound();
 const {data:release,error}=await createAdminClient().from("music_weekly_chart").select("*").eq("id",id).maybeSingle();
 if(error||!release)notFound();
 const profiles=await publicReleaseProfiles([release]);
 redirect(profiles.get(id)?.primary?.href||artistCreditHref(release.artist_name));
}
