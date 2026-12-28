import {doc,setDoc,deleteDoc} from 'firebase/firestore';
const key=import.meta.env.VITE_DAILY_VAPID_PUBLIC;
export async function enableDaily(db,cid,uid){
 if(!key)throw Error('알림 인증키 설정이 필요해요');
 if(!cid||!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window))throw Error('홈 화면에 앱을 추가한 뒤 실행해 주세요');
 if(await Notification.requestPermission()!=='granted')throw Error('알림 권한을 허용해 주세요');
 const reg=await navigator.serviceWorker.register(import.meta.env.BASE_URL+'daily-sw.js',{scope:import.meta.env.BASE_URL+'daily/'});
 const w=reg.installing||reg.waiting;if(!reg.active&&w)await new Promise((ok,no)=>{const check=()=>{if(w.state==='activated')ok();if(w.state==='redundant')no(Error('알림 설치 실패'))};w.addEventListener('statechange',check);check()});
 const raw=atob(key.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(key.length/4)*4,'='));
 const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(raw,c=>c.charCodeAt(0))});
 await setDoc(doc(db,'couples',cid,'dailyPush',uid),{subscription:sub.toJSON()});
}
export async function disableDaily(db,cid,uid){await deleteDoc(doc(db,'couples',cid,'dailyPush',uid));const reg=await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL+'daily/');await (await reg?.pushManager.getSubscription())?.unsubscribe()}
