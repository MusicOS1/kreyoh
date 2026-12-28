export function normalizeProjectName(value:string){return value.trim().replace(/\s+/g," ");}
export function projectNameKey(value:string){return normalizeProjectName(value).toLowerCase();}
export function isDuplicateProjectError(error:{code?:string;message?:string}|null|undefined){return error?.code==="23505"&&Boolean(error.message?.includes("You already have a project with this name")||error.message?.includes("projects_owner_normalized_name_unique"));}
