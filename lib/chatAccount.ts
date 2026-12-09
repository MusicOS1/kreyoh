import 'server-only';
import {cache} from 'react';
import {verifiedSession} from './verifiedSession';
import {createAdminClient} from './supabase/admin';
import {isTransientAuthError} from './authFailure';
import {redirect} from 'next/navigation';
export const getChatAccount=cache(async()=>{
 const {supabase,data:{user},error}=await verifiedSession();
 if(isTransientAuthError(error))throw Error('Connection interrupted. Retry without signing out.');
 if(error||!user)redirect('/login?next=/messages');
 const admin=createAdminClient();
 const {data:profile,error:profileError}=await admin.from('profiles').select('id,account_status').eq('id',user.id).maybeSingle();
 if(profileError)throw Error('Could not load your messaging account.');
 return {supabase,user,admin,profile};
});
export async function requireChatAccount(){
 const account=await getChatAccount();
 if(!account.user.email_confirmed_at||account.profile?.account_status!=='active')throw Error('Confirm your email and check your account status before messaging.');
 return account;
}
