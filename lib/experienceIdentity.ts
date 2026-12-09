import { cache } from 'react';
import {professionalIdentityTypes} from './professionalIdentity';
import { getWorkspace } from './workspace';
import { isControlRoomUser } from './controlRoom';
import { workspaceOptions, type HeaderIdentity } from './workspaceExperience';
export const getExperienceIdentity = cache(async () => {
  const workspace = await getWorkspace();
  const [adminAccess,professions,notificationResult,messageResult]=await Promise.all([
    isControlRoomUser(workspace.user.id),
    professionalIdentityTypes(workspace.admin,workspace.user.id,workspace.profile?.creator_types),
    workspace.admin.from("notifications").select("id",{head:true,count:"exact"}).eq("user_id",workspace.user.id).neq("type","chat_message").is("read_at",null),
    workspace.admin.from("member_messages").select("id",{head:true,count:"exact"}).eq("recipient_id",workspace.user.id).is("read_at",null),
  ]);
  const assigned = [
    ...new Set([
      ...workspace.roles,
      ...workspace.memberships.flatMap((item) => item.roles),
    ]),
  ];
  const options = workspaceOptions(
    professions,
    assigned,
    adminAccess,
  );
  const {count,error}=notificationResult;
  const identity: HeaderIdentity = {
    id: workspace.user.id,
    name:
      workspace.profile?.stage_name ||
      workspace.profile?.nickname ||
      workspace.profile?.full_name ||
      'Member',
    avatar: workspace.profile?.avatar_url || null,
    creator: options.some((item) => !['listener', 'admin'].includes(item.kind)),
    workspaces: options,
    unread: (error?0:count||0)+(messageResult.error?0:messageResult.count||0),
  };
  return identity;
});
