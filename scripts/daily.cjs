const {initializeApp,cert}=require('firebase-admin/app');
const {getFirestore,FieldValue}=require('firebase-admin/firestore');
const push=require('web-push');
const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',hourCycle:'h23'}).format(new Date()));
const daily=process.env.RUN_DAILY==='true'||(process.env.GITHUB_EVENT_NAME==='schedule'&&hour>=5&&hour<12);
const safeError=e=>{
 const code=e?.statusCode||e?.code;
 if(code===404||code===410)return '푸시 구독 만료/삭제 ('+code+'). 앱에서 알림을 다시 켜 주세요.';
 if(code===401||code===403)return '푸시 인증 거부 ('+code+'). VAPID 키와 구독 키를 확인해야 해요.';
 if(code===429)return '푸시 서버 요청 제한 (429). 잠시 후 다시 시도하세요.';
 if(typeof code==='number')return '푸시 전송 실패 (코드 '+code+').';
 return '푸시 설정 또는 네트워크 오류 ('+(typeof code==='string'&&/^[A-Za-z0-9_/-]{1,50}$/.test(code)?code:'UNKNOWN')+').';
};
function occurs(x,d){if(!x.date||x.deleted||d<x.date||x.endDate&&d>x.endDate)return false;const a=new Date(x.date+'T00:00:00Z'),b=new Date(d+'T00:00:00Z');return x.repeat==='daily'||x.repeat==='weekly'&&a.getUTCDay()===b.getUTCDay()||x.repeat==='monthly'&&a.getUTCDate()===b.getUTCDate()||x.repeat==='yearly'&&a.getUTCMonth()===b.getUTCMonth()&&a.getUTCDate()===b.getUTCDate()||x.repeat==='custom'&&(x.weekdays||[]).includes(b.getUTCDay())||(!x.repeat||x.repeat==='none')&&(x.date===d||!!x.endDate)}
function validEndpoint(endpoint){try{const u=new URL(endpoint);const h=u.hostname;return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(h==='fcm.googleapis.com'||h==='android.googleapis.com'||h==='web.push.apple.com'||h.endsWith('.push.apple.com')||h.endsWith('.push.services.mozilla.com')||h.endsWith('.notify.windows.com')||h.endsWith('.push.samsung.com'))}catch{return false}}
async function main(){
 let account;try{account=JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);if(account.project_id!=='ourdays-3d8cb')throw Error();initializeApp({credential:cert(account)})}catch{throw Error('FIREBASE_SERVICE_ACCOUNT 초기화 실패: JSON 및 프로젝트 설정 확인')}
 const db=getFirestore();let configError='';
 try{push.setVapidDetails(process.env.VAPID_SUBJECT||'https://sjm8978-byte.github.io/ourdays/',process.env.VAPID_PUBLIC,process.env.VAPID_PRIVATE)}catch{configError='서버 VAPID 키 설정 오류: 공개키/개인키/연락처 확인';console.error(configError);process.exitCode=1}
 async function status(s,field,value,requestId){
  await db.runTransaction(async tx=>{const current=await tx.get(s.ref);const sub=current.data()?.subscription;if(!sub||sub.endpoint!==s.data().subscription?.endpoint||sub.keys?.auth!==s.data().subscription?.keys?.auth||sub.keys?.p256dh!==s.data().subscription?.keys?.p256dh)return;if(requestId&&sub.testRequest?.id!==requestId)return;tx.update(s.ref,{['subscription.'+field]:value})});
 }
 async function send(s,payload,ttl){
  const sub=s.data().subscription;
  if(configError)return {ok:false,message:configError};
  if(!validEndpoint(sub?.endpoint))return {ok:false,message:'지원되지 않는 푸시 서버 주소입니다. 알림을 다시 등록해 주세요.'};
  try{await push.sendNotification({endpoint:sub.endpoint,keys:sub.keys},JSON.stringify(payload),{TTL:ttl,urgency:'high',timeout:10000});return {ok:true,message:'푸시 서버 발송 접수 성공. 휴대폰 알림창을 확인하세요.'}}catch(e){const message=safeError(e);console.error(message);process.exitCode=1;return {ok:false,message}}
 }
 let coupleCount=0,subCount=0,memberCount=0,requestCount=0,handled=0,success=0,eventCount=0,taskCount=0,dailyAttempted=0,dailyAccepted=0,dailyAlreadySent=0,dailyEmpty=0;const couples=await db.collection('couples').get();
 for(const c of couples.docs){coupleCount++;
  const subs=await c.ref.collection('dailyPush').get();subCount+=subs.size;if(subs.empty)continue;
  const needsCalendar=daily||subs.docs.some(s=>{const sub=s.data().subscription;return c.data().members?.includes(s.id)&&sub?.testRequest?.id&&sub.testResult?.id!==sub.testRequest.id});
  const snapshots=needsCalendar?await Promise.all(['events','tasks'].map(k=>c.ref.collection(k).get())):[];
  const todays=snapshots.map(snapshot=>snapshot.docs.map(d=>d.data()).filter(x=>occurs(x,day)));
  eventCount+=todays[0]?.length||0;taskCount+=todays[1]?.length||0;
  const events=todays.flat().sort((a,b)=>(a.time||'').localeCompare(b.time||''));
  const calendarPayload=tag=>({title:'우리의 하루 · 오늘 일정 '+events.length+'개',body:events.slice(0,5).map(x=>[x.time,x.title].filter(Boolean).join(' ')).join('\n')+(events.length>5?'\n외 '+(events.length-5)+'개':''),tag});
  for(const s of subs.docs){
   if(!c.data().members?.includes(s.id))continue;
   memberCount++;const sub=s.data().subscription||{},req=sub.testRequest;if(req)requestCount++;
   if(req&&typeof req.id==='string'&&req.id.length<=64&&Number.isFinite(req.at)&&sub.testResult?.id!==req.id){
    const age=Date.now()-req.at;
    const result=age>30*60*1000||age< -5*60*1000?{ok:false,message:'테스트 요청이 만료됐어요. 다시 눌러 주세요.'}:!events.length?{ok:false,message:'오늘 등록된 일정 및 할 일이 없어 알림을 보내지 않았어요.'}:await send(s,calendarPayload('test-'+req.id),3600);
    await status(s,'testResult',{id:req.id,at:Date.now(),...result},req.id);handled++;if(result.ok)success++;console.log('Test result:',result.ok?'accepted':'failed');
   }
   await status(s,'heartbeat',{at:Date.now(),message:configError||(!req?'서버 접속 정상 · 테스트 요청 없음':sub.testResult?.id===req.id?'서버 접속 정상 · 이전 요청 처리 완료':'서버 접속 정상 · 테스트 요청 감지')});
   if(!daily)continue;
   if(!events.length){dailyEmpty++;if(sub.dailyStatus?.day!==day)await status(s,'dailyStatus',{day,at:Date.now(),ok:true,message:'오늘 등록된 일정 및 할 일이 없어 알림을 보내지 않았어요.'});continue}
   const marker=c.ref.collection('dailySent').doc(day+'_'+s.id);
   try{await marker.create({at:FieldValue.serverTimestamp()})}catch(e){if(e.code===6||e.code==='already-exists'){dailyAlreadySent++;continue;}throw e}
   try{
    dailyAttempted++;const result=await send(s,calendarPayload('daily-'+day),3600);
    if(!result.ok)await marker.delete();else dailyAccepted++;
    await status(s,'dailyStatus',{day,at:Date.now(),...result,message:result.message+' (일정 '+(todays[0]?.length||0)+'개, 할 일 '+(todays[1]?.length||0)+'개)'});
   }catch(e){await marker.delete();throw e}
  }
 }
 console.log(JSON.stringify({couples:coupleCount,subscriptions:subCount,validMembers:memberCount,testRequests:requestCount,processed:handled,accepted:success,daily,eventCount,taskCount,dailyAttempted,dailyAccepted,dailyAlreadySent,dailyEmpty}));
}
main().catch(e=>{console.error(e.message?.startsWith('FIREBASE_SERVICE_ACCOUNT')?e.message:'Daily job failed ('+(typeof e.code==='string'&&/^[A-Za-z0-9_/-]{1,50}$/.test(e.code)?e.code:'unknown')+')');process.exitCode=1});





