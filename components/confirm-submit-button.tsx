'use client';
import { useState } from 'react';
import type { ReactNode } from 'react';
export default function ConfirmSubmitButton({children,message,className}:{children:ReactNode;message:string;className?:string}){
 const [pending,setPending]=useState(false);
 return <button type="submit" disabled={pending} onClick={event=>{if(!window.confirm(message)){event.preventDefault();return;}setPending(true);}} className={className}>{pending?'Please wait…':children}</button>;
}
