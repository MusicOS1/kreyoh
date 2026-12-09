import test from "node:test";import assert from "node:assert/strict";import{readFileSync}from"node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("external credits are separate identities and include private contact controls",()=>{
 const ui=read("components/TrackCreditsEditor.tsx"),actions=read("app/splits/actions.ts");
 assert.match(ui,/External contributor/);assert.match(ui,/Registered artist outside project/);assert.match(ui,/Private contact/);
 assert.match(actions,/from\("external_track_credits"\)/);assert.match(actions,/project\.id!==projectId/);assert.match(actions,/evidence\.length<10/);
 assert.match(read("app/splits/page.tsx"),/canEditCredits\?"id,profile_id,credited_name,contribution_role,approved,contact,evidence_reference"/);
});
test("external ownership shares use same allocation RPC and documented acceptance",()=>{
 const migration=read("supabase/migrations/20261128152553_external_track_credits_and_split_consent.sql");
 assert.match(migration,/split_one_identity/);assert.match(migration,/split_external_confirmation_evidence/);
 assert.match(migration,/confirm_external/);assert.match(migration,/v_total<>100/);assert.match(migration,/revoke all on public.external_track_credits from public,anon,authenticated/);
 assert.match(read("components/SplitPlanEditor.tsx"),/external_credit_id:row.contributor_id.slice\(9\)/);
});
