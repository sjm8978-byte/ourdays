import {doc,setDoc,deleteDoc,getDocFromServer,updateDoc} from 'firebase/firestore';
const key=import.meta.env.VITE_DAILY_VAPID_PUBLIC;
const scope=()=>new URL(import.meta.env.BASE_URL+'daily/',location.origin).href;
const ref=(db,cid,uid)=>doc(db,'couples',cid,'dailyPush',uid);
function support(cid){
 if(!cid)throw Error('공용 공간에 먼저 참여해 주세요.');
 if(!window.isSecureContext||!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window))throw Error('이 브라우저는 푸시 알림을 지원하지 않아요. 홈 화면에서 앱을 실행해 주세요.');
 if(!key)throw Error('서버 VAPID 공개키가 배포에 설정되지 않았어요.');
}
function bytes(){try{const raw=atob(key.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(key.length/4)*4,'='));const result=Uint8Array.from(raw,c=>c.charCodeAt(0));if(result.length!==65||result[0]!==4)throw Error();return result}catch{throw Error('VAPID 공개키 형식이 잘못됐어요.')}}
function timeout(p,label,ms=12000){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' 시간 초과: 인터넷 연결을 확인해 주세요.')),ms)})]).finally(()=>clearTimeout(timer))}
const equal=(a,b)=>a&&b&&a.length===b.length&&a.every((v,i)=>v===b[i]);
async function install(){
 const reg=await timeout(navigator.serviceWorker.register(import.meta.env.BASE_URL+'daily-sw.js',{scope:import.meta.env.BASE_URL+'daily/'}),'알림 서비스 설치');
 if(!reg.active){const w=reg.installing||reg.waiting;if(!w)throw Error('알림 서비스가 활성화되지 않았어요.');await timeout(new Promise((ok,no)=>{const check=()=>{if(w.state==='activated')ok();if(w.state==='redundant')no(Error('알림 서비스 설치 실패'));};w.addEventListener('statechange',check);check()}),'알림 서비스 활성화')}
 return reg;
}
export async function enableDaily(db,cid,uid){
 support(cid);const vapid=bytes();
 if(await Notification.requestPermission()!=='granted')throw Error('알림 권한이 차단됐어요. 브라우저 설정에서 허용해 주세요.');
 const reg=await install();let sub=await timeout(reg.pushManager.getSubscription(),'푸시 구독 조회');
 if(sub&&!equal(new Uint8Array(sub.options.applicationServerKey||[]),vapid)){await timeout(sub.unsubscribe(),'예전 구독 해제');sub=null}
 if(!sub)sub=await timeout(reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:vapid}),'푸시 구독 생성');
 await timeout(setDoc(ref(db,cid,uid),{subscription:sub.toJSON()},{merge:true}),'서버 구독 저장');
}
export async function disableDaily(db,cid,uid){await deleteDoc(ref(db,cid,uid));const reg=await navigator.serviceWorker.getRegistration(scope());await (await reg?.pushManager.getSubscription())?.unsubscribe()}
export async function readDailyReceipt(kind){
 const cache=await caches.open('ourdays-daily-receipts-v1');
 const response=await cache.match(new URL(import.meta.env.BASE_URL+'daily-receipt-'+kind,location.origin).href);
 return response?response.json():null;
}
async function verifyReceiptWorker(reg){
 await timeout(reg.update(),'알림 서비스 업데이트');
 for(let i=0;i<10;i++){
  if(reg.active){
   const ok=await new Promise(resolve=>{const ch=new MessageChannel();const timer=setTimeout(()=>{ch.port1.close();resolve(false)},600);ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();resolve(e.data?.version===1)};try{reg.active.postMessage('daily-receipt-version',[ch.port2])}catch{clearTimeout(timer);ch.port1.close();resolve(false)}});
   if(ok)return true;
  }
  await new Promise(r=>setTimeout(r,300));
 }
 return false;
}
export async function testDaily(db,cid,uid,report){
 let stage='지원 환경';
 try{
  support(cid);const vapid=bytes();report('브라우저 푸시 지원 및 공개키 형식 정상');
  stage='알림 권한';if(Notification.permission!=='granted')throw Error(Notification.permission==='denied'?'브라우저 알림 권한이 차단됐어요. 설정에서 허용해 주세요.':'오전 5시 휴대폰 알림 켜기를 먼저 눌러 주세요.');
  report('휴대폰 알림 권한 정상');
  stage='알림 서비스';const reg=await timeout(navigator.serviceWorker.getRegistration(scope()),'알림 서비스 조회');if(!reg?.active||reg.scope!==scope())throw Error('알림 서비스가 설치되지 않았어요. 오전 5시 휴대폰 알림 켜기를 다시 눌러 주세요.');
  stage='푸시 구독';const sub=await timeout(reg.pushManager.getSubscription(),'푸시 구독 조회');if(!sub)throw Error('푸시 구독이 없어요. 오전 5시 휴대폰 알림 켜기를 다시 눌러 주세요.');
  if(!equal(new Uint8Array(sub.options.applicationServerKey||[]),vapid))throw Error('기존 구독과 현재 VAPID 키가 달라요. 오전 5시 휴대폰 알림을 다시 켜 주세요.');
  report('알림 서비스 및 푸시 구독 정상');
  try{report(await verifyReceiptWorker(reg)?'휴대폰 수신 및 표시 기록 기능 활성화':'수신 기록 기능 업데이트 미확인: 새로고침 후 다시 테스트')}catch{report('수신 기록 기능 업데이트 실패: 기존 서비스로 발송 요청')}
  stage='서버 구독 조회';const d=await timeout(getDocFromServer(ref(db,cid,uid)),'Firestore 서버 조회');const saved=d.data()?.subscription;
  if(!saved)throw Error('서버에 구독이 없어요. 오전 5시 휴대폰 알림을 다시 켜 주세요.');
  const current=sub.toJSON();
  if(saved.endpoint!==current.endpoint||saved.keys?.auth!==current.keys?.auth||saved.keys?.p256dh!==current.keys?.p256dh)throw Error('현재 기기와 서버 구독이 달라요. 다른 기기에서 같은 계정으로 알림을 켰다면 이 기기에서 다시 켜 주세요.');
  report('Firestore 서버 구독 일치');
  stage='서버 테스트 요청';const now=Date.now();const pending=saved.testRequest;
  if(pending?.id&&saved.testResult?.id!==pending.id&&now-pending.at<60*1000){report('기존 서버 테스트 요청이 대기 중이에요.');return saved;}
  const id=crypto.randomUUID();await timeout(updateDoc(ref(db,cid,uid),{'subscription.testRequest':{id,at:now}}),'서버 테스트 요청 저장');
  const confirmed=(await timeout(getDocFromServer(ref(db,cid,uid)),'테스트 요청 재조회')).data()?.subscription;
  if(confirmed?.testRequest?.id!==id)throw Error('요청 저장 후 서버에서 같은 요청을 확인하지 못했어요.');
  report('실제 서버 푸시 요청 저장 및 재조회 완료.');return confirmed;
 }catch(e){throw Error(stage+' 실패: '+(e.code==='permission-denied'?'Firestore 권한이 거부됐어요. 보안 규칙 또는 로그인 상태를 확인해야 해요.':e.message||e.name||'알 수 없는 오류'))}
}






