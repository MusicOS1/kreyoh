"use client";
import {useFormStatus} from "react-dom";
export default function CreateProjectSubmit(){
 const {pending}=useFormStatus();
 return <button type="submit" disabled={pending} aria-disabled={pending}>{pending?"Creating project…":"Create project ↗"}</button>;
}
