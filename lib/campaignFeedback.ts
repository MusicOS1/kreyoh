export const FEEDBACK_SUBJECT="Help us improve your FACKTS Music experience";
export const FEEDBACK_BODY="Hey,\n\nWe would like to understand your experience using FACKTS Music, including what works, what does not, and what makes it difficult to use.\n\nPlease share your feedback through this optional questionnaire. Your participation is voluntary and will not affect your account or access to the platform. We will use responses to identify service improvements.\n\nThank you for your time.";
export const FEEDBACK_BUTTON="Complete the survey";
export function feedbackFormLink(value:string){try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password&&((u.hostname==="docs.google.com"&&u.pathname.startsWith("/forms/"))||(u.hostname==="forms.gle"&&u.pathname.length>1))?u.href:"";}catch{return "";}}
export const feedbackCopyMatches=(subject:string,body:string,buttonLabel:string)=>subject===FEEDBACK_SUBJECT&&body===FEEDBACK_BODY&&buttonLabel===FEEDBACK_BUTTON;
