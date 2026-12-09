'use client';
import type { ReactNode, MouseEvent } from 'react';
import { useFormStatus } from 'react-dom';

export default function ConfirmSubmitButton({children,message,className}:{children:ReactNode;message:string;className?:string}){
 const {pending}=useFormStatus();
 function confirmSubmit(event:MouseEvent<HTMLButtonElement>){
  if(pending)return;
  if(!window.confirm(message))event.preventDefault();
 }
 return <button type="submit" disabled={pending} onClick={confirmSubmit} className={className}>{pending?'Please wait…':children}</button>;
}
