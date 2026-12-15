import React from 'react';
import type {ThemeName} from './themes';

type IconProps={className?:string};

export function ThemeIcon({theme}:{theme:ThemeName}){
 if(theme==='christmas')return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.6 6.4 11h2.3l-4 5.8h3.1L4.6 20h14.8l-3.2-3.2h3.1l-4-5.8h2.3L12 2.6Z" fill="currentColor"/><path d="M12 20v2.2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>;
 if(theme==='halloween')return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 4.5c-4.7 0-8.2 3-8.2 7.1 0 1.3.4 2.3 1.1 3.1-.1 1.3-.6 2.3-1.6 3.1 1.9.3 3.4-.1 4.5-1 1.2.7 2.6 1.1 4.2 1.1s3-.4 4.2-1.1c1.1.9 2.6 1.3 4.5 1-1-.8-1.5-1.8-1.6-3.1.7-.8 1.1-1.8 1.1-3.1 0-4.1-3.5-7.1-8.2-7.1Z" fill="currentColor"/><path d="m7.7 11 2.4.8-.9 1.8-1.5-2.6Zm8.6 0-2.4.8.9 1.8 1.5-2.6Z" fill="#1a1022"/><path d="M8.4 15.4c2.2 1 5 1 7.2 0" fill="none" stroke="#1a1022" strokeWidth="1.7" strokeLinecap="round"/></svg>;
 if(theme==='birthday')return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="4" y="10" width="16" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8"/><path d="M12 10v10M4 14h16" fill="none" stroke="currentColor" strokeWidth="1.8"/><path d="M12 10c-2.4-1.7-3.6-3.1-2.4-4.4C10.6 4.5 12 6.3 12 7.8c0-1.5 1.4-3.3 2.4-2.2 1.2 1.3 0 2.7-2.4 4.4Z" fill="currentColor"/></svg>;
 return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><ellipse cx="12" cy="15.6" rx="5.2" ry="4.2" fill="currentColor"/><ellipse cx="5.3" cy="11" rx="2" ry="2.6" transform="rotate(-22 5.3 11)" fill="currentColor"/><ellipse cx="9.2" cy="6.5" rx="2" ry="2.7" transform="rotate(-8 9.2 6.5)" fill="currentColor"/><ellipse cx="14.8" cy="6.5" rx="2" ry="2.7" transform="rotate(8 14.8 6.5)" fill="currentColor"/><ellipse cx="18.7" cy="11" rx="2" ry="2.6" transform="rotate(22 18.7 11)" fill="currentColor"/></svg>;
}

export function TrophyIcon(){
 return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 4h10v2h3v2c0 2.5-1.7 4.4-4 4.9V15h2.5a1 1 0 0 1 1 1v1h-15v-1a1 1 0 0 1 1-1H8v-2.1C5.7 12.4 4 10.5 4 8V6h3V4Zm0 4H6c0 1.4.8 2.5 2 2.9V8h-1Zm10 0h-1v2.9c1.2-.4 2-1.5 2-2.9h-1ZM10.5 17h3v1.5h-3V17Z" fill="currentColor"/><rect x="6" y="19" width="12" height="2" rx="1" fill="currentColor"/></svg>;
}

export function DownloadIcon(){
 return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 4v10m0 0 4-4m-4 4-4-4M5 19h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}

export function CheckIcon(){
 return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}

export function CloseIcon(){
 return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/></svg>;
}

export function ArrowUpRightIcon(){
 return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 17 17 7M9 7h8v8" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}

export function SpeakerIcon({on=false}:{on?:boolean}){
 return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4v-5Z" fill="currentColor"/>{on?<path d="M15.2 9a4.4 4.4 0 0 1 0 6M18 6.3a8 8 0 0 1 0 11.4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"/>:<path d="m15.5 9.5 4.5 5m0-5-4.5 5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"/>}</svg>;
}

export function RefreshIcon(){
 return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 8.5A8 8 0 1 0 20 14M19 4v5h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}

export function FullscreenIcon({className}:IconProps){
 return <svg className={className??'icon'} viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
