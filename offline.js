'use strict';
/* iPad-only, offline replacement for the Python JSON API. No remote requests. */
const OfflineStore=(()=>{
 const TEAMS=['Robo Rakshak','Circuit Seekers','PCMS-LTK','Theseus','SERŠ TEAM','Prosto Binom','PCMS-MAZE','Azcrab','PCMS-ET','Pathfinders','VOLT','Pauchok','Team Kairo','ArteVictory-Binom','TECH X','GCE-1','Impulse Basil'];
 let currentLeague='secondary';const getLeague=()=>currentLeague;const setLeague=value=>{if(!['primary','secondary'].includes(value))throw Error('리그 오류');currentLeague=value};const storageKey=()=>currentLeague==='secondary'?'main':'main_primary';
 const defaultData=()=>({settings:{rounds:4,omit_worst:1,ranking_mode:'field',time_limit:480,weights:{field:60,rubrics:20,technical:20},teams:currentLeague==='primary'?['Primary Team 1']:TEAMS},runs:[],rubrics:{},maps:[]});
 let dbPromise,serial=Promise.resolve(),seed=0;
 const deep=x=>JSON.parse(JSON.stringify(x));
 const now=()=>new Date().toISOString();
 function open(){if(!('indexedDB' in window))return Promise.reject(Error('이 브라우저에는 IndexedDB가 없습니다'));
  return dbPromise ||= new Promise((resolve,reject)=>{const req=indexedDB.open('RescueMazeOfflineV3',1);req.onupgradeneeded=()=>req.result.createObjectStore('content');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
 }
 async function read(){const db=await open();return new Promise((resolve,reject)=>{const t=db.transaction('content','readonly'),r=t.objectStore('content').get(storageKey());r.onsuccess=()=>resolve(r.result||defaultData());r.onerror=()=>reject(r.error)})}
 async function write(obj){const db=await open();return new Promise((resolve,reject)=>{const t=db.transaction('content','readwrite');t.objectStore('content').put(obj,storageKey());t.oncomplete=()=>resolve();t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}
 const fail=s=>{throw Error(s)};
 const activeEvents=r=>{const undo=new Set((r.events||[]).filter(e=>e.kind==='undo').map(e=>e.target));return (r.events||[]).filter(e=>e.kind!=='undo'&&!undo.has(e.id))};
 function score(run){const victims={},blue={},check=new Set(),bumps=new Set(),ramps=new Set(),stairs=new Set(),errors=[];let lop=0,mis=0,exit=false;
  for(const e of activeEvents(run)){const k=e.kind,t=String(e.tile||'').trim();
   if(k==='victim'){if(!(t in victims))victims[t]={type:e.type||'letter',terrain:e.terrain||'linear',severity:e.severity||'stable',kits:0}}
   else if(k==='kit'){if(!(t in victims)){errors.push('피해자 식별 없이 구조 키트 기록: '+t);continue}const v=victims[t],mx={harmed:2,stable:1,unharmed:0}[v.severity]||0;if(v.kits<mx)v.kits++}
   else if(k==='blue')blue[t]=(blue[t]||0)+1;
   else if(k==='checkpoint')check.add(t);
   else if(k==='bump')bumps.add(t);
   else if(k==='ramp')ramps.add(t);
   else if(k==='stair')stairs.add(t);
   else if(k==='lop')lop++;
   else if(k==='misid')mis++;
   else if(k==='exit')exit=true;
  }
  const items=Object.values(victims),v=items.reduce((a,x)=>a+(currentLeague==='primary'?(x.type==='letter'?10:5):(x.type==='letter'?5:10))*(x.terrain==='floating'?3:1),0),kits=items.reduce((a,x)=>a+(x.kits===0?0:x.kits===1?10:30),0),bl=Object.values(blue).reduce((a,n)=>a+Math.max(0,30-10*(n-1)),0),terrain=5*bumps.size+10*(ramps.size+stairs.size+check.size),svi=items.length,srd=items.reduce((a,x)=>a+x.kits,0),sbv=Object.keys(blue).length,reliability=Math.max(0,10*svi+10*srd+10*sbv-15*lop),exitpoints=exit?10*svi+10*sbv+5*(stairs.size+ramps.size):0,penalties=5*mis,total=Math.max(0,v+kits+bl+terrain+reliability+exitpoints-penalties);
  return {victim:v,kits,blue:bl,terrain,reliability,exit:exitpoints,misid_penalty:penalties,total,victim_count:svi,kit_count:srd,blue_unique:sbv,lop_count:lop,misid_count:mis,details:victims,blue_visits:blue,checkpoint_count:check.size,bump_count:bumps.size,ramp_count:ramps.size,stair_count:stairs.size,errors};
 }
 function ranking(settings,runs,rubrics){const teams=settings.teams,nr=settings.rounds,omit=Math.min(settings.omit_worst,nr-1),bestByRound={};for(let r=1;r<=nr;r++)bestByRound[r]=Math.max(0,...runs.filter(x=>x.round===r&&x.status==='final').map(x=>score(x).total));
  const best={};for(const k of ['tdp','video','poster','technical'])best[k]=Math.max(0,...Object.values(rubrics).map(x=>Number(x?.[k]||0)));
  const result=teams.map(team=>{const raw=[],normalized=[];for(let round=1;round<=nr;round++){const run=runs.find(x=>x.team===team&&x.round===round&&x.status==='final');const value=run?score(run).total:null;raw.push(value);normalized.push(value===null?null:bestByRound[round]?value/bestByRound[round]:0)}
    const eligible=normalized.every(v=>v!==null),kept=normalized.filter(v=>v!==null).sort((a,b)=>a-b).slice(omit),field=kept.length===nr-omit?kept.reduce((a,b)=>a+b,0)/kept.length:null;
    const rr=rubrics[team]||{},have=['tdp','video','poster'].every(k=>rr[k]!==undefined&&rr[k]!==null),norm=k=>best[k]?rr[k]/best[k]:0;
    const rubricsScore=have?.6*norm('tdp')+.2*norm('video')+.2*norm('poster'):null,tech=rr.technical!==undefined&&rr.technical!==null?norm('technical'):null,mode=settings.ranking_mode||'field';
    const ready=eligible&&(mode==='field'||(rubricsScore!==null&&(mode==='field_rubrics'||tech!==null)));
    const final=ready?(mode==='field'?field:mode==='field_rubrics'?.75*field+.25*rubricsScore:.6*field+.2*rubricsScore+.2*tech):null;
    return {team,raw,normalized,field,rubrics:rubricsScore,technical:tech,final,ready};
  });
  result.sort((a,b)=>(a.final===null)-(b.final===null)||(b.final||0)-(a.final||0)||(b.field||0)-(a.field||0)||a.team.localeCompare(b.team));let last=null,rank=0;result.forEach((r,i)=>{if(r.final===null){r.rank=null;return}const key=[r.final.toFixed(10),r.field.toFixed(10)].join('|');if(last!==key){last=key;rank=i+1}r.rank=rank});
  return {teams:result,round_best:bestByRound,rubric_best:best};
 }
 function liveLeaderboard(settings,runs){const teams=settings.teams,nr=settings.rounds,omit=settings.omit_worst||0,valid=new Map();for(const run of runs)if(run.status==='final'&&teams.includes(run.team)&&run.round>=1&&run.round<=nr)valid.set(run.team+'\u001f'+run.round,score(run).total);
  const best={},counts={},complete=[];for(let r=1;r<=nr;r++){const scores=teams.map(t=>valid.get(t+'\u001f'+r)).filter(v=>v!==undefined);best[r]=Math.max(0,...scores);counts[r]=scores.length;if(scores.length===teams.length&&teams.length)complete.push(r)}
  const result=teams.map(team=>{const raw=[],normalized=[];for(let r=1;r<=nr;r++){const val=valid.get(team+'\u001f'+r);raw.push(val===undefined?null:val);normalized.push(val===undefined?null:(best[r]?val/best[r]:0))}const filled=normalized.filter(v=>v!==null),drop=filled.length===nr?Math.min(omit,nr-1):0,sorted=normalized.map((v,i)=>({v,i})).filter(x=>x.v!==null).sort((a,b)=>a.v-b.v||a.i-b.i),kept=sorted.slice(drop),provisional=kept.length?kept.reduce((a,x)=>a+x.v,0)/kept.length:null;return {team,raw,completed:filled.length,provisional,all_complete:filled.length===nr,excluded:drop,normalized,excluded_rounds:sorted.slice(0,drop).map(x=>x.i+1)}});
  result.sort((a,b)=>(a.provisional===null)-(b.provisional===null)||(b.provisional||0)-(a.provisional||0)||b.completed-a.completed||a.team.localeCompare(b.team));let last=null,rank=0;result.forEach((r,i)=>{if(r.provisional===null){r.rank=null;return}const key=r.provisional.toFixed(10)+'|'+r.completed;if(last!==key){last=key;rank=i+1}r.rank=rank});
  const boards={};for(let rnd=1;rnd<=nr;rnd++){const rows=teams.filter(t=>valid.has(t+'\u001f'+rnd)).map(t=>({team:t,score:valid.get(t+'\u001f'+rnd),normalized:best[rnd]?valid.get(t+'\u001f'+rnd)/best[rnd]:0})).sort((a,b)=>b.score-a.score||a.team.localeCompare(b.team));let prev=null,prevRank=0;rows.forEach((v,i)=>{if(v.score!==prev){prev=v.score;prevRank=i+1}v.rank=prevRank});boards[String(rnd)]={rows,finished:counts[rnd],total:teams.length,complete:complete.includes(rnd),best:best[rnd]}}
  return {teams:result,rounds:boards,finalized_runs:valid.size,possible_runs:teams.length*nr,fully_completed_rounds:complete,all_rounds_complete:complete.length===nr};
 }
 const runDefault=(team,round)=>({team,round,events:[],started_at:null,ended_at:null,end_reason:null,end_elapsed:null,field:'M1',referee:'',notes:'',status:'draft',updated_at:now()});
 function validateMap(m,rounds){if(!m||typeof m!=='object')fail('맵 데이터 오류');const r=Number(m.round),f=String(m.field||'').toUpperCase(),w=Number(m.width),h=Number(m.height);if(!Number.isInteger(r)||r<1||r>rounds||!/^[A-Z0-9_-]{1,12}$/.test(f)||!Number.isInteger(w)||w<2||w>16||!Number.isInteger(h)||h<2||h>12)fail('맵 크기 또는 라운드 오류');for(const k of ['tiles','walls','victims'])if(!m[k]||typeof m[k]!=='object'||Array.isArray(m[k]))fail('맵 '+k+' 형식 오류');return {...deep(m),round:r,field:f,width:w,height:h,updated_at:now()}}
 const key=(team,round)=>team+'\u001f'+round;
 function apply(data,path,body){const s=data.settings,run=(team,round)=>{let r=data.runs.find(x=>x.team===team&&x.round===round);if(!r){r=runDefault(team,round);data.runs.push(r)}return r};
  if(path==='/api/settings'){const teams=body.teams,rounds=Number(body.rounds),omit=Number(body.omit_worst),mode=body.ranking_mode;if(!Array.isArray(teams)||!teams.length||teams.length>100||teams.some(t=>typeof t!=='string'||!t.trim()||t.length>100)||new Set(teams).size!==teams.length||!(rounds>=1&&rounds<=12&&Number.isInteger(rounds))||!(omit>=0&&omit<rounds&&Number.isInteger(omit))||!['field','field_rubrics','official'].includes(mode))fail('대회 설정 값 오류');Object.assign(s,{teams,rounds,omit_worst:omit,ranking_mode:mode});return {ok:true}}
  if(path==='/api/map'){const m=validateMap(body.map,s.rounds),index=data.maps.findIndex(x=>x.round===m.round&&x.field===m.field);if(index<0)data.maps.push(m);else data.maps[index]=m;return {ok:true,map:m}}
  if(path==='/api/rubrics'){if(!s.teams.includes(body.team))fail('등록되지 않은 팀');const rr={};for(const k of ['tdp','video','poster','technical']){const v=body[k];rr[k]=v===''||v===null||v===undefined?null:Number(v);if(rr[k]!==null&&(!Number.isFinite(rr[k])||rr[k]<0||rr[k]>100000))fail('평가 점수 범위 오류')}data.rubrics[body.team]=rr;return {ok:true}}
  if(path==='/api/import'){if(body.confirm!=='RESTORE')fail('복원 확인 문자열 필요');const src=body.backup;if(!src||!src.settings||!Array.isArray(src.settings.teams)||!Array.isArray(src.runs)||!Array.isArray(src.maps)||!src.rubrics||typeof src.rubrics!=='object')fail('JSON 백업 형식 오류');const ss=src.settings;if(!Number.isInteger(ss.rounds)||ss.rounds<1||ss.rounds>12||!Number.isInteger(ss.omit_worst)||ss.omit_worst<0||ss.omit_worst>=ss.rounds)fail('복원할 대회 설정 오류');const maps=src.maps.map(m=>validateMap(m,ss.rounds));if(src.runs.some(r=>!r.team||!Number.isInteger(r.round)||!Array.isArray(r.events)))fail('경기 기록 형식 오류');data.settings=deep(ss);data.runs=deep(src.runs);data.rubrics=deep(src.rubrics);data.maps=maps;return {ok:true}}
  if(['/api/action','/api/runmeta','/api/end','/api/reopen'].includes(path)){
   const t=body.team,r=Number(body.round);if(!s.teams.includes(t)||!Number.isInteger(r)||r<1||r>s.rounds)fail('팀 또는 라운드 오류');const x=run(t,r);
   if(path==='/api/runmeta'){if(x.status==='final')fail('확정된 경기는 다시 열어야 합니다');for(const k of ['field','referee','notes'])if(k in body)x[k]=String(body[k]).slice(0,2000);x.updated_at=now();return {run:x,score:score(x)}}
   if(path==='/api/reopen'){x.status='active';x.ended_at=null;x.end_reason=null;x.end_elapsed=null;x.updated_at=now();return {run:x,score:score(x)}}
   if(x.status==='final')fail('경기 확정 상태: 먼저 재열기 하세요');
   if(path==='/api/end'){if(!['captain','timeout','exit'].includes(body.reason)||!Number.isInteger(Number(body.elapsed))||body.elapsed<0||body.elapsed>480)fail('종료 사유 또는 시간 오류');if(body.reason==='exit'&&!activeEvents(x).some(e=>e.kind==='exit'))fail('Exit Bonus를 먼저 기록하세요');Object.assign(x,{ended_at:now(),end_reason:body.reason,end_elapsed:Number(body.elapsed),status:'final',updated_at:now()});return {run:x,score:score(x)}}
   const k=body.kind,valid=['start','visit','victim','kit','blue','checkpoint','bump','ramp','stair','lop','misid','exit','undo'];if(!valid.includes(k))fail('이벤트 종류 오류');
   if(k==='start'){if(x.started_at)fail('이미 시작한 경기');x.started_at=now();x.status='active';x.updated_at=now();return {run:x,score:score(x)}}
   if(!x.started_at)fail('경기 시작 버튼을 먼저 누르세요');
   const current=activeEvents(x);let event;
   if(k==='undo'){if(!current.length)fail('취소할 이벤트가 없습니다');event={id:String(++seed)+'-'+Date.now(),kind:'undo',target:current[current.length-1].id,at:now()}}
   else{const tile=String(body.tile||'').trim().toUpperCase();if(['visit','victim','kit','blue','checkpoint','bump','ramp','stair'].includes(k)&&!tile)fail('타일 또는 피해자 ID를 입력하세요');
    if(k==='visit'){if(!/^[A-P](?:[1-9]|1[0-2])$/.test(tile))fail('방문 좌표 형식 오류');const m=data.maps.find(m=>m.round===r&&m.field===(x.field||'M1'));if(!m)fail('현재 라운드/필드 맵을 먼저 저장하세요');if(tile.charCodeAt(0)-65>=m.width||Number(tile.slice(1))>m.height)fail('맵 범위 밖 좌표입니다')}
    if(k==='victim'){if(current.some(e=>e.kind==='victim'&&e.tile===tile))fail('이미 식별한 피해자 ID입니다');if(!['letter',currentLeague==='primary'?'color':'cognitive'].includes(body.type)||!['linear','floating'].includes(body.terrain)||!['harmed','stable','unharmed'].includes(body.severity))fail('피해자 항목 오류')}
    if(k==='kit'){const v=score(x).details[tile];if(!v)fail('먼저 피해자를 식별해야 합니다');if(v.kits>={harmed:2,stable:1,unharmed:0}[v.severity])fail('해당 피해자 구조 키트 최대치 도달')}
    if(['checkpoint','bump','ramp','stair'].includes(k)&&current.some(e=>e.kind===k&&e.tile===tile))fail('이미 득점한 동일 타일입니다');if(k==='exit'&&current.some(e=>e.kind==='exit'))fail('이미 Exit Bonus 기록됨');
    event={id:String(++seed)+'-'+Date.now(),kind:k,at:now(),tile,type:body.type,terrain:body.terrain,severity:body.severity,reason:String(body.reason||'').slice(0,100)};
   }
   x.events.push(event);x.updated_at=now();return {run:x,score:score(x)};
  }
  fail('지원하지 않는 오프라인 요청: '+path);
 }
 function snapshot(data){const s=data.settings,runs=data.runs.map(x=>({...x,score:score(x)}));return {settings:s,runs,rubrics:data.rubrics,maps:data.maps,ranking:ranking(s,data.runs,data.rubrics),leaderboard:liveLeaderboard(s,data.runs),server_time:now()}}
 async function api(path,body){if(path==='/api/state')return snapshot(await read());if(path==='/api/export')return read();if(!body)fail('지원하지 않는 조회 요청');const job=serial.then(async()=>{const data=await read();const result=apply(data,path,body);await write(data);return deep(result)});serial=job.catch(()=>{});return job}
 function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
 async function downloadJSON(){const data=await read();download(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'rescue_maze_'+currentLeague+'_backup_'+new Date().toISOString().slice(0,10)+'.json')}
 function csvcell(v){let str=String(v??'');return /[",\r\n]/.test(str)?'"'+str.replace(/"/g,'""')+'"':str}
 async function downloadCSV(){const data=await read(),rank=ranking(data.settings,data.runs,data.rubrics),live=liveLeaderboard(data.settings,data.runs),lm=Object.fromEntries(live.teams.map(t=>[t.team,t]));const nr=data.settings.rounds,rows=[['Rank','Team',...Array.from({length:nr},(_,i)=>'R'+(i+1)+' raw'),...Array.from({length:nr},(_,i)=>'R'+(i+1)+' normalized'),'Excluded round','Normalized field average','Rubrics','Technical','Final','Completed','Provisional rank','Provisional average']];for(const r of rank.teams){const l=lm[r.team];rows.push([r.rank??l.rank,r.team,...r.raw,...r.normalized,l.excluded_rounds.map(n=>'R'+n).join(', '),r.field,r.rubrics,r.technical,r.final,r.ready,l.rank,l.provisional])}download(new Blob(['\ufeff'+rows.map(x=>x.map(csvcell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),'maze_rankings_'+currentLeague+'.csv')}
 return {api,downloadJSON,downloadCSV,score,ranking,liveLeaderboard,setLeague,getLeague};
})();
