import 'server-only';
import {cache} from 'react';
import {createClient} from './supabase/server';
// Request-local only. Every new request still verifies with Supabase Auth.
export const verifiedSession=cache(async()=>{const supabase=await createClient();const result=await supabase.auth.getUser();return {supabase,...result};});
