import {after} from 'next/server';
import {sendAndroidPush} from './androidPush';
export async function notifyUser(
  admin: any,
  input: {
    userId: string;
    projectId?: string | null;
    type: string;
    title: string;
    body?: string | null;
    entityType?: string | null;
    entityId?: string | null;
  },
) {
  const { data,error } = await admin.from("notifications").insert({
    user_id: input.userId,
    project_id: input.projectId || null,
    type: input.type,
    title: input.title,
    body: input.body || null,
    entity_type: input.entityType || null,
    entity_id: input.entityId || null,
  }).select('id').single();
  if (error) throw new Error(error.message);
  if(data?.id&&input.type!=='chat_message')after(()=>sendAndroidPush({recipient:input.userId,eventId:data.id}));
}

export async function notifyProjectMembers(
  admin: any,
  input: {
    projectId: string;
    type: string;
    title: string;
    body?: string | null;
    entityType?: string | null;
    entityId?: string | null;
    excludeUserId?: string | null;
  },
) {
  const { data: members, error } = await admin
    .from("project_members")
    .select("user_id")
    .eq("project_id", input.projectId)
    .eq("status", "active");

  if (error) throw new Error(error.message);

  const rows = (members || [])
    .filter((member: any) => member.user_id && member.user_id !== input.excludeUserId)
    .map((member: any) => ({
      user_id: member.user_id,
      project_id: input.projectId,
      type: input.type,
      title: input.title,
      body: input.body || null,
      entity_type: input.entityType || null,
      entity_id: input.entityId || null,
    }));

  if (!rows.length) return;
  const { data:inserted,error: insertError } = await admin.from("notifications").insert(rows).select("id,user_id");
  if (insertError) throw new Error(insertError.message);
  if(inserted?.length&&input.type!=='chat_message')after(async()=>{await Promise.allSettled(inserted.map((row:any)=>sendAndroidPush({recipient:row.user_id,eventId:row.id})));});
}
