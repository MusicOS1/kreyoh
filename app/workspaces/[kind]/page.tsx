import { notFound,redirect } from 'next/navigation';
import WorkspaceDashboard from '../../../components/ecosystem/WorkspaceDashboard';
import {getExperienceIdentity} from '../../../lib/experienceIdentity';
import { workspaceConfig,legacyProjectRoomHref } from '../../../lib/workspaceExperience';
export default async function WorkspacePage({
  params, searchParams,
}: {
  params: Promise<{ kind: string }>;
  searchParams: Promise<{ period?: string; insights?: string }>;
}) {
  const config = workspaceConfig((await params).kind);
  const query=await searchParams;
  const requested=query.period;
  const insightDays:7|30|90=requested==="7"?7:requested==="90"?90:30;
  if (!config || ['listener', 'admin'].includes(config.kind)) notFound();
  if(config.kind==='coordinator'){
    const identity=await getExperienceIdentity();
    if(!identity.workspaces.some(item=>item.kind==='coordinator'||item.kind==='artist'))notFound();
    redirect(legacyProjectRoomHref(identity.workspaces));
  }
  return <WorkspaceDashboard kind={config.kind} insightDays={insightDays} insightsOpen={query.insights==='1'} />;
}
