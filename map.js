'use strict';
/* Round-scoped map editor. Uses the parent page's API and scoring state. */
window.MazeMap=(()=>{
 let draft=null,dirty=false,entered=false,getState=()=>null,afterSave=()=>{};
 const $=id=>document.getElementById(id);
 const labels={plain:'Plain',start:'START',silver:'Silver CP',blue:'Blue',black:'Black',red:'DZ entry',deadend:'Dead end (old annotation)',ramp_up:'Ramp ↑',ramp_down:'Ramp ↓',stairs_up:'Stairs ↑',stairs_down:'Stairs ↓',upper:'Upper',bump:'Bump',obstacle:'Obstacle',debris:'Debris'};
 const clone=x=>JSON.parse(JSON.stringify(x));
 const empty=(round,field,width=8,height=6)=>({round:Number(round),field,width,height,tiles:{},walls:{},victims:{},notes:''});
 const pos=(x,y)=>String.fromCharCode(65+x)+(y+1);
 const wallKey=(x,y,dir)=>dir==='N'?`H:${x}:${y}`:dir==='S'?`H:${x}:${y+1}`:dir==='W'?`V:${x}:${y}`:`V:${x+1}:${y}`;
 const wallRef=(x,y,dir)=>`${pos(x,y)}:${dir}`;
 // Official 2026 §3.3: a linear tile leads back to START using a consistent
 // left-hand or right-hand wall following strategy. Black tiles are virtual walls.
 // We test every initial direction for each tile; when neither hand can reach
 // the starting tile without repeating a position+heading state, it is floating.
 // This is a 2-D maze preview; multi-level connectivity requires referee review.
 const HEADINGS=[[-1,0,'W'],[0,-1,'N'],[1,0,'E'],[0,1,'S']]; // counter-clockwise order: W,N,E,S
 function computeFloors(m){
   const start=Object.keys(m.tiles).find(k=>m.tiles[k]?.kind==='start');
   const types={},w=m.width,h=m.height;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     const id=pos(x,y);if(!start){types[id]='unverified';continue;}
     if(m.tiles[id]?.kind==='black'){types[id]='blocked';continue;}
     if(id===start){types[id]='linear';continue;}
     let reaches=false;
     for(const hand of [-1,1])for(let init=0;init<4&&!reaches;init++){
       let cx=x,cy=y,d=init;const visited=new Set();
       for(let i=0;i<w*h*4+4;i++){
         if(pos(cx,cy)===start){reaches=true;break;}
         const state=`${cx},${cy},${d}`;if(visited.has(state))break;visited.add(state);
         const preference=hand===-1?[1,0,3,2]:[3,0,1,2];
         let moved=false;
         for(const turn of preference){
           const nd=(d+turn)%4,[dx,dy,edge]=HEADINGS[nd],nx=cx+dx,ny=cy+dy;
           if(nx<0||nx>=w||ny<0||ny>=h||m.walls[wallKey(cx,cy,edge)]||m.tiles[pos(nx,ny)]?.kind==='black')continue;
           cx=nx;cy=ny;d=nd;moved=true;break;
         }
         if(!moved)break;
       }
     }
     types[id]=reaches?'linear':'floating';
   }
   return types;
 }
 function syncFloors(m){
   const types=computeFloors(m);for(const [id,info] of Object.entries(m.tiles)){
     if(info.kind==='black')continue;
     info.floor=types[id]==='floating'?'floating':'linear';
   }
   return types;
 }

 const victimsOnEdge=(m,key)=>Object.entries(m.victims).filter(([k,v])=>{let [loc,d]=k.split(':'),x=loc.charCodeAt(0)-65,y=Number(loc.slice(1))-1;return wallKey(x,y,d)===key});
 const edgeInfo=(m,k)=>{const v=victimsOnEdge(m,k);return v.length?v[0][1].type==='decoy'?'D':v[0][1].type==='cognitive'?'C':v[0][1].type==='color'?'●':v[0][1].symbol:''};
 const note=t=>{$('mapStatus').textContent=t};
 const mark=()=>{dirty=true;note('저장하지 않은 변경사항이 있습니다')};
 function find(s,r,f){return (s?.maps||[]).find(m=>Number(m.round)===Number(r)&&m.field===f)}
 function rounds(s){const el=$('mapRound'),r=el.value||'1';el.innerHTML=Array.from({length:s.settings.rounds},(_,i)=>`<option value="${i+1}">Round ${i+1}</option>`).join('');el.value=Number(r)>s.settings.rounds?'1':r;}
 function choose(load=true){if(load&&dirty&&!confirm('저장하지 않은 맵 변경사항을 버리고 이동할까요?'))return false;
  const s=getState();if(!s)return false;let r=Number($('mapRound').value||1),f=$('mapField').value;
  draft=clone(find(s,r,f)||empty(r,f));syncFloors(draft);dirty=false;
  $('mapWidth').value=draft.width;$('mapHeight').value=draft.height;$('mapNotes').value=draft.notes||'';
  note(find(s,r,f)?'기기에 저장된 맵을 불러왔습니다':'아직 맵이 없는 Round/Field입니다. 새 맵을 작성하세요');draw();return true;
 }
 function changeField(){if(!choose()){$('mapRound').value=draft.round;$('mapField').value=draft.field;}}
 function drawBoard(m,node,{readonly=false,onCell=null,onWall=null,unit=69,visits={},selectedTile=null}={}){
   if(!m){node.innerHTML='<p class="small muted">맵이 없습니다. 맵 편집기에서 먼저 저장하세요.</p>';node.style.display='block';return}
   const w=m.width,h=m.height,floors=computeFloors(m);node.innerHTML='';node.style.display='grid';node.style.setProperty('--cols',w);node.style.setProperty('--rows',h);node.style.setProperty('--unit',unit+'px');
   const fragment=document.createDocumentFragment();
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     const id=pos(x,y),info=m.tiles[id]||{kind:'plain'},floor=floors[id],b=document.createElement('button');
     b.type='button';b.className=`maze-tile ${info.kind} ${floor==='floating'?'is-floating':''} ${visits[id]?'has-visit':''} ${selectedTile===id?'is-selected':''}`;b.title=`${id} · ${labels[info.kind]||info.kind} · ${floor}`;
     b.innerHTML=`<span class="coord">${id}</span><span class="kind">${labels[info.kind]||info.kind}</span><span class="small">${floor==='floating'?'Floating':floor==='unverified'?'START 필요':''}</span>${visits[id]?`<span class="visit-count" title="방문 ${visits[id]}회">${visits[id]}회</span>`:''}`;
     // Place markers on the INSIDE of the tile to which the victim belongs.
     // The adjacent canonical wall is a separate layer, and stays visibly black.
     for(const side of ['N','E','S','W']){
       const loc=`${id}:${side}`,v=m.victims[loc];if(!v)continue;
       const symbol=v.type==='letter'?(v.symbol||'L'):v.type==='cognitive'?'C':v.type==='color'?({harmed:'R',stable:'Y',unharmed:'G'}[v.severity]||'?'):'D';
       const marker=document.createElement('span');marker.className=`maze-victim-marker ${v.type} ${v.severity||''} ${side}`;
       marker.textContent=symbol;marker.title=`${loc} · ${v.type} · ${v.severity||''}`;
       marker.onclick=e=>{
         e.stopPropagation();
         if(readonly){onWall?.(loc);return;}
         if($('mapTool').value!=='victim'){$('mapTool').value='victim';$('mapVictimSide').value=side;note(`${loc}: 피해자 도구로 전환했습니다. 다시 클릭해 제거하세요.`);return;}
         delete draft.victims[loc];syncFloors(draft);mark();draw();
       };
       b.appendChild(marker);
     }
     b.onclick=()=>{if(readonly){onCell?.(id);return}
      if($('mapTool').value==='victim'){
        const side=$('mapVictimSide').value,loc=`${id}:${side}`,type=$('mapVictimType').value;
        if(draft.victims[loc]){delete draft.victims[loc];}
        else {
          if(info.kind==='black'||info.kind==='blue'||info.kind==='silver'||info.kind==='red'||['ramp_up','ramp_down','stairs_up','stairs_down','bump'].includes(info.kind)){
            note(`${id}: 공식 규정상 이 타일을 향한 벽에는 피해자를 배치할 수 없습니다.`);return;
          }
          const symbol=$('mapSymbol').value;
          const severity=type==='letter'?({'Φ':'harmed','Ψ':'stable','Ω':'unharmed','H':'harmed','S':'stable','U':'unharmed'}[symbol]):$('mapSeverity').value;
          draft.walls[wallKey(x,y,side)]=true;
          draft.victims[loc]={type,symbol,severity};
        }
        syncFloors(draft);mark();draw();return;
      }
      if($('mapTool').value!=='tile'){$('mapTool').value='tile';note('타일 도구로 전환했습니다. 다시 클릭하면 배치됩니다.');return}
      const kind=$('mapTileKind').value;
      // Re-clicking with the same tile tool clears any existing special tile.
      if(draft.tiles[id]?.kind===kind||kind==='plain')delete draft.tiles[id];
      else{if(kind==='start')for(const [k,v] of Object.entries(draft.tiles))if(v.kind==='start')delete draft.tiles[k];draft.tiles[id]={kind,floor:'linear'};}
      syncFloors(draft);mark();draw();};fragment.appendChild(b);
   }
   node.appendChild(fragment);
   const addEdge=(k,horizontal,x,y)=>{
     const b=document.createElement('button');b.type='button';b.className=`map-edge ${horizontal?'h':'v'} ${m.walls[k]?'wall':''}`;
     b.setAttribute('aria-label',k+(m.walls[k]?' 벽 있음':' 벽 없음'));b.title=k+(m.walls[k]?' · Wall':'')+(edgeInfo(m,k)?' · Victim '+edgeInfo(m,k):'');
     b.style.left=(x*unit)+'px';b.style.top=(y*unit)+'px';if(readonly){b.disabled=true}
     b.onclick=()=>{
       if(readonly){onWall?.(victimsOnEdge(m,k)[0]?.[0]);return;}
       let tool=$('mapTool').value;
       if(tool==='tile'){$('mapTool').value='wall';note('벽 도구로 전환했습니다. 다시 클릭하면 벽을 변경합니다.');return}
       if(tool==='wall') {if(draft.walls[k]){delete draft.walls[k]; for(const [loc] of victimsOnEdge(draft,k))delete draft.victims[loc];}else draft.walls[k]=true;syncFloors(draft);mark();draw();return;}
       if(tool==='victim'){note('피해자는 벽이 아닌 해당 타일 내부를 클릭하고 방향(N/E/S/W)을 선택하세요.')}
     };node.appendChild(b);
   };
   // Use exactly one canonical edge per boundary; exterior edge clicks are supported.
   for(let y=0;y<=h;y++)for(let x=0;x<w;x++)addEdge(`H:${x}:${y}`,true,x,y);
   for(let y=0;y<h;y++)for(let x=0;x<=w;x++)addEdge(`V:${x}:${y}`,false,x,y);
 }
 function findRepresentative(k,m){const [axis,xs,ys]=k.split(':'),x=+xs,y=+ys;
   if(axis==='H')return y<m.height?`${pos(x,y)}:N`:y>0?`${pos(x,y-1)}:S`:null;
   return x<m.width?`${pos(x,y)}:W`:x>0?`${pos(x-1,y)}:E`:null;
 }
 function warnings(m){const result=[];let starts=Object.values(m.tiles).filter(t=>t.kind==='start').length;
   if(starts!==1)result.push('START 타일은 정확히 1개가 권장됩니다.');
   for(let [k,info] of Object.entries(m.tiles))if(info.kind==='red'){
     let x=k.charCodeAt(0)-65,y=Number(k.slice(1))-1;
     let n=['N','E','S','W'].filter(d=>m.walls[wallKey(x,y,d)]).length;
     if(n<2)result.push(k+' 빨간색 위험구역 입구: 벽 배치 및 연결을 확인하세요.');
   }
   const ups=Object.entries(m.tiles).filter(([k,v])=>['ramp_up','stairs_up'].includes(v.kind));
   for(let [k,v] of ups){const x=k.charCodeAt(0)-65,y=Number(k.slice(1))-1;let found=false;
     for(let [dx,dy,d,opp] of [[1,0,'E','W'],[-1,0,'W','E'],[0,1,'S','N'],[0,-1,'N','S']]){
       const xx=x+dx,yy=y+dy;if(xx<0||xx>=m.width||yy<0||yy>=m.height)continue;
       if(m.tiles[pos(xx,yy)]?.kind==='upper'&&!m.walls[wallKey(x,y,d)])found=true;
     }
     if(!found)result.push(k+' 오르막: 상층 타일과 벽 없는 연결이 있는지 확인하세요.');
   }
   if(!Object.keys(m.walls).length)result.push('내부 벽을 추가하지 않았습니다.');
   result.push('자동 점검은 보조 기능입니다. 실제 통로 연결·상하층·위험구역 차폐는 사람이 확인해야 합니다.');
   return result;
 }
 function draw(){if(!draft)return;
  $('mapIdentity').textContent=`Round ${draft.round} · ${draft.field} · ${draft.width}×${draft.height}`;
  drawBoard(draft,$('mapBoard'));
  const floors=computeFloors(draft),nFloating=Object.values(floors).filter(t=>t==='floating').length,nLinear=Object.values(floors).filter(t=>t==='linear').length;const counts={};for(let v of Object.values(draft.tiles)){counts[v.kind]=(counts[v.kind]||0)+1}
  $('mapStats').innerHTML=`<b>타일 ${draft.width*draft.height}개</b><br>벽 ${Object.keys(draft.walls).length}개<br>피해자/표식 ${Object.keys(draft.victims).length}개<br><b>Linear ${nLinear} / Floating ${nFloating}</b><br>`+Object.entries(counts).map(([k,v])=>`${labels[k]||k}: ${v}`).join('<br>');
  $('mapWarnings').innerHTML=warnings(draft).map(x=>'• '+x).join('<br>');
 }
 async function save(){if(!draft)return;syncFloors(draft);draft.notes=$('mapNotes').value;
  try{await OfflineStore.api('/api/map',{map:draft});dirty=false;note('이 아이패드에 저장했습니다 · '+new Date().toLocaleTimeString());afterSave();}
  catch(e){note('저장 실패: '+e.message);alert('맵 저장 실패: '+e.message)}
 }
 function resize(){if(!draft)return;const w=Number($('mapWidth').value),h=Number($('mapHeight').value);
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<2||w>16||h<2||h>12){alert('가로 2~16, 세로 2~12 범위로 지정하세요');return}
  if((w<draft.width||h<draft.height)&&!confirm('크기를 줄이면 경계 밖 타일/벽/피해자가 삭제됩니다. 진행할까요?'))return;
  draft.width=w;draft.height=h;
  for(let p of Object.keys(draft.tiles)){if(p.charCodeAt(0)-65>=w||Number(p.slice(1))>h)delete draft.tiles[p]}
  for(let k of Object.keys(draft.walls)){const [axis,x,y]=k.split(':'),xx=Number(x),yy=Number(y);if((axis==='H'&&(xx>=w||yy>h))||(axis==='V'&&(xx>w||yy>=h)))delete draft.walls[k]}
  for(let k of Object.keys(draft.victims)){const loc=k.split(':')[0];if(loc.charCodeAt(0)-65>=w||Number(loc.slice(1))>h)delete draft.victims[k]}
  syncFloors(draft);mark();draw();
 }
 async function updateSourceMaps(){
   const league=$('copySourceLeague').value,select=$('copySourceMap'),previous=select.value;
   select.innerHTML='<option value="">저장된 맵 조회 중...</option>';
   try{
     const maps=await OfflineStore.getMapsFromLeague(league);
     select.innerHTML='';
     if(!maps.length){select.add(new Option('저장된 맵 없음',''));return}
     maps.sort((a,b)=>Number(a.round)-Number(b.round)||a.field.localeCompare(b.field));
     for(const m of maps)select.add(new Option(`Round ${m.round} / ${m.field} (${m.width}×${m.height})`,`${m.round}|${m.field}`));
     if(Array.from(select.options).some(o=>o.value===previous))select.value=previous;
   }catch(e){select.innerHTML='';select.add(new Option('맵 조회 실패',''));note('복사 원본 조회 실패: '+e.message)}
 }
 function convertMapVictims(m,sourceLeague,targetLeague){
   if(sourceLeague===targetLeague)return m;
   const sourceLetters=sourceLeague==='primary'?['H','S','U']:['Φ','Ψ','Ω'];
   const targetLetters=targetLeague==='primary'?['H','S','U']:['Φ','Ψ','Ω'];
   const severityNames={harmed:0,stable:1,unharmed:2};
   for(const v of Object.values(m.victims||{})){
     if(v.type==='letter'){
       const idx=sourceLetters.indexOf(v.symbol);
       const n=idx>=0?idx:(severityNames[v.severity]??1);
       v.symbol=targetLetters[n];
       v.severity=['harmed','stable','unharmed'][n];
     }else if(v.type==='color'||v.type==='cognitive'){
       v.type=targetLeague==='primary'?'color':'cognitive';
       // All victim severity categories carry across; visual icon changes by target league.
       v.symbol=targetLeague==='primary'?({harmed:'RED',stable:'YELLOW',unharmed:'GREEN'}[v.severity]||'RED'):({harmed:'2',stable:'1',unharmed:'0'}[v.severity]||'2');
     }
   }
   return m;
 }
 async function copy(){
   const sourceLeague=$('copySourceLeague').value,sel=$('copySourceMap').value;
   if(!sel){alert('복사할 원본 맵을 선택하세요. 먼저 원본 리그에서 맵을 저장해야 합니다.');return}
   const [round,field]=sel.split('|');
   try{
     const sourceMaps=await OfflineStore.getMapsFromLeague(sourceLeague),origin=sourceMaps.find(x=>Number(x.round)===Number(round)&&x.field===field);
     if(!origin){alert('원본 맵이 없습니다. 목록 새로고침 후 다시 선택하세요.');return}
     const targetLeague=OfflineStore.getLeague(),targetRound=Number($('mapRound').value),targetField=$('mapField').value;
     const targetSaved=find(getState(),targetRound,targetField);
     if(dirty&&!confirm('현재 편집 중인 미저장 변경 사항을 버리고 복사할까요?'))return;
     if(targetSaved&&!confirm(`${targetLeague} / Round ${targetRound} / ${targetField}에 이미 저장된 맵이 있습니다. 편집 화면에 원본을 가져올까요? \n(맵 저장을 누르기 전까지 기존 저장본은 유지됩니다.)`))return;
     const fresh=convertMapVictims(clone(origin),sourceLeague,targetLeague);
     draft={...fresh,round:targetRound,field:targetField};
     $('mapWidth').value=draft.width;$('mapHeight').value=draft.height;$('mapNotes').value=draft.notes||'';
     syncFloors(draft);mark();draw();
     note(`${sourceLeague} R${round}/${field} → ${targetLeague} R${targetRound}/${targetField} 복사됨 · 맵 저장을 눌러 확정하세요`);
   }catch(e){alert('맵 복사 실패: '+e.message);note('복사 실패: '+e.message)}
 }

 function init(getStateFunc,refreshFunc){getState=getStateFunc;afterSave=refreshFunc;
  // Always paint a default 8x6 editor grid, even before the first saved map exists.
  draft=empty(1,'M1',8,6);draw();
  $('mapRound').onchange=changeField;$('mapField').onchange=changeField;$('mapSave').onclick=save;$('mapResize').onclick=resize;$('mapCopy').onclick=copy;$('copySourceLeague').onchange=updateSourceMaps;$('copyRefresh').onclick=updateSourceMaps;updateSourceMaps();
  $('mapNew').onclick=()=>{if(!confirm('현재 맵을 비우고 다시 작성하시겠습니까? 저장 전까지 기기에 저장된 기존 맵은 유지됩니다.'))return;draft=empty(draft.round,draft.field,draft.width,draft.height);$('mapNotes').value='';syncFloors(draft);mark();draw()};
  $('mapPrint').onclick=()=>window.print();$('mapNotes').oninput=mark;
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
 }
 function onEnter(s){updateSourceMaps();if(!s){note('기기 저장소 준비 중 — 8×6 격자 미리보기');return}rounds(s);if(!entered){entered=true;choose(false)}else if(draft.round!==Number($('mapRound').value)||draft.field!==$('mapField').value)choose(false)}
 function updateRounds(s){rounds(s)}
 function renderRef(s,round,field,events=[],selectedTile=null,onVisit=null,onVictim=null){
  const m=find(s,round,field),count={};const undone=new Set(events.filter(e=>e.kind==='undo').map(e=>e.target));
  for(const e of events)if(e.kind==='visit'&&!undone.has(e.id))count[e.tile]=(count[e.tile]||0)+1;
  $('refMapInfo').textContent=m?`Round ${round} · ${field} · ${m.width}×${m.height} / 타일 클릭 = 방문 기록 (${Object.values(count).reduce((a,b)=>a+b,0)}회)`:`Round ${round} · ${field}의 저장된 맵 없음. 먼저 맵 편집기에서 저장하세요.`;
  drawBoard(m,$('refMapBoard'),{readonly:true,unit:60,visits:count,selectedTile,onCell:id=>onVisit?.(id),onWall:id=>onVictim?.(id)});
 }
 function getRefTile(s,round,field,id){const m=find(s,round,field);if(!m||!id)return null;const info=m.tiles[id]||{kind:'plain'};
 return {id,kind:info.kind||'plain',floor:computeFloors(m)[id],victims:Object.entries(m.victims).filter(([k])=>k.startsWith(id+':')).map(([key,data])=>({key,...data}))};}

 function resetForLeague(){updateSourceMaps();dirty=false;entered=false;draft=empty(1,'M1',8,6);$('mapRound').value='1';$('mapField').value='M1';const st=getState();if(st){rounds(st);choose(false)}else draw()}
 function isDirty(){return dirty}
 return{init,onEnter,updateRounds,renderRef,getRefTile,computeFloors,resetForLeague,isDirty};
})();

