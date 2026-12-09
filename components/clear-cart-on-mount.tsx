'use client';
import {useEffect} from 'react';
const KEY='jbe-digital-cart';
export default function ClearCartOnMount({clear}:{clear:boolean}){
 useEffect(()=>{
  if(!clear)return;
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event('jbe-cart-updated'));
 },[clear]);
 return null;
}
