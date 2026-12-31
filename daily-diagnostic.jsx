import React,{useState,useEffect} from 'react';
import {doc,onSnapshot,getDocFromServer} from 'firebase/firestore';
import {testDaily,readDailyReceipt} from './daily-push';
const fmt=t=>t?new Date(t).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'';
export default function DailyDiagnostic({db,cid,uid,busy}){
 const storageKey='dailyDiagnostic:'+uid;const stored=()=>{try{return JSON.parse(localStorage.getItem(storageKey)||'{}')}catch{return {}}};
 const [steps,Steps]=useState(()=>stored().steps||[]),[failure,Failure]=useState(()=>stored().failure||''),[testing,Testing]=useState(false),[sub,Sub]=useState(null),[readStatus,Read]=useState('조회 중'),[now,Now]=useState(Date.now());
 useEffect(()=>{if(!cid||!uid)return;return onSnapshot(doc(db,'couples',cid,'dailyPush',uid),{includeMetadataChanges:true},s=>{Sub(s.data()?.subscription||null);Read(s.metadata.fromCache?'오프라인 캐시 (서버 미확인)':'서버 조회 정상')},e=>Read('서버 조회 실패: '+(e.code||e.message)))},[db,cid,uid]);
 useEffect(()=>{try{localStorage.setItem(storageKey,JSON.stringify({steps,failure}))}catch{}},[steps,failure,storageKey]);
 useEffect(()=>{if(!cid||!uid)return;let live=true;const refresh=async()=>{try{const s=await getDocFromServer(doc(db,'couples',cid,'dailyPush',uid));if(live){Sub(s.data()?.subscription||null);Read('서버 조회 정상')}}catch(e){if(live)Read('서버 조회 실패: '+(e.code||e.message))}};refresh();const timer=setInterval(refresh,5000);return()=>{live=false;clearInterval(timer)}},[db,cid,uid]);
 useEffect(()=>{const t=setInterval(()=>Now(Date.now()),1000);return()=>clearInterval(t)},[]);
 const [receipts,Receipts]=useState({test:null,daily:null}),[receiptError,ReceiptError]=useState('');
 useEffect(()=>{let live=true;const check=async()=>{try{const [test,daily]=await Promise.all(['test','daily'].map(readDailyReceipt));if(live){Receipts({test,daily});ReceiptError('')}}catch{if(live)ReceiptError('기기 수신 기록을 읽지 못했어요.')}};check();const timer=setInterval(check,2000);return()=>{live=false;clearInterval(timer)}},[]);
 const request=sub?.testRequest,result=sub?.testResult,last=sub?.dailyStatus;
 const testReceipt=receipts.test?.tag==='test-'+request?.id?receipts.test:null;
 const dailyReceipt=receipts.daily?.tag==='daily-'+last?.day?receipts.daily:null;
 const receiptText=r=>r.error?'알림 표시 실패 ('+r.error+')':r.displayedAt?'브라우저 알림 표시 요청 성공 · '+fmt(r.displayedAt):'푸시 수신 완료 · 표시 처리 중';
 const pending=request&&result?.id!==request.id;
 async function test(){if(testing||busy)return;Testing(true);Steps([]);Failure('');try{const confirmed=await testDaily(db,cid,uid,s=>Steps(old=>[...old,s]));if(confirmed)Sub(confirmed)}catch(e){Failure(e.message)}finally{Testing(false)}}
 return <div style={{border:'1px solid #e4dfd9',padding:12,borderRadius:12,margin:'12px 0',overflowWrap:'anywhere'}}>
 <h3 style={{margin:'0 0 8px'}}>알림 테스트 및 진단</h3>
 <button type="button" disabled={testing||busy} onClick={test}>{testing?'진단 중…':'수동 알림 테스트'}</button>
 <p style={{fontSize:13}}>오늘의 일정·할 일을 실제 자동 알림과 같은 내용으로 서버에 발송 요청합니다. 일정이 없는 날은 발송하지 않으며 예약 실행이 지연될 수 있어요.</p>
 <div role="status" aria-live="polite" style={{fontSize:13}}>{steps.map((s,i)=><p key={i} style={{margin:'4px 0'}}>✓ {s}</p>)}{failure&&<p style={{color:'#a32b2b',fontWeight:600}}>{failure}</p>}
 <p>서버 구독: {readStatus} · {sub?'등록됨':'미등록'}</p>
 {request&&<p>서버 테스트 요청: {fmt(request.at)}</p>}
 {pending&&<p style={{color:'#946200'}}>{now-request.at>30*60*1000?'서버 응답 없음: GitHub 예약 실행 지연 또는 서버 오류. 다시 테스트하거나 아래 링크에서 직접 실행하세요.':'서버 발송 대기 중 ('+Math.max(0,Math.floor((now-request.at)/60000))+'분 경과)'}</p>}
 {request&&result?.id===request.id&&<p style={{fontWeight:600,color:result.ok?'#296b42':'#a32b2b'}}>서버 테스트: {result.message} · {fmt(result.at)}</p>}
 {receiptError&&<p>{receiptError}</p>}
 {request&&result?.id===request.id&&result.ok&&<p style={{fontWeight:600,color:testReceipt?.displayedAt?'#296b42':'#946200'}}>휴대폰 수신: {testReceipt?receiptText(testReceipt):'푸시 서비스 접수 성공 · 이 기기의 수신 기록 없음'}</p>}
 <p>최근 서버 점검: {sub?.heartbeat?sub.heartbeat.message+' · '+fmt(sub.heartbeat.at):'아직 점검 기록 없음'}</p>
 <p>최근 자동 알림: {last?last.message+' · '+fmt(last.at):'아직 서버 진단 기록 없음'}</p>
 {dailyReceipt&&<p>자동 알림 기기 수신: {receiptText(dailyReceipt)}</p>}
 </div>
 <a href="https://github.com/sjm8978-byte/ourdays/actions/workflows/daily.yml" target="_blank" rel="noreferrer" style={{fontSize:13}}>서버 직접 실행 / 상태 확인 (GitHub)</a>
 </div>
}




