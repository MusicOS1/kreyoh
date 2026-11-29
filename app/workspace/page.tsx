import {redirect} from 'next/navigation';
import {getExperienceIdentity} from '../../lib/experienceIdentity';
import {legacyProjectRoomHref} from '../../lib/workspaceExperience';
// Retired duplicate project-room overview. Existing bookmarks are safe aliases, not another dashboard.
export default async function WorkspacePage(){
 const identity=await getExperienceIdentity();
 redirect(legacyProjectRoomHref(identity.workspaces));
}
