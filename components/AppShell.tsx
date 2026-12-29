import {getWorkspace} from '../lib/workspace';
import EcosystemShell from './ecosystem/EcosystemShell';
import AppExperienceEnhancer from './AppExperienceEnhancer';
import TrackReplacementEnhancer from './TrackReplacementEnhancer';
import SupportTransparencyEnhancer from './SupportTransparencyEnhancer';
import WorkspaceBackLink from './WorkspaceBackLink';
export default async function AppShell({children,personal=false}:{children:React.ReactNode;personal?:boolean}){
 const {roles}=await getWorkspace();
 const canReplaceTracks=roles.some(role=>['Super Admin','Admin','Project Lead','A&R'].includes(role));
 return <><AppExperienceEnhancer/><TrackReplacementEnhancer enabled={canReplaceTracks}/><SupportTransparencyEnhancer roles={roles}/><EcosystemShell personal={personal}><WorkspaceBackLink/>{children}</EcosystemShell></>;
}
