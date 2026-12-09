import {studioInviteText} from "../lib/studioInvitations";
export default function ShareStudioInvitation({start,end,location}:{start:string;end?:string|null;location?:string|null}){
 const message=studioInviteText(start,end||null,location||null);
 return <div className="session-external-share">
  <strong>Invite external participants</strong>
  <p>Share session details without granting project access.</p>
  <a href={"https://wa.me/?text="+encodeURIComponent(message)} target="_blank" rel="noreferrer">Share via WhatsApp ↗</a>
  <a href={"mailto:?subject="+encodeURIComponent("FACKTS Music studio session invitation")+"&body="+encodeURIComponent(message)}>Invite by email ↗</a>
 </div>;
}
