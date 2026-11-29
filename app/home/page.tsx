import {redirect} from 'next/navigation';
import {getExperienceIdentity} from '../../lib/experienceIdentity';
import {personalWorkspace} from '../../lib/workspaceExperience';
export default async function PlatformHomePage(){
 const identity=await getExperienceIdentity();
 redirect(personalWorkspace(identity.workspaces).href);
}
