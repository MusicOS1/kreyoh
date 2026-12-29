// Account-level tools never imply project selection.
export const STUDIO_PROJECT_TOOLS = {
 tracks: {label:"My project tracks",href:"/tracks#project-player"},
 upload: {label:"Upload a song",href:"/tracks?upload=1#upload-track"},
 beats: {label:"Beat library",href:"/beats"},
 sessions: {label:"Studio sessions",href:"/studio-sessions"},
 splits: {label:"Credits & splits",href:"/splits"},
 production: {label:"Production & readiness",href:"/production"},
 tasks: {label:"Project tasks",href:"/tasks"},
 approvals: {label:"My tasks & approvals",href:"/member-dashboard"},
 people: {label:"Collaborators",href:"/people"},
 documents: {label:"Documents & agreements",href:"/documents"},
 reports: {label:"Project reports",href:"/reports"},
 activity: {label:"Project activity",href:"/activity"},
 releases: {label:"Prepare project release",href:"/releases"},
 finance: {label:"Project finance",href:"/finance"},
 payments: {label:"Project payments",href:"/payments"},
} as const;
export function studioProjectTool(key:string|undefined){
 return key && Object.prototype.hasOwnProperty.call(STUDIO_PROJECT_TOOLS,key)
  ? STUDIO_PROJECT_TOOLS[key as keyof typeof STUDIO_PROJECT_TOOLS] : STUDIO_PROJECT_TOOLS.production;
}
export function studioToolHref(href:string){
 const tool=Object.entries(STUDIO_PROJECT_TOOLS).find(([,item])=>item.href===href);
 return tool?"/projects/choose?tool="+tool[0]:href;
}
