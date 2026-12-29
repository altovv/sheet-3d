/* sheet-3d app: opens a CSV/TSV (file, drop, paste) or the data embedded by build.py, and wires the views together.
   Nothing leaves the page: there is no network code here, and the page's CSP blocks connections. */
(function(){
const V=window.Sheet3DViewer,Q=window.Sheet3DParse,{$t,KO,btn,setBtn,seg,icon}=V;
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const mem={get(k){try{return localStorage.getItem(k);}catch(e){return null;}},set(k,v){try{localStorage.setItem(k,v);}catch(e){}}};
const CELLS=8000,MAXFILE=20*1024*1024,COLORS=['tr','group','z','sig'];
const ERR={empty:$t('빈 표입니다','The table is empty'),nodate:$t('날짜가 든 줄이나 칸을 찾지 못했습니다','No row or column of dates was found'),short:$t('날짜가 3개 이상 필요합니다','At least 3 dates are needed'),nonum:$t('숫자가 든 행을 찾지 못했습니다','No numeric rows were found'),big:$t('20MB보다 큰 파일은 열 수 없습니다','Files over 20 MB cannot be opened')};

/* Made-up sample: ad spend → impressions → clicks → visits → orders a day later → revenue. Seeded, so it is the same every time */
function sample(){
  const N=42,D=[];for(let i=0;i<N;i++)D.push(new Date(Date.UTC(2026,1,1+i)).toISOString().slice(0,10));
  let x=20260201;const rnd=()=>(x=(x*48271)%2147483647)/2147483647,nz=a=>1+a*(rnd()+rnd()+rnd()-1.5),wk=i=>[.86,1.04,1.06,1.03,1,.98,.84][i%7],k=KO?1:1/1000;
  const rows=[['date',...(KO?['광고비','노출수','클릭수','방문자','주문수','매출','이익']:['Ad spend','Impressions','Clicks','Visitors','Orders','Revenue','Profit'])]];let pv=0;
  for(let i=0;i<N;i++){const late=Math.max(0,i-27),c=1700000*wk(i)*nz(.22)*(1+.008*i),m=c*.05*nz(.1),q=m*.018*nz(.12),v=q*1.05+380*nz(.3),o=(i?pv:v)*.0125*(1-.022*late)*nz(.12),r=o*495000*nz(.1);pv=v;
    rows.push([D[i],Math.round(c*k),Math.round(m),Math.round(q),Math.round(v),Math.max(1,Math.round(o)),Math.round(r*k),Math.round((r*.42-c)*k)]);}
  const g=KO?{광고비:2100000,방문자:2100,주문수:27,매출:13000000,이익:3700000}:{'Ad spend':2100,Visitors:2100,Orders:27,Revenue:13000,Profit:3700};
  return {csv:rows.map(r=>r.join(',')).join('\n'),name:$t('예시 데이터','Sample data'),goals:Object.fromEntries(Object.entries(g).map(([n,v])=>[n,{goal:v}])),sample:true};
}

function mount(root,embed){
  const st={data:null,name:'',sel:[],colors:{},goals:Object.create(null),days:14,lift:1,color:'tr',tilt:null,tiltF:null,avg:false,trend:false,unit:'d',view:'grid',fx:true,lo:70,hide:[]};
  root.textContent='';
  const top=el('header','top'),tl=el('div'),h1=el('h1',null,'Sheet 3D'),meta=el('div','meta'),nm=el('span','nm');meta.append(nm);tl.append(h1,meta);
  const acts=el('div','acts'),bOpen=btn('pri',null,$t('파일 열기','Open file')),bPaste=btn('',null,$t('붙여넣기','Paste')),bTheme=btn('ghost icon'),bLang=btn('ghost',null,KO?'English':'한국어');
  const file=el('input');file.type='file';file.accept='.csv,.tsv,.txt,text/csv,text/tab-separated-values';file.hidden=true;
  const light=()=>document.documentElement.dataset.theme==='light';
  const themeBtn=()=>{const l=light()?$t('어두운 화면으로','Dark theme'):$t('밝은 화면으로','Light theme');setBtn(bTheme,light()?'moon':'sun');bTheme.setAttribute('aria-label',l);bTheme.title=l;};themeBtn();
  acts.append(bLang,bTheme,bPaste,bOpen,file);top.append(tl,acts);
  const bar=el('div','bar'),mk=(id,txt,min,max,step,val)=>{const l=el('label','fld',txt),i=el('input'),o=el('output');Object.assign(i,{type:'range',id,min,max,step,value:val});l.htmlFor=id;l.append(i,o);return [l,i,o];};
  const [dL,dI,dO]=mk('s3days',$t('기간','Period'),3,31,1,14),[hL,hI,hO]=mk('s3lift',$t('높이','Height'),0,2,.1,1),[aL,aI,aO]=mk('s3tilt',$t('각도','Angle'),9,90,1,20);dO.className='days';
  const sw=(id,txt,on)=>{const l=el('label','tgl'),i=el('input');i.type='checkbox';i.className='switch';i.setAttribute('role','switch');i.id=id;i.checked=on;l.htmlFor=id;l.append(i,txt);return [l,i];};
  const [avgL,avgI]=sw('s3avg',$t('평균 높이·튄 날','Average · outliers'),false),[trL,trI]=sw('s3trend',$t('추세선','Trend line'),false),[fxL,fxI]=sw('s3fx',$t('효과','Effects'),true);
  const fld=(txt,s)=>{const d=el('div','fld');d.append(el('span',null,txt),s);return d;};
  const colS=seg($t('보기','View'),[['tr',$t('추세','Trend')],['group',$t('값','Values')],['z',$t('평균 대비','Vs average')],['sig',$t('목표 대비','Vs goal')]],'tr'),colL=fld($t('보기','View'),colS);
  const viewS=seg($t('모양','Layout'),[['grid',$t('칸 표','Grid')],['3d','3D']],'grid'),viewL=fld($t('모양','Layout'),viewS),unitS=seg($t('묶음','Group by'),[['d',$t('일','Day')],['w',$t('주','Week')]],'d'),unitL=fld($t('묶음','Group by'),unitS);
  const bPlay=btn('','play',$t('재생','Play')),bReset=btn('','target',$t('시점 초기화','Reset view'));
  const g1=el('div','grp'),g2=el('div','grp'),g2s=el('div','grp'),g3=el('div','grp end');g1.append(dL,hL,aL);g2.append(colL,avgL,trL);g2s.append(viewL,unitL,fxL);g3.append(bPlay,bReset);bar.append(g1,g2,g2s,g3);
  const pick=el('details','pick'),sum=el('summary'),sumT=el('span'),list=el('div','plist');sum.append(icon('right'),sumT);pick.append(sum,list);
  const err=el('p','err');err.hidden=true;err.setAttribute('role','alert');
  const stage=el('main','stage'),tag=el('span','sample'),pairBox=el('section','chart pair'),chartBox=el('section','chart'),sigBox=el('section','chart sgsec');
  root.append(top,err,bar,pick,stage,sigBox,pairBox,chartBox);
  const viewer=V.createViewer(stage),chart=V.createChart(chartBox),pair=V.createPair(pairBox),grid=V.createSignal(sigBox);
  let pinClick=false,drag=false,tiltKey=null,pairKey='',ver=0;
  const lookAt=spec=>{if(stage.hidden){st.view=viewS.value='3d';draw(false);}pinClick=true;setTimeout(()=>{pinClick=false;});stage.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});viewer.pin(spec);chart.focusRow(spec.rows[0]);};
  const hov=r=>{viewer.focusRow(r);chart.focusRow(r);};
  viewer.onHover(r=>chart.focusRow(r));chart.onHover(r=>viewer.focusRow(r));chart.onToggle(h=>{st.hide=h;});viewer.onPin(s=>{if(!s)chart.focusRow(null);});
  viewer.onTilt(d=>{if(drag||+aI.value===d)return;aI.value=d;paint();});grid.onFocus(hov);grid.onGo(lookAt);pair.onFocus(hov);
  /* Scatter points count from the first date of the whole table; move them into the visible period, widening it when needed */
  pair.onGo(s=>{if(!s.cells){lookAt(s);return;}const all=st.data.dates.length,need=all-Math.min(...s.cells.map(c=>c[1]));if(need>+dI.value&&+dI.value<+dI.max){dI.value=Math.min(need,+dI.max);draw(true);}
    const v0=all-Math.min(+dI.value,all),cells=s.cells.map(([r,c])=>[r,c-v0]).filter(c=>c[1]>=0);lookAt({...s,cells:cells.length?cells:null});});
  document.addEventListener('click',ev=>{if(pinClick||!viewer.pinned()||!ev.target.isConnected||stage.contains(ev.target)||ev.target.closest('dialog'))return;viewer.unpin();});

  const U={day:n=>$t(`${n}일`,n+' days'),week:n=>$t(`${n}주`,n+' weeks'),month:n=>$t(`${n}개월`,n+' months'),step:n=>$t(`${n}칸`,n+' points')};
  function paint(){
    const n=+dI.value,u=U[st.data?st.data.unit:'day'];dO.textContent=n>=+dI.max?$t('전체 ','All ')+u(n):$t('최근 ','Last ')+u(n);hO.textContent=(+hI.value).toFixed(1)+$t('배','×');aO.textContent=+aI.value>=90?$t('바로 위','Top'):aI.value+'°';
    for(const i of [dI,hI,aI])i.style.setProperty('--p',((+i.value-+i.min)/((+i.max-+i.min)||1)*100)+'%');
  }
  const guess=()=>st.guess||(st.guess=Q.guessGoals(st.data.rows));
  /* The goal of a row: set by hand first, then a row named "… goal" */
  const goalOf=r=>{const c=Object.hasOwn(st.goals,r.key)?st.goals[r.key]:null,k=guess()[r.key],dir=c&&c.dir?c.dir:Q.lowerIsBetter(r.label)?-1:1;
    if(c&&c.goal!==undefined)return c.goal>0?{vals:r.values.map(()=>c.goal),dir}:null;
    const g=k&&st.data.rows.find(x=>x.key===k);return g?{vals:g.values,dir}:null;};
  function model(){
    const by=new Map(st.data.rows.map(r=>[r.key,r]));for(const k of Object.keys(st.colors))if(!st.sel.includes(k))delete st.colors[k];
    const used=new Set(Object.values(st.colors));for(const k of st.sel)if(!Object.hasOwn(st.colors,k)){let c=0;while(used.has(c))c++;st.colors[k]=c;used.add(c);}
    /* Direction matters for the trend colors even when a row has no goal */
    return {unit:st.data.unit,dates:st.data.dates,rows:st.sel.map(k=>by.get(k)).filter(Boolean).map(r=>({key:r.key,label:r.label,ci:st.colors[r.key],group:['cost','in','cv','rev'][st.colors[r.key]%4],values:r.values,shown:r.shown,dir:(st.goals[r.key]&&st.goals[r.key].dir)||(Q.lowerIsBetter(r.label)?-1:1),goal:goalOf(r)}))};
  }
  function tiltSync(){const f=st.color==='tr';aI.min=f?9:18;const v=f?st.tiltF:st.tilt,k=f+'|'+v;if(k===tiltKey)return;tiltKey=k;viewer.setTilt(v);if(v!=null)aI.value=v;}
  function draw(keep){
    if(!st.data)return;const m=model(),day=st.data.unit==='day';
    dI.max=Math.max(3,Math.min(m.dates.length,Math.floor(CELLS/Math.max(1,m.rows.length))));if(+dI.value>+dI.max)dI.value=dI.max;
    const d=+dI.value,unit=day?st.unit:'d',has=grid.render(m,{days:d,lo:st.lo/100,unit}),g=st.color==='sig'&&st.view==='grid'&&has;
    g2s.hidden=st.color!=='sig';unitL.hidden=!day;stage.hidden=g;for(const x of [hL,aL,avgL,trL,fxL,g3])x.hidden=g;if(st.color==='tr')avgL.hidden=trL.hidden=true;
    if(!g){viewer.render(m,{days:d,lift:+hI.value,keepView:keep,avg:st.avg,color:st.color,trend:st.trend,unit,lo:st.lo/100,fx:st.fx});tiltSync();}
    chart.render(m,{days:d,hide:st.hide});
    const k=ver+'|'+JSON.stringify(st.sel);if(k!==pairKey){pairKey=k;pair.render(m,{});}
    sumT.textContent=$t(`행 고르기 · ${m.rows.length}/${st.data.rows.length}`,`Rows · ${m.rows.length} of ${st.data.rows.length}`);paint();
  }
  /* Row list: show or hide, reorder, set a goal and which direction is good */
  function fill(focus){
    const y=list.scrollTop;list.textContent='';const by=new Map(st.data.rows.map(r=>[r.key,r])),on=el('div','pcol'),off=el('div','pcol'),hid=st.data.rows.filter(r=>!st.sel.includes(r.key));
    on.append(el('h3',null,$t('보이는 행 ','Shown ')+st.sel.length));off.append(el('h3',null,$t('숨긴 행 ','Hidden ')+hid.length));
    const line=(r,i)=>{const shown=i!=null,row=el('div','pr'+(shown?' on':'')),cb=el('input'),lb=el('label',null,r.label);cb.type='checkbox';cb.checked=shown;cb.id='r'+st.data.rows.indexOf(r);lb.htmlFor=cb.id;cb.dataset.k=r.key+'|c';
      cb.addEventListener('change',()=>{st.sel=cb.checked?[...st.sel,r.key]:st.sel.filter(k=>k!==r.key);draw(false);fill(r.key+'|c');});row.append(cb,lb);if(!shown)return row;
      const mv=(ic,d,t)=>{const b=btn('ghost icon s',ic,null,r.label+' '+t);b.dataset.k=r.key+'|'+ic;b.disabled=i+d<0||i+d>=st.sel.length;b.addEventListener('click',()=>{st.sel.splice(i,1);st.sel.splice(i+d,0,r.key);draw(true);fill(r.key+'|'+ic);});return b;};
      const gi=el('input','numi'),ds=el('select'),cur=st.goals[r.key]||{},auto=guess()[r.key];Object.assign(gi,{type:'number',step:'any',min:0,value:cur.goal>0?cur.goal:'',placeholder:auto?auto.slice(0,14):$t('목표','Goal')});gi.setAttribute('aria-label',r.label+' '+$t('목표','goal'));
      for(const [v,t] of [['1',$t('높을수록 좋음','Higher is better')],['-1',$t('낮을수록 좋음','Lower is better')]]){const o=el('option',null,t);o.value=v;ds.append(o);}ds.value=String(cur.dir||(Q.lowerIsBetter(r.label)?-1:1));ds.setAttribute('aria-label',r.label+' '+$t('좋은 방향','good direction'));
      const set=()=>{const n=parseFloat(gi.value),c={dir:+ds.value};if(n>0)c.goal=n;st.goals[r.key]=c;draw(true);};gi.addEventListener('change',set);ds.addEventListener('change',set);
      row.append(gi,ds,mv('up',-1,$t('한 칸 위로','up')),mv('down',1,$t('한 칸 아래로','down')));return row;};
    st.sel.forEach((k,i)=>{const r=by.get(k);if(r)on.append(line(r,i));});hid.forEach(r=>off.append(line(r)));list.append(on,off);list.scrollTop=y;
    if(focus){const b=list.querySelector(`[data-k="${CSS.escape(focus)}"]`);if(b&&!b.disabled)b.focus({preventScroll:true});}
  }
  const fail=c=>{err.textContent=ERR[c]||ERR.nodate;err.hidden=false;};
  function load(o){
    const p=Q.parse(o.csv||'');if(p.error){fail(p.error);return false;}
    err.hidden=true;Object.assign(st,{data:p,guess:null,name:o.name||'',colors:{},goals:Object.create(null),hide:[],tilt:null,tiltF:null});V.setUnit(p.unit);ver++;tiltKey=null;
    for(const [k,g] of Object.entries(o.goals||{})){if(!g||typeof g!=='object')continue;const c={},n=Number(g.goal);if(n>0)c.goal=n;if(g.good==='down')c.dir=-1;else if(g.good==='up')c.dir=1;st.goals[k]=c;}
    const gr=new Set(Object.values(guess())),want=(o.rows||[]).filter(k=>p.rows.some(r=>r.key===k));st.sel=want.length?want:p.rows.filter(r=>!gr.has(r.key)&&!(Q.isGoalName(r.label)&&gr.size)).slice(0,8).map(r=>r.key);if(!st.sel.length)st.sel=p.rows.slice(0,8).map(r=>r.key);
    if(COLORS.includes(o.view))st.color=o.view;colS.value=st.color;const def=p.unit==='day'?14:Math.min(13,p.dates.length);dI.max=p.dates.length;dI.value=Math.max(3,Math.min(o.period>0?o.period:def,p.dates.length));
    nm.textContent=st.name;document.title=(st.name?st.name+' · ':'')+'Sheet 3D';tag.textContent=$t('예시 데이터','Sample data');if(o.sample)stage.append(tag);else tag.remove();
    draw(false);fill();return true;
  }
  async function readFile(f){if(!f)return;if(f.size>MAXFILE){fail('big');return;}
    const buf=await f.arrayBuffer();let tx;try{tx=new TextDecoder('utf-8',{fatal:true}).decode(buf);}catch(e){tx=new TextDecoder('euc-kr').decode(buf);}/* Excel in Korean Windows saves CSV as EUC-KR */
    load({csv:tx,name:f.name.replace(/\.(csv|tsv|txt)$/i,'')});}
  bOpen.addEventListener('click',()=>file.click());file.addEventListener('change',()=>{readFile(file.files[0]);file.value='';});
  addEventListener('dragover',ev=>{if([...(ev.dataTransfer?ev.dataTransfer.types:[])].includes('Files')){ev.preventDefault();root.classList.add('dropping');}});
  addEventListener('dragleave',ev=>{if(!ev.relatedTarget)root.classList.remove('dropping');});
  addEventListener('drop',ev=>{if(ev.dataTransfer&&ev.dataTransfer.files.length){ev.preventDefault();root.classList.remove('dropping');readFile(ev.dataTransfer.files[0]);}});
  const dlg=el('dialog','views'),dh=el('div','vh'),dx=btn('ghost icon','x',null,$t('닫기','Close')),ta=el('textarea'),df=el('div','vb'),go=btn('pri',null,$t('3D로 보기','Show in 3D'));dh.append(el('h2',null,$t('표 붙여넣기','Paste a table')),dx);ta.setAttribute('aria-label',$t('표 붙여넣기','Paste a table'));ta.spellcheck=false;ta.placeholder='date\tVisitors\tOrders\n2026-03-01\t1,204\t18\n2026-03-02\t1,310\t21';df.append(go);dlg.append(dh,ta,df);root.append(dlg);
  bPaste.addEventListener('click',()=>{dlg.showModal();ta.focus();});dx.addEventListener('click',()=>dlg.close());dlg.addEventListener('click',ev=>{if(ev.target===dlg)dlg.close();});go.addEventListener('click',()=>{if(load({csv:ta.value,name:$t('붙여넣은 표','Pasted table')})){ta.value='';}dlg.close();});
  bTheme.addEventListener('click',()=>{const t=light()?'dark':'light';document.documentElement.dataset.theme=t;mem.set('sheet3d-theme',t);themeBtn();draw(true);});
  bLang.addEventListener('click',()=>{mem.set('sheet3d-lang',KO?'en':'ko');location.reload();});
  dI.addEventListener('input',()=>{paint();if(+dI.value<=60)draw(true);});dI.addEventListener('change',()=>{if(+dI.value>60)draw(true);});hI.addEventListener('input',()=>draw(true));
  aI.addEventListener('input',()=>{drag=true;const v=+aI.value;if(st.color==='tr')st.tiltF=v;else st.tilt=v;paint();viewer.setTilt(v);tiltKey=(st.color==='tr')+'|'+v;});aI.addEventListener('change',()=>{drag=false;});
  avgI.addEventListener('change',()=>{st.avg=avgI.checked;draw(true);});trI.addEventListener('change',()=>{st.trend=trI.checked;draw(true);});fxI.addEventListener('change',()=>{st.fx=fxI.checked;draw(true);});
  colS.addEventListener('change',()=>{st.color=colS.value;draw(true);if(st.color==='sig'&&!model().rows.some(r=>r.goal)){pick.open=true;pick.scrollIntoView({block:'nearest'});}});
  viewS.addEventListener('change',()=>{st.view=viewS.value;draw(false);});unitS.addEventListener('change',()=>{st.unit=unitS.value;draw(false);});
  bPlay.addEventListener('click',()=>{if(viewer.playing()){viewer.stop();return;}setBtn(bPlay,'pause',$t('멈춤','Stop'));chart.reveal(0);viewer.play(c=>chart.reveal(c),()=>{chart.reveal(null);setBtn(bPlay,'play',$t('재생','Play'));});});
  bReset.addEventListener('click',()=>viewer.resetView());
  if(!(embed&&embed.csv&&load(embed))&&!st.data)load({...sample(),...(embed&&embed.csv?{}:embed||{}),sample:true});
  return {load};
}
let embed=null;const tagEl=document.getElementById('sheet3d-data');if(tagEl)try{embed=JSON.parse(tagEl.textContent);}catch(e){}
window.Sheet3D=mount(document.getElementById('app'),embed);
})();
