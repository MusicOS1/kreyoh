// Shared by the Control Room preview and Resend delivery. No secrets or client dependencies.
const origin = "https://music.facktsafrica.co.ke";
const escape = (value: string) => value.replace(/[&<>"']/g, char => (({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"} as Record<string,string>)[char] || char));
export function safeCampaignLink(value: string) {
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password ? url.href : ""; } catch { return ""; }
}
export function campaignButtonLabel(category: string) {
  return (category === "survey" || category === "feedback") ? "Take the survey" : category === "marketing" ? "Explore more" : "Read more";
}
export type EmailFormat = "minimal" | "branded";
export const isEmailFormat=(value:unknown):value is EmailFormat=>value==="minimal"||value==="branded";
type TemplateInput = { subject: string; body: string; category: string; link?: string; unsubscribe?: string; buttonLabel?: string; format?: EmailFormat };
export function renderCampaignEmail({subject,body,category,link="",unsubscribe="",buttonLabel="",format="branded"}: TemplateInput) {
  const target = safeCampaignLink(link);
  const optOut = safeCampaignLink(unsubscribe);
  const label = escape(buttonLabel.trim() || campaignButtonLabel(category));
  const direct=category==="correspondence";
  const notice=category==="feedback"?"You received this voluntary service feedback invitation because you have a FACKTS Music account.":"You received this email because you opted in to FACKTS Music communications.";
  const footer=direct?"":notice+" "+(optOut?'<a href="'+escape(optOut)+'" style="color:inherit;text-decoration:underline;">Unsubscribe</a>':"Unsubscribe (recipient-specific link)")+".";
  const tag = direct?"BUSINESS CORRESPONDENCE":(category === "survey" || category==="feedback") ? "ARTIST & COMMUNITY FEEDBACK" : category === "marketing" ? "DISCOVER FACKTS MUSIC" : "COMMUNITY UPDATE";
  const copy = body.trim().split(/\r?\n\s*\r?\n/).map(p => '<p style="margin:0 0 18px;font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#292929;overflow-wrap:anywhere;">'+escape(p).replace(/\r?\n/g,"<br>")+'</p>').join("");
  if(format==="minimal") return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(subject)}</title></head><body style="margin:0;padding:24px;background:#fff;font-family:Arial,sans-serif;"><div style="max-width:600px;margin:0 auto;color:#292929;"><p style="margin:0 0 24px;font-size:15px;font-weight:bold;color:#111;">FACKTS <span style="color:#a54100;">MUSIC</span></p>${copy}${target?'<p><a href="'+escape(target)+'" style="color:#185abc;text-decoration:underline;">'+label+'</a></p>':''}<p style="line-height:1.5;margin:24px 0 0;"><strong>FACKTS Music team</strong><br><span style="font-size:13px;color:#a54100;">A FACKTS Africa platform</span><br><span style="font-size:13px;color:#555;">info@facktsafrica.co.ke</span></p>${footer?'<p style="font-size:12px;color:#666;margin-top:24px;">'+footer+'</p>':''}</div></body></html>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escape(subject)}</title></head>
<body style="margin:0;padding:0;background:#eeeeee;-webkit-text-size-adjust:100%;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#eeeeee;"><tr><td align="center" style="padding:20px 12px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:#ffffff;border-collapse:collapse;">
<tr><td bgcolor="#0B0B0B" style="padding:24px;border-bottom:4px solid #FF6A00;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td valign="middle" style="padding-right:12px;"><img src="${origin}/branding/fackts-music-logo.png" width="48" height="48" alt="" style="display:block;border:0;"></td><td valign="middle" style="font-family:Arial,sans-serif;color:#ffffff;"><strong style="font-size:22px;letter-spacing:0.5px;">FACKTS <span style="color:#FF6A00;">MUSIC</span></strong><br><span style="font-size:12px;color:#d4d4d4;">A FACKTS Africa platform</span></td></tr></table></td></tr>
<tr><td bgcolor="#FFFFFF" style="padding:32px 24px 24px;font-family:Arial,sans-serif;"><p style="font-size:11px;font-weight:bold;letter-spacing:1.4px;color:#a54100;margin:0 0 14px;">${tag}</p><h1 style="font-size:28px;line-height:1.2;color:#0B0B0B;letter-spacing:-0.5px;margin:0 0 22px;overflow-wrap:anywhere;">${escape(subject)}</h1>${copy}
${target ? '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px;"><tr><td bgcolor="#FF6A00" style="border-radius:6px;"><a href="'+escape(target)+'" style="display:inline-block;padding:15px 24px;color:#0B0B0B;font-family:Arial,sans-serif;font-size:15px;font-weight:bold;text-decoration:none;">'+label+' &rarr;</a></td></tr></table><p style="font-size:12px;color:#555555;overflow-wrap:anywhere;">If the button does not work, <a href="'+escape(target)+'" style="color:#a54100;">open the link here</a>.</p>' : ''}
<p style="font-size:15px;line-height:1.5;color:#292929;margin:24px 0 0;">The FACKTS Music team</p></td></tr>
<tr><td bgcolor="#0B0B0B" style="padding:24px;font-family:Arial,sans-serif;color:#d4d4d4;font-size:12px;line-height:1.7;"><strong style="color:#ffffff;font-size:14px;">FACKTS MUSIC</strong><br>Part of FACKTS Africa<br><a href="${origin}" style="color:#FF9B55;text-decoration:underline;">music.facktsafrica.co.ke</a><br><a href="mailto:info@facktsafrica.co.ke" style="color:#FF9B55;">info@facktsafrica.co.ke</a><p style="margin:16px 0 0;">${footer}</p></td></tr>
</table></td></tr></table></body></html>`;
}
