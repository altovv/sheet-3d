/* sheet-3d viewer: rows of dated numbers as 3D buildings, a front-facing trend view, a goal grid,
   significant row pairs as propositions, and a line chart. No network access, no dependencies besides three.js r147.
   model = {dates:[string], unit:'day'|'week'|'month'|'step', rows:[{label, group, ci, values:[number|null], shown:[string], goal:{vals:[number|null], dir:1|-1}|null}]}
   MIT License. https://github.com/altovv/sheet-3d */
(function(){
/* 화면 언어는 <html lang> 하나로 정한다. $t(한국어, 영어) */
const KO=(document.documentElement.lang||'en').startsWith('ko'),LOC=KO?'ko-KR':'en-US',$t=(k,e)=>KO?k:e;
/* 날짜 간격(일·주·월·그 밖). w 이동 평균 칸 수, K 추세를 맞추는 칸 수, per 기울기를 나타내는 기간 */
const UNITS={day:{w:7,K:14,per:7,k:['일','하루','전날','날','한 주','하루 변화'],e:['day','previous day','day','a week','daily change']},week:{w:1,K:6,per:1,k:['주','한 주','지난주','주','한 주','주간 변화'],e:['week','previous week','week','a week','weekly change']},
  month:{w:1,K:6,per:1,k:['개월','한 달','지난달','달','한 달','월간 변화'],e:['month','previous month','month','a month','monthly change']},step:{w:1,K:6,per:1,k:['칸','한 칸','앞 칸','칸','한 칸','칸별 변화'],e:['point','previous point','point','a step','change']}};
let UN=UNITS.day;const setUnit=u=>{UN=UNITS[u]||UNITS.day;};
/* 기간 글자: 7 → 「7일」 / "7 days" */
const span_=n=>KO?n+UN.k[0]:n+' '+UN.e[0]+(n===1?'':'s'),pl_=(n,w)=>n+' '+w+(n===1?'':'s');
const P=1.12,PZ0=1.62,BW=0.84,LABW=3.6,FLOOR=0.2,GROUPS=['cost','in','cv','rev','bad','zl2','zl1','z0','zh1','zh2','r1','r2','r3','yl','gn','na','td','tf','tu'],TEXT_ROOF_MAX=60;
/* 평균 대비 색: 표준점수(평균에서 표준편차 몇 배 떨어졌나)를 다섯 칸으로 */
const zGroup=z=>z<=-1.5?'zl2':z<=-.5?'zl1':z<.5?'z0':z<1.5?'zh1':'zh2';
const css=n=>getComputedStyle(document.documentElement).getPropertyValue('--'+n).trim();
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const SVG='http://www.w3.org/2000/svg';
/* 버튼 아이콘: 24 격자 선 그림 한 벌. 굵기·끝 모양이 모두 같다 */
const ICONS={play:'M8 5.5v13l10-6.5z',pause:'M9 5v14M15 5v14',plus:'M12 5v14M5 12h14',minus:'M5 12h14',up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',right:'M9 6l6 6-6 6',x:'M6 6l12 12M18 6L6 18',check:'M5 12.5l4.5 4.5L19 7',
  refresh:'M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7',link:'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  target:'M12 3v3M12 18v3M3 12h3M18 12h3M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10',
  sun:'M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8',
  moon:'M20 14.5A8.5 8.5 0 0 1 9.5 4A8.5 8.5 0 1 0 20 14.5z'};
function icon(n){const s=document.createElementNS(SVG,'svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');s.setAttribute('fill','none');s.setAttribute('stroke','currentColor');s.setAttribute('stroke-width','2');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');const p=document.createElementNS(SVG,'path');p.setAttribute('d',ICONS[n]||'');s.append(p);return s;}
/* 버튼 글자 바꾸기: 아이콘을 남긴 채 라벨만 갈아 끼운다 */
function setBtn(b,ic,text){b.textContent='';if(ic)b.append(icon(ic));if(text){const t=document.createElement('span');t.className='lb';t.textContent=text;b.append(t);}return b;}
function btn(cls,ic,text,label){const b=document.createElement('button');b.type='button';b.className='btn'+(cls?' '+cls:'');setBtn(b,ic,text);if(label){b.setAttribute('aria-label',label);b.title=label;}return b;}
/* 세그먼트: 라디오 묶음. select 처럼 .value 와 change 이벤트로 쓴다 */
let segN=0;
function seg(label,opts,val){
  const g=document.createElement('div'),nm='s3seg'+(++segN);g.className='seg';g.setAttribute('role','radiogroup');g.setAttribute('aria-label',label);
  for(const [v,t] of opts){const l=document.createElement('label'),i=document.createElement('input'),s=document.createElement('span');i.type='radio';i.name=nm;i.value=v;i.checked=v===val;s.textContent=t;l.append(i,s);g.append(l);}
  Object.defineProperty(g,'value',{get(){const c=g.querySelector('input:checked');return c?c.value:opts[0][0];},set(v){const i=[...g.querySelectorAll('input')].find(x=>x.value===String(v));if(i)i.checked=true;}});
  if(!g.querySelector('input:checked'))g.querySelector('input').checked=true;
  return g;
}

function fmtRoof(v){
  const a=Math.abs(v),s=v<0?'-':'';
  if(!KO){for(const [k,u] of [[1e9,'B'],[1e6,'M'],[1e4,'K']])if(a>=k)return s+(a/(u==='K'?1e3:k)).toFixed(a/(u==='K'?1e3:k)<100?1:0).replace(/\.0$/,'')+u;return v.toLocaleString(LOC,{maximumFractionDigits:2});}
  if(a>=1e8)return s+(a/1e8).toFixed(2).replace(/\.?0+$/,'')+'억';
  if(a>=1e6)return s+Math.round(a/1e4).toLocaleString(LOC)+'만';
  if(a>=1e4)return s+(a/1e4).toFixed(1).replace(/\.0$/,'')+'만';
  return v.toLocaleString(LOC,{maximumFractionDigits:2});
}
/* 행 색: 8가지 색을 순서대로 쓰고, 9번째부터는 같은 색에 점선·짧은 점선을 더한다 */
const lineColor=ci=>`var(--s${(ci%8)+1})`;
const lineDash=ci=>ci>=16?'1 5':ci>=8?'7 5':'';
const swatchStyle=ci=>`${ci>=16?'dotted':ci>=8?'dashed':'solid'} 3px ${lineColor(ci)}`;
const pct=(a,b)=>{if(a==null||b==null||!b)return null;return (a-b)/Math.abs(b)*100;};
const fmtPct=p=>(p>0?'+':p<0?'−':'')+Math.abs(p).toLocaleString(LOC,{maximumFractionDigits:Math.abs(p)<10?1:0})+'%';

/* 보이는 기간만 잘라 행마다 평균·흩어짐·튄 날을 구한다. 3D와 2D가 같은 값을 쓴다 */
function slice(model,days){
  const all=model.dates.length,n=Math.max(1,Math.min(days,all)),s0=all-n;
  const rows=model.rows.map(row=>{
    const vals=row.values.slice(s0),ok=vals.filter(v=>v!=null);
    const pos=ok.filter(v=>v>0),max=pos.length?Math.max(...pos):Math.max(1e-9,...ok.map(Math.abs));
    const mean=ok.length?ok.reduce((a,b)=>a+b,0)/ok.length:0;
    const sd=ok.length>1?Math.sqrt(ok.reduce((a,b)=>a+(b-mean)**2,0)/(ok.length-1)):0;
    const spike=vals.map(v=>v!=null&&ok.length>=5&&sd>0&&Math.abs(v-mean)>=2*sd?(v>mean?1:-1):0);
    return {row,vals,max,mean,sd,spike};
  });
  return {n,s0,rows,dates:model.dates.slice(s0)};
}
function prevOf(row,idx){for(let i=idx-1;i>=0;i--)if(row.values[i]!=null)return row.values[i];return null;}

/* 통계 도구: 직선 맞추기, 상관이 우연일 확률(t 분포), 이동 평균, 요일 */
function lgam(z){const c=[0.99999999999980993,676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,12.507343278686905,-0.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];if(z<.5)return Math.log(Math.PI/Math.sin(Math.PI*z))-lgam(1-z);z-=1;let x=c[0];for(let i=1;i<9;i++)x+=c[i]/(z+i);const t=z+7.5;return .5*Math.log(2*Math.PI)+(z+.5)*Math.log(t)-t+Math.log(x);}
function betacf(x,a,b){const F=1e-300;let qab=a+b,qap=a+1,qam=a-1,c=1,d=1-qab*x/qap;if(Math.abs(d)<F)d=F;d=1/d;let h=d;
  for(let m=1;m<=300;m++){const m2=2*m;let aa=m*(b-m)*x/((qam+m2)*(a+m2));d=1+aa*d;if(Math.abs(d)<F)d=F;c=1+aa/c;if(Math.abs(c)<F)c=F;d=1/d;h*=d*c;
    aa=-(a+m)*(qab+m)*x/((a+m2)*(qap+m2));d=1+aa*d;if(Math.abs(d)<F)d=F;c=1+aa/c;if(Math.abs(c)<F)c=F;d=1/d;const del=d*c;h*=del;if(Math.abs(del-1)<3e-12)break;}
  return h;}
function ibeta(x,a,b){if(x<=0)return 0;if(x>=1)return 1;const bt=Math.exp(lgam(a+b)-lgam(a)-lgam(b)+a*Math.log(x)+b*Math.log(1-x));return x<(a+1)/(a+b+2)?bt*betacf(x,a,b)/a:1-bt*betacf(1-x,b,a)/b;}
/* 상관계수 r 이 표본 n 개에서 우연히 나올 확률(양쪽) */
function pOfR(r,n){if(n<3||r==null)return 1;const df=n-2;if(Math.abs(r)>=1)return 0;const t2=r*r*df/(1-r*r);return ibeta(df/(df+t2),df/2,.5);}
function fit(xs,ys){
  const n=xs.length;if(n<3)return null;
  const mx=xs.reduce((a,b)=>a+b,0)/n,my=ys.reduce((a,b)=>a+b,0)/n;let sxx=0,sxy=0,syy=0;
  for(let i=0;i<n;i++){const dx=xs[i]-mx,dy=ys[i]-my;sxx+=dx*dx;sxy+=dx*dy;syy+=dy*dy;}
  if(!sxx)return null;const slope=sxy/sxx,r=syy?sxy/Math.sqrt(sxx*syy):0;
  return {n,slope,icept:my-slope*mx,r,r2:r*r,p:pOfR(r,n),mx,my,sx:Math.sqrt(sxx/(n-1)),sy:Math.sqrt(syy/(n-1))};
}
/* 두 줄을 lag 만큼 어긋나게(b 가 lag 일 뒤) 짝지어 맞춘다 */
function pairUp(a,b,lag){const xs=[],ys=[],ix=[];for(let i=0;i<a.length;i++){const j=i+lag;if(j<0||j>=b.length||a[i]==null||b[j]==null)continue;xs.push(a[i]);ys.push(b[j]);ix.push(j);}return {xs,ys,ix};}
const diffs=v=>v.map((x,i)=>{if(x==null||!i)return null;for(let k=i-1;k>=0;k--)if(v[k]!=null)return x-v[k];return null;});
function movAvg(v,w){return v.map((_,i)=>{let s=0,c=0;for(let k=Math.max(0,i-w+1);k<=i;k++)if(v[k]!=null){s+=v[k];c++;}return c>=Math.ceil(w/2)&&v[i]!=null?s/c:null;});}
const WD='일월화수목금토';
/* 날짜 글자에서 요일을 구한다. 해가 없으면 올해(미래면 작년)로 보고, 하루씩 이어진 날짜일 때만 쓴다 */
function weekdays(dates){
  if(UN!==UNITS.day)return null;
  let out=dates.map(s=>{const m=String(s).match(/\(([일월화수목금토])\)/);return m?WD.indexOf(m[1]):null;});
  if(out.some(v=>v==null)){
    const md=dates.map(s=>{s=String(s).trim();let m=s.match(/^(\d{4})[-./]\s?(\d{1,2})[-./]\s?(\d{1,2})/);if(m)return [+m[1],+m[2],+m[3]];m=s.match(/^(\d{1,2})[-./](\d{1,2})/)||s.match(/^(\d{1,2})월\s?(\d{1,2})일/);return m?[null,+m[1],+m[2]]:null;});
    if(!md.length||md.some(x=>!x))return null;
    const now=new Date(),last=md[md.length-1];let y=last[0]??now.getFullYear();
    if(last[0]==null&&new Date(y,last[1]-1,last[2])>new Date(now.getTime()+31*864e5))y--;
    out=[];
    for(let i=md.length-1;i>=0;i--){const [yy,m,d]=md[i];if(yy!=null)y=yy;else if(i<md.length-1&&m>md[i+1][1])y--;const dt=new Date(y,m-1,d);if(dt.getMonth()!==m-1)return null;out[i]=dt.getDay();}
  }
  let ok=0;for(let i=1;i<out.length;i++)if(out[i]===(out[i-1]+1)%7)ok++;
  return out.length>=8&&ok>=(out.length-1)*.8?out:null;
}
const fmtNum=v=>{if(v==null||!Number.isFinite(v))return '–';const a=Math.abs(v);return a>=1e4?fmtRoof(v):v.toLocaleString(LOC,{maximumFractionDigits:a<10?2:a<100?1:0});};
const fmtSigned=v=>(v>0?'+':v<0?'−':'')+fmtNum(Math.abs(v));

/* 목표 대비: 달성률 = 실적 ÷ 목표(낮을수록 좋은 행은 목표 ÷ 실적). 신호 0 미달 · 1 주의(lo 이상) · 2 달성(100% 이상).
   행마다 날짜별 신호·연속 횟수와 주(월~일) 묶음을 구한다. 3D·표가 같은 값을 쓴다 */
const SG=['r','y','g'],SGN=KO?['미달','주의','달성']:['Missed','Close','Met'];
function rateOf(v,g,dir){if(v==null||g==null||!(g>0))return null;if(dir<0)return v<=0?9.99:Math.min(9.99,g/v);return Math.min(9.99,Math.max(0,v)/g);}
const lvlOf=(r,lo)=>r==null?null:r>=1?2:r>=lo?1:0;
/* 표시는 내림한다: 99.6%를 「100%」로 적으면 주의 색과 어긋난다 */
const pc=r=>r==null?'–':r>=9.99?'999%+':Math.floor(r*100+1e-6)+'%';
/* 주 나누기: 요일을 알면 월요일에서 끊고, 모르면 가장 최근 날부터 7일씩 끊는다 */
function weeksOf(dates){
  if(UN!==UNITS.day)return {wd:null,weeks:[]};
  const wd=weekdays(dates),n=dates.length,weeks=[];let c0=0;
  for(let i=1;i<=n;i++)if(i===n||(wd?wd[i]===1:(n-i)%7===0)){weeks.push({c0,c1:i-1,full:wd?wd[c0]===1&&wd[i-1]===0:i-c0===7});c0=i;}
  return {wd,weeks};
}
function signal(S,lo=.7){
  const W=weeksOf(S.dates);
  const rows=S.rows.map(s=>{
    const G=s.row.goal;if(!G||!Array.isArray(G.vals))return null;
    const dir=G.dir<0?-1:1,gv=G.vals.slice(S.s0),rate=s.vals.map((v,i)=>rateOf(v,gv[i],dir)),lvl=rate.map(r=>lvlOf(r,lo));
    /* 연속 횟수: 값이 없는 날은 건너뛰고 센다 */
    const runs=t=>{let c=0;return lvl.map(l=>{if(l==null)return 0;c=l===t?c+1:0;return c;});},red=runs(0),grn=runs(2);
    let last=-1;for(let i=lvl.length-1;i>=0;i--)if(lvl[i]!=null){last=i;break;}
    /* 주간 달성률 = 그 주 실적 합 ÷ 같은 날들의 목표 합. 진행 중인 주는 실적이 있는 날까지만 비교한다 */
    let wc=0,lw=-1;
    const weeks=W.weeks.map((w,k)=>{let a=0,g=0,c=0;for(let i=w.c0;i<=w.c1;i++)if(rate[i]!=null){a+=s.vals[i];g+=gv[i];c++;}
      const r=c?rateOf(a,g,dir):null,l=lvlOf(r,lo);if(l!=null){wc=l===0?wc+1:0;lw=k;}
      return {...w,a,g,c,rate:r,lvl:l,red:l===0?wc:0,open:k===W.weeks.length-1&&!w.full};});
    return {dir,gv,rate,lvl,red,grn,last,weeks,lw,now:last<0?null:{i:last,rate:rate[last],lvl:lvl[last],red:red[last],grn:grn[last]}};
  });
  const cnt=[0,0,0];rows.forEach(x=>{if(x&&x.now)cnt[x.now.lvl]++;});
  return {rows,weeks:W.weeks,wd:W.wd,cnt,any:rows.some(Boolean)};
}
/* 주로 묶기: 보이는 기간을 주 단위 모델로 합친다. % 로 적힌 행은 평균, 나머지는 합.
   주간 달성률은 날짜 단위 signal() 과 같아야 하므로, 목표가 있는 날끼리만 비교한 비율(ac ÷ g)이 그대로 나오도록 주 목표를 실적 합에 맞춰 늘린다 */
function weekly(model,days){
  const S=slice(model,days),{weeks}=weeksOf(S.dates),d2w=[];weeks.forEach((w,k)=>{for(let i=w.c0;i<=w.c1;i++)d2w[i]=k;});
  const md=x=>String(x).replace(/^(\d{4})[-./]\s?/,'').replace(/-/g,'/'),lab=w=>{const a=md(S.dates[w.c0]),b=md(S.dates[w.c1]);return w.c1>w.c0?a+'~'+(a.split('/')[0]===b.split('/')[0]?b.replace(/^\d+\//,''):b):a;};
  const rows=S.rows.map(s=>{
    const row=s.row,G=row.goal,gv=G?G.vals.slice(S.s0):null,avg=(row.shown||[]).some(t=>/%/.test(t||'')),values=[],gvals=[],shown=[];
    weeks.forEach(w=>{let a=0,c=0,g=0,gc=0,ac=0;for(let i=w.c0;i<=w.c1;i++){const v=s.vals[i];if(v==null)continue;a+=v;c++;if(gv&&gv[i]>0){g+=gv[i];gc++;ac+=v;}}
      const v=c?(avg?a/c:a):null,g0=gc?(avg?g/gc:g):null;values.push(v);gvals.push(g0==null?null:ac>0&&a>0?g0*(avg?(a/c)/(ac/gc):a/ac):g0);shown.push(v==null?'':fmtNum(v)+(avg?'%':''));});
    return {...row,values,shown,goal:G?{...G,vals:gvals}:null};
  });
  return {model:{dates:weeks.map(lab),rows},d2w,end:weeks.map(w=>w.c1),n:weeks.length};
}

/* 추세: 행마다 최근 며칠 평균(시트에 날짜가 14일 이상이면 7일, 짧으면 3일)이 그 며칠 전 평균보다 3% 넘게 나빠지면 빨강, 좋아지면 초록, 아니면 회색(7일이면 이번 주 평균 대 지난주 평균).
   최근 14일(짧으면 전체)에 직선을 맞춰 한 주(7일)에 평균 몇 % 움직이는지 구하고, 5% 넘게 나빠지면 「나빠짐」 행이다.
   평균과 직선은 화면에 보이는 기간이 아니라 시트 전체 날짜로 구한다(기간을 7일로 줄여도 판정이 바뀌지 않는다).
   낮을수록 좋은 행(목표에서 「낮을수록 좋음」)은 방향을 뒤집는다 */
const TR_CUT=.03,TR_WK=.05,TRN=KO?['나빠짐','비슷','좋아짐']:['Worse','Flat','Better'];
const fmtWk=x=>(Math.abs(x)<TR_WK?'→ ':x>0?'▲ ':'▼ ')+(Math.abs(x)>3?'300%+':Math.abs(x*100).toLocaleString(LOC,{maximumFractionDigits:Math.abs(x)<.1?1:0})+'%');
/* 한 주 변화율: 맞춘 직선의 가운데 한 주에서, 주 끝 값이 주 처음 값보다 몇 % 달라졌나. x = 한 주 기울기 ÷ 평균.
   기울기를 평균으로 바로 나누면 「122% 감소」 같은 없는 숫자가 나온다. 0 이상인 값은 100% 넘게 줄지 않게 막는다 */
function weekRate(x,pos){const r=x>=1.99?9.99:x/(1-x/2);return pos?Math.max(-1,r):Math.max(-9.99,r);}
function trendRows(S){
  const all=S.s0+S.n,D=UN===UNITS.day,w=D?(all>=14?7:3):UN.w,K=Math.min(all,UN.K);
  const rows=S.rows.map(s=>{
    const dir=(s.row.goal?s.row.goal.dir:s.row.dir)<0?-1:1,full=s.row.values.slice(0,all),maAll=movAvg(full,w);
    const ch=maAll.map((a,i)=>{const b=i>=w?maAll[i-w]:null;return a==null||!b?null:(a-b)/Math.abs(b);}).slice(S.s0),ma=maAll.slice(S.s0);
    const g=ch.map(c=>c==null?'tf':c*dir<=-TR_CUT?'td':c*dir>=TR_CUT?'tu':'tf');
    const xs=[],ys=[];for(let i=all-K;i<all;i++)if(full[i]!=null){xs.push(i);ys.push(full[i]);}
    const f=ys.length>=(D?5:4)?fit(xs,ys):null,base=ys.length?ys.reduce((a,b)=>a+Math.abs(b),0)/ys.length:0;
    const wk=f&&base?weekRate(f.slope*UN.per/base,ys.every(v=>v>=0)):null,adj=wk==null?null:wk*dir;
    const st=adj==null?-1:adj<=-TR_WK?0:adj>=TR_WK?2:1;
    /* 높이 자리(0~1): 보이는 기간 이동 평균의 최저~최고. 거의 안 움직인 행이 크게 출렁여 보이지 않게 폭을 평균의 20% 밑으로 줄이지 않는다 */
    const ok=ma.filter(v=>v!=null),lo=Math.min(...ok),hi=Math.max(...ok),mid=(lo+hi)/2,sp=Math.max(hi-lo,Math.abs(mid)*.2,1e-9),pos=ma.map(v=>v==null?null:.12+.76*((v-mid)/sp+.5));
    return {dir,ma,ch,g,wk,adj,st,k:ys.length,pos};
  });
  return {rows,w,K,anyBad:rows.some(x=>x.st===0)};
}

const missRun=(n,u)=>KO?`${n}${u} 연속 미달`:`Missed ${pl_(n,u)} in a row`;
function createViewer(stage){
  const PAL={};for(const g of GROUPS)PAL[g]=[css(g+'-body'),css(g+'-roof'),css(g+'-win')];
  const ov=document.createElement('div');ov.className='ov';
  const tip=document.createElement('div');tip.className='tip';tip.setAttribute('role','status');
  const now=document.createElement('div');now.className='now';now.hidden=true;
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  stage.append(renderer.domElement,ov,tip,now);
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(18,1,0.5,4000);
  const controls=new THREE.OrbitControls(camera,renderer.domElement);
  /* 지도처럼: 끌면 판 위를 이동, Shift·오른쪽 끌기는 돌리기. 손가락 하나는 이동, 둘은 벌려 확대·돌리기 */
  Object.assign(controls,{enableDamping:true,dampingFactor:.08,minPolarAngle:0,maxPolarAngle:1.25,minAzimuthAngle:-1.1,maxAzimuthAngle:1.1,screenSpacePanning:false,enableZoom:false});
  controls.mouseButtons={LEFT:THREE.MOUSE.PAN,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:THREE.MOUSE.ROTATE};
  controls.touches={ONE:THREE.TOUCH.PAN,TWO:THREE.TOUCH.DOLLY_ROTATE};
  scene.add(new THREE.HemisphereLight(new THREE.Color(css('surface')),new THREE.Color(css('ground')),.72));
  const sun=new THREE.DirectionalLight(new THREE.Color(css('sky')),.62);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.radius=4;
  scene.add(sun,sun.target);
  const accent=new THREE.Color(css('accent')),noGlow=new THREE.Color(0);
  /* 마우스 휠은 페이지를 내리고, 확대·축소는 ⌘/Ctrl+휠(트랙패드 두 손가락 벌리기 포함)로 커서 자리를 향해 한다 */
  const MOD=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘':'Ctrl';
  const hint=document.createElement('div');hint.className='hint';stage.append(hint);
  let hintT=0,dragHinted=false;
  const say=t=>{hint.textContent=t;hint.classList.add('on');clearTimeout(hintT);hintT=setTimeout(()=>hint.classList.remove('on'),1600);};
  stage.addEventListener('wheel',()=>{controls.enableZoom=false;},{capture:true,passive:true});
  stage.addEventListener('pointerdown',ev=>{
    controls.enableZoom=ev.pointerType==='touch';
    if(ev.pointerType==='mouse'&&ev.button===0&&!ev.shiftKey&&!dragHinted){dragHinted=true;say($t('Shift 누른 채 끌면 돌리기 · 두 번 누르면 그 자리 확대','Shift-drag to rotate · double-click to zoom in'));}
  },{capture:true});
  const zbar=document.createElement('div');zbar.className='zbar';
  const zIn=document.createElement('button'),zOut=document.createElement('button');
  zIn.type=zOut.type='button';zIn.className=zOut.className='zb';zIn.append(icon('plus'));zOut.append(icon('minus'));
  zIn.title=$t('확대','Zoom in');zOut.title=$t('축소','Zoom out');zIn.setAttribute('aria-label',zIn.title);zOut.setAttribute('aria-label',zOut.title);zbar.append(zIn,zOut);stage.append(zbar);
  const zleg=document.createElement('div');zleg.className='zleg';zleg.hidden=true;
  {const a=document.createElement('span');a.textContent=$t('평균보다 낮음','Below average');zleg.append(a);for(const g of ['zl2','zl1','z0','zh1','zh2']){const i=document.createElement('i');i.style.background=`var(--${g}-body)`;zleg.append(i);}const b=document.createElement('span');b.textContent=$t('높음','Above');zleg.append(b);}
  stage.append(zleg);
  /* 목표 대비: 범례, 요약 줄(가장 최근 날 기준 미달·주의·달성 행 수), 가장자리 경보 */
  const sleg=document.createElement('div');sleg.className='zleg';sleg.hidden=true;stage.append(sleg);
  const sgsum=document.createElement('div');sgsum.className='sgsum';sgsum.hidden=true;stage.append(sgsum);
  const alarm=document.createElement('div');alarm.className='alarm';alarm.setAttribute('aria-hidden','true');stage.append(alarm);
  const SGC=()=>['sg-red','sg-yel','sg-grn'].map(n=>new THREE.Color(css(n)));
  /* 빛 무리·연기 그림: 가운데가 밝고 가장자리로 사라지는 원 하나를 효과마다 색만 바꿔 쓴다 */
  const dotTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();

  const winTex={};
  for(const g of GROUPS){
    const [body,,win]=PAL[g],c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
    x.fillStyle=body;x.fillRect(0,0,128,128);
    for(let f=0;f<4;f++)for(let w=0;w<4;w++){const lit=g==='gn'?((f*3+w)%4)!==0:/^r[23]$/.test(g)?false:((f*7+w*3+g.length)%5)===0;x.fillStyle=lit?css('lit'):win;x.globalAlpha=lit?1:.55;x.fillRect(10+w*29,f*32+9,18,14);}
    x.globalAlpha=.25;x.fillStyle=css('shade');for(let f=0;f<4;f++)x.fillRect(0,f*32+30,128,2);
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;winTex[g]=t;
  }
  function roofTex(text,[,roof,win],dim){
    const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
    x.fillStyle=roof;x.fillRect(0,0,256,256);x.strokeStyle=win;x.globalAlpha=.35;x.lineWidth=10;x.strokeRect(5,5,246,246);x.globalAlpha=1;
    let s=104;const font=()=>`800 ${s}px "Pretendard Variable",Pretendard,sans-serif`;x.font=font();
    while(x.measureText(text).width>224&&s>30){s-=4;x.font=font();}
    x.fillStyle=dim?css('bad-win'):css('paper-ink');x.textAlign='center';x.textBaseline='middle';x.fillText(text,128,136);
    const t=new THREE.CanvasTexture(c);t.anisotropy=8;return t;
  }

  let front=false,labW=LABW,cellX=P,vals2=[],growMore=0,arrows=[],fxFlag=true,hoverRow=null,hideT=0,PZ=PZ0,TALL=3.4,lastW=0,lastH=0,moved=false,world=null,bodies=[],extras=[],strips=[],floors=[],fxs=[],labels=[],dates=[],growT0=0,stagger=0,camDirty=true,ptrDirty=false,bodyDirty=true,playN=0,playStep=-1,onStep=null,onEnd=null,W=0,H=0,x0=0,z0=0,sel=null,fitted=false,focus=null,cur=null,hoverCb=null,span=10,zAnim=null;
  function dispose(o){o.traverse(n=>{if(n.geometry)n.geometry.dispose();const m=n.material;if(m)(Array.isArray(m)?m:[m]).forEach(mm=>{if(mm.map&&mm.map!==dotTex)mm.map.dispose();mm.dispose();});});}

  function render(model,{days=14,lift=1,keepView=false,avg=false,color='group',trend=false,unit='d',lo=.7,fx=true}={}){
    const keep=pinS&&cur?{labels:pinS.rows.map(r=>cur.model.rows[r]&&cur.model.rows[r].label),dates:pinS.cols&&pinS.cols.map(c=>cur.S.dates[c]),cells:pinS.cells&&pinS.cells.map(([r,c])=>[cur.model.rows[r]&&cur.model.rows[r].label,cur.S.dates[c]]),text:pinS.text}:null;
    clearPinGfx();pinS=pinSet=null;accent.set(css('accent'));
    if(world){scene.remove(world);dispose(world);}
    world=new THREE.Group();scene.add(world);bodies=[];extras=[];strips=[];sel=null;tip.classList.remove('on');focus=null;hoverRow=null;
    stopPlay(true);
    /* 목표 대비에서 「주」로 묶으면 주 단위 모델로 바꿔 그린다. 밖에서 들어오는 날짜 칸 번호는 toView 가 주 번호로 옮긴다 */
    const sigOn=color==='sig',trOn=color==='tr',dark=sigOn||trOn,map=sigOn&&unit==='w'?weekly(model,days):null;if(map){model=map.model;days=map.n;}
    const S=slice(model,days),n=S.n,s0=S.s0,R=model.rows,SG_=sigOn?signal(S,lo):null,TR=trOn?trendRows(S):null,U=map?$t('주','week'):$t(UN.k[0],UN.e[0]);cur={model,S,map,sig:SG_,tr:TR,U};
    floors=[];fxs=[];arrows=[];vals2=[];fxFlag=fx;stage.classList.toggle('sig',dark);stage.classList.toggle('front',trOn);
    /* 추세는 정면 배치로 따로 그린다. 카메라 화각·기울기 한계도 배치마다 다르다 */
    const flip=front!==trOn;front=trOn;if(flip)fitted=false;camera.fov=front?30:18;controls.maxPolarAngle=front?1.42:1.25;labW=front?0:LABW;cellX=front?CX(R.length):P;growMore=front&&!keepView&&!reduce?600:0;
    ov.textContent='';labels=[];dates=[];
    if(front)frontScene(S,TR,lift);else{
    const sgc=sigOn?SGC():null,boardC=new THREE.Color(css(dark?'sg-board':'paper'));
    const textRoof=n<=TEXT_ROOF_MAX&&n*R.length<=600;
    PZ=PZ0*Math.max(1,Math.sqrt(n/16));
    W=n*P;H=Math.max(1,R.length)*PZ;x0=-W/2+P/2;z0=-H/2+PZ/2;
    const board=new THREE.Mesh(new THREE.BoxGeometry(W+LABW+.8,.3,H+1.8),new THREE.MeshStandardMaterial({color:boardC,roughness:.95}));
    board.position.set(-LABW/2,-.15,.4);board.receiveShadow=true;world.add(board);
    const lines=[];
    for(let r=0;r<=R.length;r++){const z=-H/2+r*PZ;lines.push(-W/2-LABW,.003,z,W/2,.003,z);}
    if(n<=TEXT_ROOF_MAX)for(let c=0;c<=n;c++){const x=-W/2+c*P;lines.push(x,.003,-H/2,x,.003,H/2);}
    const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(lines,3));
    world.add(new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:new THREE.Color(css(dark?'sg-line':'paper-line'))})));
    /* 기간이 길면 판이 길어지는 만큼 빌딩도 높여 스카이라인으로 보이게 한다 */
    const tall=3.4*Math.max(1,Math.sqrt(n/16));TALL=tall;
    const hOf=(v,max)=>v<=0?.04:.18+tall*lift*(v/max);
    
    if(sigOn){sleg.textContent='';for(const [k,t] of [['lamp r',SGN[0]],['lamp y',$t(Math.round(lo*100)+'% 이상',Math.round(lo*100)+'% or more')],['lamp g',SGN[2]]]){const i=document.createElement('i');i.className=k;const sp=document.createElement('span');sp.textContent=t;sleg.append(i,sp);}}
    S.rows.forEach(({row,vals,max:max0,mean,sd,spike},r)=>{
      const z=z0+r*PZ;
      /* 목표 대비 3D 는 빌딩 색으로만 신호를 보인다. 목표 테두리·빈 뼈대는 앞줄이 뒷줄을 가려 뺐다(달성률은 칸 표에서 읽는다) */
      const X=SG_&&SG_.rows[r],max=max0;
      const strip=new THREE.Mesh(new THREE.PlaneGeometry(LABW-.2,PZ-.12),new THREE.MeshStandardMaterial({color:dark?css('sg-strip'):PAL[row.group][1],roughness:1}));
      strip.rotation.x=-Math.PI/2;strip.position.set(-W/2-LABW/2,.004,z);strip.receiveShadow=true;world.add(strip);strips.push(strip);
      const share={};const shared=!textRoof;
      const ranked=vals.filter(v=>v!=null).sort((a,b)=>b-a);
      vals.forEach((v,i)=>{
        if(v==null)return;
        const zs=sd>0?(v-mean)/sd:0,lv=X?X.lvl[i]:null,g=sigOn?(lv==null?'na':lv===2?'gn':lv===1?'yl':'r'+Math.min(3,X.red[i]||1)):color==='z'?zGroup(zs):v<0?'bad':row.group,pal=PAL[g],flat=v<=0;
        /* 평균 높이를 켜면 평균을 넘은 빌딩만 또렷하게, 나머지는 반투명하게 */
        const low=avg&&v<=mean;
        const h=hOf(v,max),floors=Math.max(1,Math.round(h/FLOOR));
        /* 긴 기간에는 같은 행·같은 층수 빌딩끼리 재질을 나눠 써서 그리는 횟수를 줄인다 */
        const sk=g+'|'+floors+'|'+low,tk=g+'|'+low;
        let side=shared&&share['s'+sk];
        if(!side){side=new THREE.MeshStandardMaterial({map:winTex[g].clone(),roughness:.82});side.map.repeat.set(1,floors/4);side.map.needsUpdate=true;if(shared)share['s'+sk]=side;}
        let top=shared&&share['t'+tk];
        if(!top){top=textRoof?new THREE.MeshStandardMaterial({map:roofTex(fmtRoof(v),pal,g==='bad'),roughness:.9}):new THREE.MeshStandardMaterial({color:pal[1],roughness:.9});if(shared)share['t'+tk]=top;}
        let bot=shared&&share['b'+tk];
        if(!bot){bot=new THREE.MeshStandardMaterial({color:pal[0]});if(shared)share['b'+tk]=bot;}
        const m=new THREE.Mesh(new THREE.BoxGeometry(BW,h,BW),[side,side,top,bot,side,side]);
        m.position.set(x0+i*P,h/2,z);m.castShadow=!flat;m.receiveShadow=true;
        m.userData={row,ri:r,col:i,v,h,flat,shared,low,date:model.dates[s0+i],shown:row.shown?row.shown[s0+i]:null,prev:prevOf(row,s0+i),mean,spike:spike[i],rank:ranked.indexOf(v)+1,cnt:ranked.length,goal:X?X.gv[i]:null,rate:X?X.rate[i]:null,lvl:lv,red:X?X.red[i]:0};
        world.add(m);bodies.push(m);
        if(avg&&spike[i]){
          const pin=new THREE.Mesh(new THREE.ConeGeometry(.24,.46,16),new THREE.MeshStandardMaterial({color:accent,emissive:accent,emissiveIntensity:.35,roughness:.5}));
          pin.rotation.x=Math.PI;pin.userData={ri:r,col:i,base:h+.55,pin:true};pin.position.set(x0+i*P,h+.55,z);world.add(pin);extras.push(pin);
        }
      });
      if(X)sigRow(X,r,z,v=>hOf(v,max),sgc,boardC,!!map,fx);
      if(avg&&vals.some(v=>v!=null)){
        const hm=hOf(mean,max);
        const glass=new THREE.Mesh(new THREE.PlaneGeometry(W-.12,Math.min(PZ-.22,BW+.6)),new THREE.MeshBasicMaterial({color:new THREE.Color(css('surface')),transparent:true,opacity:.42,depthWrite:false,side:THREE.DoubleSide}));
        glass.rotation.x=-Math.PI/2;glass.position.set(0,hm,z);glass.renderOrder=2;
        const edge=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(W-.12,Math.min(PZ-.22,BW+.6))),new THREE.LineBasicMaterial({color:accent,transparent:true,opacity:.9}));
        glass.add(edge);glass.userData={ri:r,glass:true,base:hm};world.add(glass);extras.push(glass);
      }
      /* 추세선: 최근 며칠 평균(기간이 14일 이상이면 7일, 짧으면 3일)을 행 색 관으로 잇는다 */
      if(trend&&n>=5){
        const w=n>=14?7:3,ma=movAvg(vals,w),pts=[];
        ma.forEach((a,i)=>{if(a!=null)pts.push(new THREE.Vector3(x0+i*P,hOf(a,max)+.06,z));});
        if(pts.length>=2){
          const tube=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),Math.min(1200,pts.length*6),Math.min(.3,.09*Math.max(1,Math.sqrt(n/16))),8,false),new THREE.MeshBasicMaterial({color:new THREE.Color(css('s'+((row.ci||0)%8+1)))}));
          tube.userData={ri:r,trend:true,w};tube.renderOrder=3;world.add(tube);extras.push(tube);
        }
      }
    });
    }
    zleg.hidden=color!=='z';sleg.hidden=!sigOn;
    span=Math.max(W+labW,H)+6;
    Object.assign(sun.shadow.camera,{left:-span/2,right:span/2,top:span/2,bottom:-span/2,near:1,far:Math.max(120,span*2)});sun.shadow.camera.updateProjectionMatrix();
    sun.position.set(-span*.35,26+span*.1,span*.45);
    growT0=reduce?-1e9:performance.now();camDirty=bodyDirty=true;
    if(!front)R.forEach((row,r)=>{
      const d=document.createElement('div');d.className='rl';
      const sw=document.createElement('i');sw.className='sw';sw.style.borderTop=swatchStyle(row.ci||0);d.append(sw);
      const b=document.createElement('b');b.textContent=row.label;d.append(b);
      const X=SG_&&SG_.rows[r];
      if(X&&X.now){const l=document.createElement('i');l.className='lamp '+SG[X.now.lvl];const sp=document.createElement('span');sp.textContent=$t('달성률 ','Goal ')+pc(X.now.rate)+(X.now.lvl===0&&X.now.red>=2?' · '+missRun(X.now.red,U):'');d.append(l,sp);}
      if(avg){const s=S.rows[r],ok=s.vals.filter(v=>v!=null);if(ok.length){const sp=document.createElement('span');sp.textContent=$t('평균 ','Average ')+fmtNum(s.mean)+$t(' · 넘은 '+UN.k[3]+' ',' · above on ')+ok.filter(v=>v>s.mean).length+'/'+ok.length;d.append(sp);}}
      ov.append(d);labels.push({el:d,r,p:new THREE.Vector3(-W/2-.2,0,z0+r*PZ+.2)});
    });
    if(!front)for(let i=0;i<n;i++){const d=document.createElement('div');d.className='dl';d.textContent=fmtDate(model.dates[s0+i]);ov.append(d);dates.push({el:d,p:new THREE.Vector3(x0+i*P,0,H/2+.5)});}
    sgsum.hidden=!dark;alarm.classList.toggle('on',!!(sigOn&&fx&&SG_.rows.some(x=>x&&x.now&&x.now.lvl===0&&x.now.red>=3)||trOn&&fx&&TR.anyBad));
    if(trOn){
      sgsum.textContent='';const dt=document.createElement('span');dt.className='dt';dt.textContent=$t(`최근 ${span_(TR.K)} 추세 · ${UN.k[4]} 평균 변화`,`Last ${span_(TR.K)} · average change ${UN.e[3]}`);sgsum.append(dt);
      [0,1,2].forEach(l=>{const rs=[];TR.rows.forEach((x,r)=>{if(x.st===l)rs.push(r);});
        const b=document.createElement('button'),i=document.createElement('i');b.type='button';b.className='sgb';b.disabled=!rs.length;b.setAttribute('aria-label',$t(`${TRN[l]} ${rs.length}개 행 표시`,`Show ${rs.length} rows: ${TRN[l]}`));
        i.className='lamp'+(l===0?' r':l===2?' g':'');b.append(i,TRN[l]+' '+rs.length);
        b.addEventListener('click',()=>pin({rows:rs,text:$t(`최근 ${span_(TR.K)} ${TRN[l]} ${rs.length}개 행`,`${TRN[l]} over the last ${span_(TR.K)}: ${pl_(rs.length,'row')}`)}));sgsum.append(b);});
    }
    if(sigOn){
      sgsum.textContent='';const dt=document.createElement('span');dt.className='dt';sgsum.append(dt);
      if(!SG_.any)dt.textContent=$t('목표를 정한 행이 없습니다','No row has a goal yet');
      else{
        let li=-1;SG_.rows.forEach(x=>{if(x&&x.now)li=Math.max(li,x.now.i);});dt.textContent=li>=0?fmtDate(S.dates[li]):'';
        [0,1,2].forEach(l=>{
          const rs=[];SG_.rows.forEach((x,r)=>{if(x&&x.now&&x.now.lvl===l)rs.push(r);});
          const b=document.createElement('button'),i=document.createElement('i');b.type='button';b.className='sgb';b.disabled=!rs.length;b.setAttribute('aria-label',$t(`${SGN[l]} ${rs.length}개 행 표시`,`Show ${rs.length} rows: ${SGN[l]}`));
          i.className='lamp '+SG[l];b.append(i,SGN[l]+' '+rs.length);
          b.addEventListener('click',()=>pin({rows:rs,cells:rs.map(r=>[r,SG_.rows[r].now.i]),text:$t(`가장 최근 ${U} ${SGN[l]} ${rs.length}개 행`,`${SGN[l]} in the latest ${U}: ${pl_(rs.length,'row')}`)}));sgsum.append(b);
        });
      }
    }
    /* 기간·행 수가 바뀌어 판 크기가 달라지면 시점을 다시 맞춘다 */
    const sized=W===lastW&&H===lastH;lastW=W;lastH=H;
    applyDim();
    if(!keepView||!fitted||!sized||!moved)resetView();
    /* 같은 행·같은 날이 아직 있으면 표시를 그대로 둔다 */
    if(keep){
      const ri=l=>R.findIndex(x=>x.label===l),ci=d=>S.dates.indexOf(d),rows=keep.labels.map(ri);
      const cols=keep.dates&&keep.dates.map(ci),cells=keep.cells&&keep.cells.map(([l,d])=>[ri(l),ci(d)]);
      if(rows.every(r=>r>=0)&&(!cols||cols.every(c=>c>=0))&&(!cells||cells.every(([r,c])=>r>=0&&c>=0)))pin({rows,cols,cells,text:keep.text},{fly:false});
      else{pinBar.hidden=true;if(pinCb)pinCb(null);}
    }
  }
  const fmtDate=s=>String(s).replace(/^(\d{4})[-./]\s?/,'').replace(/-/g,'/');
  /* 한 행의 주간 받침판과 효과. 움직이는 효과는 지금 이어지고 있는 연속 미달·달성의 가장 최근 빌딩에만 붙인다(지난 일은 색과 그을음으로만 남긴다) */
  function sigRow(X,r,z,hOf,sgc,boardC,wk,fx){
    if(!wk)for(const w of X.weeks){
      if(w.lvl==null)continue;
      const d=w.lvl===0?Math.min(3,w.red):1,col=sgc[w.lvl].clone().lerp(boardC,w.lvl===0?[.45,.3,.15][d-1]:.5);
      const m=new THREE.Mesh(new THREE.BoxGeometry((w.c1-w.c0+1)*P-.14,.1,PZ-.3),new THREE.MeshStandardMaterial({color:col,emissive:sgc[w.lvl],emissiveIntensity:w.lvl===0?[.1,.2,.32][d-1]:.08,roughness:.9,transparent:w.open,opacity:w.open?.55:1}));
      m.position.set(x0+(w.c0+w.c1)/2*P,.05,z);m.receiveShadow=true;m.userData={ri:r};world.add(m);floors.push(m);
    }
    if(!fx)return;
    const add=(o,ud)=>{o.userData={ri:r,...ud};o.renderOrder=4;world.add(o);fxs.push(o);return o;};
    const decal=(i,w,d,col,op,blend,y)=>{const g=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({map:dotTex,color:col,transparent:true,opacity:op,depthWrite:false,blending:blend}));g.rotation.x=-Math.PI/2;g.position.set(x0+i*P,y,z);return add(g,{});};
    const spr=(col,op,glow)=>new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:col,transparent:true,opacity:op,depthWrite:false,blending:glow?THREE.AdditiveBlending:THREE.NormalBlending}));
    /* 5번 넘게 이어졌던 자리는 회복한 뒤에도 바닥 그을음으로 남는다 */
    let sc=0;for(let i=X.red.length-1;i>=0&&sc<24;i--)if(X.red[i]>=5){sc++;decal(i,P*1.5,PZ*.95,0x000000,.5,THREE.NormalBlending,.108);}
    const nw=X.now;if(!nw)return;
    const xi=x0+nw.i*P,top=hOf(cur.S.rows[r].vals[nw.i]);
    if(nw.lvl===0&&nw.red>=2){let k=0;for(let i=nw.i;i>=0&&k<7;i--){if(X.lvl[i]==null)continue;if(X.lvl[i]!==0)break;k++;decal(i,P*1.7,PZ*1.15,sgc[0],.22,THREE.AdditiveBlending,.115);}}
    if(nw.lvl===0&&nw.red>=3){
      const lamp=new THREE.Mesh(new THREE.SphereGeometry(.1,16,12),new THREE.MeshBasicMaterial({color:sgc[0]}));lamp.position.set(xi,top+.14,z);add(lamp,{});
      /* 경광등은 깜박이지 않고 1.8초에 한 번 천천히 밝아졌다 어두워진다 */
      const halo=spr(sgc[0],.5,true);halo.position.set(xi,top+.14,z);halo.scale.setScalar(1.1);
      add(halo,{upd:t=>{const k=.5+.5*Math.sin(t/1800*Math.PI*2);halo.material.opacity=.3+.3*k;halo.scale.setScalar(.95+.25*k);}});
      if(!reduce)for(let j=0;j<5;j++){const s=spr(css('sg-smoke'),0,false),ph=j/5;s.position.set(xi,top,z);
        add(s,{upd:t=>{const k=(t/5200+ph)%1;s.position.set(xi+Math.sin(k*4+j)*.12+k*.25,top+.25+k*1.7,z-k*.2);s.scale.setScalar(.35+k*.9);s.material.opacity=.28*Math.sin(Math.PI*k);}});}
    }
    if(nw.lvl===0&&!reduce&&(nw.red>=5||(nw.red>=3&&nw.rate<.5)))for(let j=0;j<3;j++){const s=spr(css('sg-ember'),0,true);s.position.set(xi,top,z);
      add(s,{upd:t=>{const k=(t/1500+j/3)%1;s.position.set(xi+(j-1)*.2,top+.1+k*.5,z+(j%2?.15:-.12));s.scale.set(.3-.12*k,.55-.2*k,1);s.material.opacity=.7*(1-k);}});}
    if(nw.lvl===2&&nw.grn>=7){const s=spr(sgc[2],.36,true);s.position.set(xi,top+1.1,z);s.scale.set(.7,2.4,1);add(s,{upd:t=>{s.material.opacity=.3+.08*Math.sin(t/2600*Math.PI*2);}});}
  }
  /* 추세의 정면 배치: 행을 가로로 나란히 세우고 가장 최근 날을 맨 앞에 둔 채 낮은 눈높이에서 본다.
     내려가는 행은 보는 사람 앞으로 내려오는 길, 올라가는 행은 뒤에서 솟아오는 길로 보인다.
     높이 = 이동 평균이 기간 최저~최고 가운데 어디인가. 지붕을 잇는 판 = 추세선, 맨 앞 화살표 = 한 주 평균 변화 */
  const CX=rn=>rn>14?1.7:rn>9?2.1:rn<5?3.6:2.9;
  function frontScene(S,TR,lift){
    const n=S.n,R=S.rows,rn=Math.max(1,R.length),cx=CX(rn),cz=Math.min(1.3,30/n),bx=cx*(rn>9?.6:.52),bz=cz*(n>45?.92:.72),top=rn>9?5.6:5.2;
    PZ=cz;W=rn*cx;H=n*cz;x0=-W/2+cx/2;z0=-H/2+cz/2;TALL=top*Math.max(.3,lift);
    const col=k=>new THREE.Color(css(k)),X=r=>x0+r*cx,Z=i=>z0+i*cz,hOf=p=>Math.max(.05,top*lift*p),gray=col('tf-body');
    const board=new THREE.Mesh(new THREE.BoxGeometry(W+1.2,.3,H+1.6),new THREE.MeshStandardMaterial({color:col('sg-board'),roughness:.95}));board.position.set(0,-.15,.2);board.receiveShadow=true;world.add(board);
    const ln=[];for(let r=0;r<=rn;r++)ln.push(-W/2+r*cx,.01,-H/2,-W/2+r*cx,.01,H/2);if(n<=TEXT_ROOF_MAX)for(let i=0;i<=n;i++)ln.push(-W/2,.01,-H/2+i*cz,W/2,.01,-H/2+i*cz);
    const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(ln,3));world.add(new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:col('sg-line')})));
    const beam=new THREE.BoxGeometry(1,1,1),m4=new THREE.Matrix4(),q=new THREE.Quaternion(),sc=new THREE.Vector3(),ps=new THREE.Vector3(),ax=new THREE.Vector3(1,0,0);
    R.forEach((s,r)=>{
      const T=TR.rows[r],bad=T.st===0,row=s.row,share={},pts=[];
      const lane=new THREE.Mesh(new THREE.PlaneGeometry(cx-.12,H),new THREE.MeshStandardMaterial({color:col(bad?'td-strip':'sg-strip'),roughness:1}));lane.rotation.x=-Math.PI/2;lane.position.set(X(r),.005,0);lane.receiveShadow=true;world.add(lane);strips.push(lane);
      const ranked=s.vals.filter(v=>v!=null).sort((a,b)=>b-a);
      T.pos.forEach((p,i)=>{
        if(p==null)return;const v=s.vals[i],h=hOf(p),g=T.g[i],fl=Math.max(1,Math.round(h/.34)),pal=PAL[g];pts.push({i,h,g});
        const sk=g+'|'+fl;let side=share[sk];if(!side){side=share[sk]=new THREE.MeshStandardMaterial({map:winTex[g].clone(),roughness:.8});side.map.repeat.set(1,fl/4);side.map.needsUpdate=true;}
        const cap=share['t'+g]||(share['t'+g]=new THREE.MeshStandardMaterial({color:pal[1],roughness:.9}));
        const m=new THREE.Mesh(new THREE.BoxGeometry(bx,h,bz),[side,side,cap,cap,side,side]);m.position.set(X(r),h/2,Z(i));m.castShadow=m.receiveShadow=true;
        m.userData={row,ri:r,col:i,v,h,flat:false,shared:true,low:false,date:S.dates[i],shown:row.shown?row.shown[S.s0+i]:null,prev:prevOf(row,S.s0+i),mean:s.mean,spike:0,rank:v==null?0:ranked.indexOf(v)+1,cnt:v==null?0:ranked.length,goal:null,rate:null,lvl:null,red:0,trc:T.ch[i],ma:T.ma[i],dl:n>1?i/(n-1)*growMore:0};
        world.add(m);bodies.push(m);
      });
      if(pts.length>=2){
        const im=new THREE.InstancedMesh(beam,new THREE.MeshBasicMaterial(),pts.length-1);im.frustumCulled=false;
        for(let k=1;k<pts.length;k++){const a=pts[k-1],b=pts[k],dz=Z(b.i)-Z(a.i),dy=b.h-a.h;
          ps.set(X(r),(a.h+b.h)/2+.09,(Z(a.i)+Z(b.i))/2);q.setFromAxisAngle(ax,-Math.atan2(dy,dz));sc.set(bx*.5,.14,Math.hypot(dz,dy)+.04);im.setMatrixAt(k-1,m4.compose(ps,q,sc));
          const c=bad?col('sg-red'):T.st===2?col('sg-grn'):col('tf-roof');im.setColorAt(k-1,b.g==='tf'?c.lerp(gray,.35):c);}
        im.userData={ri:r,trend:true,seg:pts.slice(1).map(p=>p.i),full:pts.length-1};world.add(im);extras.push(im);
      }
      if(T.wk!=null&&pts.length){
        const L=pts[pts.length-1],up=T.wk>=0,mag=Math.min(.35,Math.abs(T.adj)),k=(bad?.95+mag*1.2:.55+mag*.8)*cx/2.9,mat=new THREE.MeshBasicMaterial({color:col(bad?'td-roof':T.st===2?'tu-roof':'tf-roof'),depthTest:false,transparent:true});
        /* 화살표는 뒤 빌딩에 묻히지 않게 맨 위에 그리고, 추세선보다 밝은 색을 쓴다 */
        const g=new THREE.Group(),cone=new THREE.Mesh(new THREE.ConeGeometry(.6,.9,24),mat),shaft=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.9,16),mat);cone.position.y=.45;shaft.position.y=-.45;cone.renderOrder=shaft.renderOrder=6;g.add(cone,shaft);
        if(!up)g.rotation.z=Math.PI;g.scale.setScalar(k);const base=L.h+.95*k+.35;g.position.set(X(r),base,Z(L.i));world.add(g);arrows.push({o:g,ri:r,base,bad,up});
      }
      /* 맨 앞 이름표: 한 주 평균 변화가 크게, 행 이름이 그 아래 */
      const d=document.createElement('div');d.className='fl'+(bad?' bad':T.st===2?' good':'');const b=document.createElement('b');b.textContent=T.wk==null?'–':fmtWk(T.wk);const nm=document.createElement('span');nm.textContent=row.label;d.append(b,nm);ov.append(d);
      labels.push({el:d,r,p:new THREE.Vector3(X(r),0,H/2+.35),pr:T.adj==null?9:T.adj});
    });
    const step=Math.max(1,Math.ceil(n/5));for(let i=n-1;i>=0;i-=step){const d=document.createElement('div');d.className='fd';d.textContent=fmtDate(S.dates[i]);ov.append(d);dates.push({el:d,p:new THREE.Vector3(-W/2-.25,0,Z(i))});}
  }
  /* 표시한 행의 빌딩 위에 그날까지의 이동 평균을 적는다(정면 배치에서 두 행까지) */
  function frontVals(){
    for(const l of vals2)l.el.remove();vals2=[];if(!front||!pinS||pinS.rows.length>2)return;
    for(const b of bodies){const u=b.userData;if(!pinSet.has(b)||u.ma==null)continue;const d=document.createElement('div');d.className='fv';d.textContent=fmtNum(u.ma);ov.append(d);vals2.push({el:d,p:new THREE.Vector3(b.position.x,u.h+.15,b.position.z),i:u.col});}
    vals2.sort((a,b)=>b.i-a.i);camDirty=true;
  }
  /* 밖(명제·꺾은선·표)에서 온 표시는 날짜 칸 번호다. 주로 묶어 그린 때는 주 번호로 옮긴다 */
  const toView=s=>{const m=cur&&cur.map;if(!s||!m)return s;const wk=a=>[...new Set(a.map(c=>m.d2w[c]).filter(c=>c!=null))];return {...s,cols:s.cols?wk(s.cols):s.cols,cells:s.cells?s.cells.map(([r,c])=>[r,m.d2w[c]]):s.cells};};

  /* 각도: 바닥에서 올려다본 높이(도). 90 은 바로 위라 표처럼 보인다. null 이면 화면 모양에 맞춘 기본 각도 */
  let tiltDeg=null,tiltCb=null;
  const autoPolar=()=>{const asp=stage.clientWidth/Math.max(1,stage.clientHeight),long=W/Math.max(H,1)>5;if(front)return asp<.9?{polar:.98,az:-.2}:{polar:1.24,az:-.36};return {polar:long?.82:asp<.9?.58:.76,az:long?-.1:asp<.9?-.14:-.28};};
  /* 바로 위(90°)에 가까울수록 옆으로 돌린 몫을 줄여 칸이 화면과 나란해지게 한다 */
  const camPose=()=>{const a=autoPolar();if(tiltDeg==null)return a;const polar=Math.max(1e-4,(90-tiltDeg)*Math.PI/180);return {polar,az:a.az*Math.min(1,polar/a.polar)};};
  const tiltNow=()=>{const o=camera.position.clone().sub(controls.target);return Math.round(90-Math.acos(lim(o.y/Math.max(1e-9,o.length()),-1,1))*180/Math.PI);};
  function setTilt(deg){
    tiltDeg=deg==null?null:lim(+deg,90-controls.maxPolarAngle*180/Math.PI,90);
    if(!world)return;
    if(!moved){resetView();return;}
    /* 옮기거나 확대한 뒤에는 보던 자리를 지키고 각도만 바꾼다 */
    const {polar,az}=camPose(),d=camera.position.distanceTo(controls.target),t=controls.target;
    camera.position.set(t.x+d*Math.sin(polar)*Math.sin(az),t.y+d*Math.cos(polar),t.z+d*Math.sin(polar)*Math.cos(az));
    zAnim=null;controls.update();camDirty=true;
  }
  function resetView(){camDirty=true;
    const w=stage.clientWidth,h=stage.clientHeight,asp=w/h;camera.aspect=asp;camera.updateProjectionMatrix();
    const {polar,az}=camPose();
    if(front)controls.target.set(0,TALL*.42,H*.2);else controls.target.set(-LABW/2+.2,.4,.3);
    const corners=[];for(const x of [-W/2-labW-(front?.6:0),W/2])for(const z of [-H/2-(front?0:.6),H/2+(front?1.3:.9)])for(const y of [0,front?TALL*(z<0?.88:1):Math.max(2.4,TALL*.7)])corners.push(new THREE.Vector3(x,y,z));
    const put=d=>{camera.position.set(controls.target.x+d*Math.sin(polar)*Math.sin(az),controls.target.y+d*Math.cos(polar),controls.target.z+d*Math.sin(polar)*Math.cos(az));camera.lookAt(controls.target);camera.updateMatrixWorld();};
    let dist=Math.max(W+labW,H)*1.6;
    for(let i=0;i<6;i++){put(dist);let ex=0,ey=0;for(const c of corners){const q=c.clone().project(camera);ex=Math.max(ex,Math.abs(q.x));ey=Math.max(ey,Math.abs(q.y));}dist*=Math.max(ex/.94,ey/.9);}
    camera.near=Math.max(.05,dist*.01);camera.far=dist*4;camera.updateProjectionMatrix();
    put(dist);controls.minDistance=Math.max(2.5,dist*.04);controls.maxDistance=dist*1.8;zAnim=null;controls.update();fitted=true;moved=false;if(tiltCb)tiltCb(tiltNow());
  }
  /* 판 밖으로 빠져나가지 않게 바라보는 점을 판 안에 묶는다 */
  const lim=(v,a,b)=>Math.max(a,Math.min(b,v));
  function clampTarget(){
    const t=controls.target,dx=lim(t.x,-W/2-labW,W/2)-t.x,dy=lim(t.y,0,Math.max(1,TALL))-t.y,dz=lim(t.z,-H/2-1,H/2+1)-t.z;
    if(dx||dy||dz){t.x+=dx;t.y+=dy;t.z+=dz;camera.position.x+=dx;camera.position.y+=dy;camera.position.z+=dz;}
  }
  /* 화면의 한 점 아래 무엇이 있나: 빌딩 → 판 바닥 순서 */
  const ground=new THREE.Plane(new THREE.Vector3(0,1,0),0);
  function pointAt(ev){
    const r=renderer.domElement.getBoundingClientRect();ptr.set((ev.clientX-r.left)/r.width*2-1,-(ev.clientY-r.top)/r.height*2+1);ray.setFromCamera(ptr,camera);
    const hit=ray.intersectObjects(bodies.filter(b=>b.visible),false)[0];if(hit)return hit.point.clone();
    const g=new THREE.Vector3();return ray.ray.intersectPlane(ground,g)?g:controls.target.clone();
  }
  /* 점 p 를 화면의 같은 자리에 둔 채 거리만 s 배로: 카메라와 바라보는 점을 p 기준으로 함께 늘이고 줄인다 */
  function zoomAt(p,s,anim){
    const d=camera.position.distanceTo(controls.target);s=lim(s,controls.minDistance/d,controls.maxDistance/d);
    const pos=p.clone().add(camera.position.clone().sub(p).multiplyScalar(s)),tg=p.clone().add(controls.target.clone().sub(p).multiplyScalar(s));
    moved=true;camDirty=true;
    if(anim&&!reduce){zAnim={p0:camera.position.clone(),t0:controls.target.clone(),p1:pos,t1:tg,st:performance.now()};return;}
    zAnim=null;camera.position.copy(pos);controls.target.copy(tg);clampTarget();
  }
  /* 고른 빌딩들이 한 화면에 모두 들어오는 거리로 다가간다 */
  function frame(objs){
    const box=new THREE.Box3();for(const o of objs)box.expandByObject(o);
    const c=box.getCenter(new THREE.Vector3()),sz=box.getSize(new THREE.Vector3());
    const tg=new THREE.Vector3(c.x,Math.min(c.y,Math.max(.4,TALL*.45)),c.z),off=camera.position.clone().sub(controls.target);
    /* 표시한 곳이 작아도 둘레 몇 칸(가로 7칸·세로 3행)과 빌딩 높이는 함께 보이게 한다 */
    if(front&&sz.z>H*.5){const a=stage.clientWidth<stage.clientHeight?-.42:-.62;off.setFromSphericalCoords(off.length(),1.2,a);}
    const tan=Math.tan(camera.fov*Math.PI/360),bx=Math.max(front?sz.x+sz.z*.62:sz.x,front?cellX*2.4:7*P),by=Math.max(sz.y+.8,TALL*1.15),bz=Math.max(sz.z,3*PZ);
    const fitD=Math.max(bx/(2*tan*camera.aspect),Math.max(by,bz*.8)/(2*tan))*1.3;
    const d=lim(fitD,controls.minDistance*1.6,controls.maxDistance);off.setLength(d);
    moved=true;camDirty=true;const pos=tg.clone().add(off);
    if(reduce){camera.position.copy(pos);controls.target.copy(tg);clampTarget();}else zAnim={p0:camera.position.clone(),t0:controls.target.clone(),p1:pos,t1:tg,st:performance.now()};
  }
  /* 표시: 명제·표에서 누른 항목이나 누른 빌딩을 붙잡아 둔다. 3D의 빈 곳을 누르거나 Esc·풀기 단추를 누를 때까지
     그 부분만 또렷하고, 다른 곳에 마우스를 올려도 바뀌지 않는다.
     s = {rows:[행], cols:[날짜 칸]|null(행 전체), cells:[[행,칸]](행마다 다른 날일 때), text:'무엇을 보여 주는지'} */
  let pinS=null,pinSet=null,pinLines=[],pinMarks=[],pinCb=null,selEv=null;
  const pinBar=document.createElement('div');pinBar.className='pinbar';pinBar.hidden=true;pinBar.setAttribute('role','status');stage.append(pinBar);
  function clearPinGfx(){
    for(const l of pinLines){if(l.parent)l.parent.remove(l);l.geometry.dispose();l.material.dispose();}pinLines=[];
    for(const m of pinMarks){if(m.parent)m.parent.remove(m);m.geometry.dispose();m.material.dispose();}pinMarks=[];
  }
  const rowOn=ri=>pinS?pinS.rows.includes(ri):focus==null||ri===focus;
  function pinObjs(s){return bodies.filter(b=>{const u=b.userData;if(s.cells)return s.cells.some(([r,c])=>r===u.ri&&c===u.col);return s.rows.includes(u.ri)&&(!s.cols||s.cols.includes(u.col));});}
  function pin(s,{fly=true}={}){
    clearPinGfx();sel=null;
    const objs=s&&s.rows&&s.rows.length?pinObjs(s):[];
    if(!objs.length){const was=!!pinS;pinS=pinSet=null;pinBar.hidden=true;tip.classList.remove('on');focus=null;hoverRow=null;applyDim();frontVals();if(was&&pinCb)pinCb(null);return;}
    pinS=s;pinSet=new Set(objs);
    glow(hover,false);hover=null;clearTimeout(leaveT);leaveT=0;hoverRow=null;focus=null;
    const part=!!(s.cols||s.cells),edge=new THREE.Color(css('paper-ink')),mk=new THREE.Color(css('mark'));
    for(const o of objs){
      /* 긴 기간에는 빌딩끼리 재질을 나눠 쓰므로, 일부 날만 표시할 때는 그 빌딩 재질을 따로 떼어 낸다 */
      if(part&&o.userData.shared){o.material=o.material.map(m=>m.clone());o.userData.shared=false;}
      if(objs.length<=80){const l=new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry),new THREE.LineBasicMaterial({color:edge}));l.scale.setScalar(1.04);o.add(l);pinLines.push(l);}
      if(part&&objs.length<=14){const c=new THREE.Mesh(new THREE.ConeGeometry(.26,.5,16),new THREE.MeshStandardMaterial({color:mk,emissive:mk,emissiveIntensity:.3,roughness:.5}));c.rotation.x=Math.PI;c.userData={o};c.position.set(o.position.x,o.userData.h+.75,o.position.z);world.add(c);pinMarks.push(c);}
    }
    applyDim();frontVals();
    pinBar.textContent='';
    const lead=document.createElement('span');lead.className='pk';lead.textContent=$t('표시 중','Showing');pinBar.append(lead);
    s.rows.forEach((r,k)=>{const row=cur.model.rows[r];if(!row)return;if(k)pinBar.append(' · ');const c=document.createElement('span');c.className='cc';const sw=document.createElement('i');sw.className='sw';sw.style.borderTop=swatchStyle(row.ci||0);c.append(sw,row.label);pinBar.append(c);});
    if(s.text){const t=document.createElement('span');t.className='pt';t.textContent=s.text;pinBar.append(t);}
    const x=btn('ghost icon s','x',null,$t('표시 풀기 (빈 곳을 눌러도 풀립니다)','Clear (clicking empty space also works)'));x.addEventListener('click',()=>pin(null));pinBar.append(x);
    pinBar.hidden=false;
    if(fly)frame(objs);
    if(pinCb)pinCb(s);
  }
  function goTo(r,col){pin({rows:[r],cols:[col]});}

  function size(){const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(fitted&&!moved)resetView();}
  controls.addEventListener('start',()=>{moved=true;});
  controls.addEventListener('change',()=>{clampTarget();camDirty=true;if(tiltCb)tiltCb(tiltNow());});
  const ro=new ResizeObserver(()=>{size();camDirty=true;});ro.observe(stage);size();

  const v3=new THREE.Vector3();
  function place(list,dx,clamp){const w=stage.clientWidth,h=stage.clientHeight;for(const l of list){v3.copy(l.p).project(camera);l.el.style.display=v3.z<1&&v3.z>-1?'':'none';let px=(v3.x+1)/2*w;if(clamp)px=Math.max(px,l.el.offsetWidth+4);l.el.style.transform=`translate(${px.toFixed(1)}px,${((1-v3.y)/2*h).toFixed(1)}px) ${dx}`;}}
  function thin(list){const vis=list.filter(l=>l.el.style.display!=='none'),rs=vis.map(l=>l.el.getBoundingClientRect());let last=-1e9;vis.forEach((l,i)=>{const r=rs[i],hide=r.left<last+4;if(!hide)last=r.right;const v=hide?'hidden':'';if(l.el.style.visibility!==v)l.el.style.visibility=v;});}

  /* 정면 배치 이름표: 폭을 한 칸 폭에 맞추고, 겹치면 표시한 행 → 많이 나빠지는 행 순으로 남긴다 */
  function placeFront(){
    const w=stage.clientWidth;const px=(x,z)=>{v3.set(x,0,z).project(camera);return (v3.x+1)/2*w;};
    const cw=labels.length>1?Math.abs(px(x0+cellX,H/2)-px(x0,H/2)):160;ov.style.setProperty('--fw',Math.max(40,Math.min(160,cw-4)).toFixed(0)+'px');stage.classList.toggle('tight',cw<84);
    place(labels,'translate(-50%,0)');place(dates,'translate(-100%,-50%)');place(vals2,'translate(-50%,-100%)');
    const sr=stage.getBoundingClientRect(),used=[];for(const e of [sgsum,pinBar])if(!e.hidden)used.push(e.getBoundingClientRect());
    const put=l=>{if(l.el.style.display==='none')return;const b=l.el.getBoundingClientRect(),hit=b.left<sr.left+2||b.right>sr.right-2||used.some(u=>b.left<u.right&&b.right>u.left&&b.top<u.bottom&&b.bottom>u.top),v=hit?'hidden':'';if(l.el.style.visibility!==v)l.el.style.visibility=v;if(!hit)used.push(b);};
    [...labels].sort((a,b)=>(pinS?rowOn(b.r)-rowOn(a.r):0)||a.pr-b.pr).forEach(put);vals2.forEach(put);dates.forEach(put);
  }

  /* 한 행만 또렷하게: 나머지 행의 빌딩·평균판·표시는 반투명하게 */
  function setAlpha(mats,a){for(const m of mats){const t=a<1;if(m.transparent!==t){m.transparent=t;m.needsUpdate=true;}m.opacity=a;m.depthWrite=!t;}}
  /* 빌딩 투명도 = 다른 행에 마우스가 있으면 .1, 평균 이하 날이면 .2, 아니면 1 */
  function applyDim(){
    for(const b of bodies){
      const a=pinS?(pinSet.has(b)?1:pinS.rows.includes(b.userData.ri)?.25:.06):(focus==null||b.userData.ri===focus)?(b.userData.low?.2:1):.1;
      setAlpha(new Set(b.material),a);b.castShadow=a===1&&!b.userData.flat;
    }
    strips.forEach((s,i)=>setAlpha([s.material],rowOn(i)?1:.25));
    labels.forEach(l=>{l.el.classList.toggle('dim',!rowOn(l.r));});
  }
  /* 표시 중에는 밖에서 행을 켜라고 해도(꺾은선·표에 마우스 올리기) 따르지 않는다 */
  function focusRow(r){if(pinS)return;r=r==null?null:r;if(r===focus)return;focus=r;applyDim();}

  const ray=new THREE.Raycaster(),ptr=new THREE.Vector2();let hover=null,lastEv=null,leaveT=0;
  function pick(ev){const r=renderer.domElement.getBoundingClientRect();ptr.set((ev.clientX-r.left)/r.width*2-1,-(ev.clientY-r.top)/r.height*2+1);ray.setFromCamera(ptr,camera);const hit=ray.intersectObjects(bodies.filter(b=>b.visible),false)[0];return hit?hit.object:null;}
  function showTip(o,ev){
    if(!o){tip.classList.remove('on');return;}
    const u=o.userData,r=stage.getBoundingClientRect();tip.textContent='';
    const t=document.createElement('small');t.textContent=`${u.row.label} · ${fmtDate(u.date)}`;
    const b=document.createElement('b');b.textContent=u.shown||(u.v==null?$t('값 없음','No value'):u.v.toLocaleString(LOC));tip.append(t,b);
    const parts=[];const dp=pct(u.v,u.prev),dm=pct(u.v,u.mean);
    if(dp!=null)parts.push($t((cur.map?'전주':UN.k[2])+'보다 '+fmtPct(dp),fmtPct(dp)+' vs '+(cur.map?'previous week':UN.e[1])));
    if(dm!=null)parts.push($t('평균보다 '+fmtPct(dm),fmtPct(dm)+' vs average'));
    if(parts.length){const c=document.createElement('span');c.textContent=parts.join(' · ');tip.append(c);}
    if(u.cnt>1){const c=document.createElement('span');c.textContent=$t(u.rank===1?`${u.cnt}${cur.U} 중 가장 높음`:u.rank===u.cnt?`${u.cnt}${cur.U} 중 가장 낮음`:`${u.cnt}${cur.U} 중 ${u.rank}번째로 높음`,u.rank===1?`Highest of ${u.cnt}`:u.rank===u.cnt?`Lowest of ${u.cnt}`:`Rank ${u.rank} of ${u.cnt}`);tip.append(c);}
    if(u.ma!=null&&cur.tr){const c=document.createElement('span');c.textContent=(cur.tr.w>1?$t(`${span_(cur.tr.w)} 평균 ${fmtNum(u.ma)}`,`${cur.tr.w}-${UN.e[0]} average ${fmtNum(u.ma)}`):'')+(u.trc!=null&&cur.tr.w>1?$t(` · ${span_(cur.tr.w)} 전보다 ${fmtPct(u.trc*100)}`,` · ${fmtPct(u.trc*100)} vs ${span_(cur.tr.w)} earlier`):'');tip.append(c);}
    if(u.goal!=null&&u.rate!=null){const c=document.createElement('span');c.textContent=$t(`목표 ${fmtNum(u.goal)} · 달성률 ${pc(u.rate)}`,`Goal ${fmtNum(u.goal)} · ${pc(u.rate)} reached`);tip.append(c);}
    if(u.spike){const s=document.createElement('em');s.textContent=u.spike>0?$t('평소보다 크게 높음','Unusually high'):$t('평소보다 크게 낮음','Unusually low');tip.append(s);}
    if(u.lvl!=null){const s=document.createElement('em');s.className='sg '+SG[u.lvl];s.textContent=u.lvl===2?$t('목표 달성','Goal met'):u.lvl===1?$t('목표에 조금 못 미침','Just short of the goal'):u.red>=2?missRun(u.red,cur.U):$t('목표 미달','Goal missed');tip.append(s);}
    tip.style.left=Math.min(ev.clientX-r.left+16,r.width-220)+'px';tip.style.top=Math.max(ev.clientY-r.top-96,8)+'px';tip.classList.add('on');
  }
  function glow(o,on){if(!o||o.userData.shared)return;for(const m of o.material){m.emissive=on?accent:noGlow;m.emissiveIntensity=on?.22:0;}}
  const cv=renderer.domElement;
  cv.addEventListener('pointermove',ev=>{lastEv=ev;ptrDirty=true;});
  cv.addEventListener('pointerleave',()=>{lastEv=null;glow(hover,false);hover=null;if(sel&&selEv)showTip(sel,selEv);else tip.classList.remove('on');if(!pinS)setHoverRow(null,true);});
  /* 끌어서 이동한 뒤 손을 뗀 것은 누르기로 치지 않는다 */
  let downAt=null;
  cv.addEventListener('pointerdown',ev=>{downAt=[ev.clientX,ev.clientY];});
  cv.addEventListener('click',ev=>{
    if(downAt&&Math.hypot(ev.clientX-downAt[0],ev.clientY-downAt[1])>6)return;
    /* 빌딩을 누르면 그 빌딩을 표시하고, 빈 곳을 누르면 표시를 푼다 */
    const o=pick(ev);
    if(!o){pin(null);return;}
    const u=o.userData;pin({rows:[u.ri],cols:[u.col],text:fmtDate(u.date)+' · '+(u.shown||fmtNum(u.v))},{fly:false});
    sel=o;selEv=ev;showTip(o,ev);
  });
  addEventListener('keydown',ev=>{if(ev.key==='Escape'&&pinS)pin(null);});
  cv.addEventListener('dblclick',ev=>{ev.preventDefault();zoomAt(pointAt(ev),.45,true);});
  cv.addEventListener('wheel',ev=>{
    if(!(ev.ctrlKey||ev.metaKey)){say($t(MOD+' 누른 채 스크롤하면 그 자리로 확대·축소',MOD+'-scroll to zoom'));return;}
    ev.preventDefault();zoomAt(pointAt(ev),Math.exp(lim(ev.deltaY,-120,120)*.0025),false);
  },{passive:false});
  zIn.addEventListener('click',()=>zoomAt(controls.target.clone(),.65,true));
  zOut.addEventListener('click',()=>zoomAt(controls.target.clone(),1.5,true));
  /* 빌딩 사이 틈을 지날 때 깜빡이지 않게 비울 때만 잠깐 기다린다. 기다리는 중에는 타이머를 다시 걸지 않는다 */
  function setHoverRow(r,now){
    if(pinS)return;
    const go=()=>{leaveT=0;if(pinS||r===hoverRow)return;hoverRow=r;focusRow(r);if(hoverCb)hoverCb(r);};
    if(r==null&&!now){if(!leaveT&&hoverRow!=null)leaveT=setTimeout(go,120);return;}
    clearTimeout(leaveT);leaveT=0;go();
  }

  /* 재생: 기간 첫날부터 하루씩 빌딩이 솟는다 */
  function play(cb,end){
    if(!cur)return;
    const n=cur.S.n;playN=n;stagger=Math.max(30,Math.min(500,9000/n));growT0=performance.now();playStep=-1;onStep=cb;onEnd=end;bodyDirty=true;
    for(const e of extras)e.userData.shown=e.userData.pin?true:false;
    clearTimeout(hideT);now.hidden=false;
  }
  function stopPlay(silent){
    if(!stagger)return;
    stagger=0;growT0=-1e9;now.hidden=true;bodyDirty=true;
    for(const e of extras){e.userData.shown=true;}
    const f=onEnd;onStep=onEnd=null;if(!silent&&f)f();
  }

  (function loop(t){
    requestAnimationFrame(loop);
    const grow=reduce&&!stagger?1e-9:(stagger?450:700),anim=!!stagger||t<growT0+grow+growMore+50;
    if(anim||bodyDirty){bodyDirty=anim;for(const b of bodies){
      const st=growT0+(stagger?b.userData.col*stagger:b.userData.dl||0),k=Math.min(1,Math.max(0,(t-st)/grow)),e=1-Math.pow(1-k,3);
      b.visible=!stagger||t>=st;b.scale.y=Math.max(.02,e);b.position.y=b.userData.h*b.scale.y/2;
    }}
    for(const e of extras){
      if(e.userData.pin){
        const st=growT0+(stagger?e.userData.col*stagger:0);const shown=(!stagger||t>=st+grow)&&e.userData.shown!==false;
        e.visible=shown&&rowOn(e.userData.ri);
        e.position.y=e.userData.base+(reduce?0:Math.sin(t/320+e.userData.col)*.08);
      }else if(e.userData.seg){const c=stagger?Math.floor((t-growT0-grow)/stagger):1e9,sg=e.userData.seg;let k=stagger?0:sg.length;if(stagger)while(k<sg.length&&sg[k]<=c)k++;e.count=k;e.visible=k>0&&rowOn(e.userData.ri)&&(!!stagger||t>growT0+grow+growMore);}
      else e.visible=e.userData.shown!==false&&rowOn(e.userData.ri);
    }
    /* 효과는 빌딩이 다 솟은 뒤, 재생 중이 아닐 때만 보인다 */
    const fxOn=!stagger&&t>growT0+760+growMore;
    for(const f of floors)f.visible=rowOn(f.userData.ri);
    for(const a of arrows){a.o.visible=fxOn&&rowOn(a.ri);if(a.o.visible&&a.bad&&fxFlag&&!reduce)a.o.position.y=a.base+(a.up?1:-1)*(.5+.5*Math.sin(t/260))*.3;}
    for(const f of fxs){f.visible=fxOn&&rowOn(f.userData.ri);if(f.visible&&f.userData.upd)f.userData.upd(reduce?0:t);}
    if(stagger){
      const c=Math.min(playN-1,Math.floor((t-growT0)/stagger));
      if(c!==playStep&&c>=0){playStep=c;now.textContent=fmtDate(cur.S.dates[c]);if(onStep)onStep(cur.map?cur.map.end[c]:c);}
      if(t>growT0+playN*stagger+grow+200){for(const e of extras)e.userData.shown=true;const f=onEnd;stagger=0;growT0=-1e9;onStep=onEnd=null;clearTimeout(hideT);hideT=setTimeout(()=>{now.hidden=true;},900);if(f)f();}
    }
    if(zAnim){const k=Math.min(1,(t-zAnim.st)/280),e=1-Math.pow(1-k,3);camera.position.lerpVectors(zAnim.p0,zAnim.p1,e);controls.target.lerpVectors(zAnim.t0,zAnim.t1,e);if(k>=1){zAnim=null;clampTarget();}camDirty=true;}
    controls.update();
    if(camDirty){const cd=camera.position.distanceTo(controls.target);camera.near=Math.max(.05,cd*.02);camera.far=cd*3+span*2;camera.updateProjectionMatrix();}
    if(lastEv&&(ptrDirty||camDirty||anim)){ptrDirty=false;let o=pick(lastEv);
      if(pinS){if(o&&!pinSet.has(o))o=null;if(o!==hover){glow(hover,false);hover=o;glow(o,true);}if(o)showTip(o,lastEv);else if(sel&&selEv)showTip(sel,selEv);else tip.classList.remove('on');}
      else{if(o!==hover){glow(hover,false);hover=o;glow(o,true);}if(o){showTip(o,lastEv);setHoverRow(o.userData.ri);}else{if(!sel)tip.classList.remove('on');setHoverRow(null);}}}
    for(const m of pinMarks){const b=m.userData.o;m.position.y=b.userData.h*b.scale.y+.75+(reduce?0:Math.sin(t/300)*.08);}
    renderer.render(scene,camera);
    if(camDirty||anim){camDirty=false;if(front)placeFront();else{place(labels,'translate(-100%,-50%)',true);place(dates,'translate(-50%,-50%)');thin(dates);}}
  })(performance.now());

  return {render,resetView,setTilt,onTilt:cb=>{tiltCb=cb;},focusRow,goTo:(r,c)=>pin(toView({rows:[r],cols:[c]})),pin:(s,o)=>pin(toView(s),o),unpin:()=>pin(null),pinned:()=>!!pinS,onPin:cb=>{pinCb=cb;},play,stop:()=>stopPlay(false),onHover:cb=>{hoverCb=cb;},playing:()=>!!stagger};
}

/* 2D 꺾은선: 가로는 날짜, 세로는 그 행의 3D 빌딩 높이(기간 중 가장 큰 값을 100으로) */
function createChart(box){
  box.textContent='';
  const head=document.createElement('div');head.className='ch-head';
  const h2=document.createElement('h2');h2.textContent=$t('꺾은선','Lines');
  head.append(h2);
  const lg=document.createElement('div');lg.className='lg';
  const plot=document.createElement('div');plot.className='plot';
  const svg=document.createElementNS(SVG,'svg');svg.setAttribute('role','img');
  const tip=document.createElement('div');tip.className='tip ctip';
  plot.append(svg,tip);box.append(head,lg,plot);
  let S=null,model=null,focus=null,reveal=null,hoverCb=null,toggleCb=null,G=null,paths=[],legendBtns=[],hidden=new Set();
  const keyOf=r=>S.rows[r].row.key||S.rows[r].row.label;
  const shown=r=>!hidden.has(keyOf(r));
  const M={l:44,r:16,t:28,b:32};

  function render(m,{days=14,hide}={}){
    model=m;S=slice(m,days);focus=null;reveal=null;
    if(hide)hidden=new Set(hide);
    S.rows.forEach(s=>{s.pct=s.vals.map(v=>v==null?null:v/s.max*100);});
    svg.setAttribute('aria-label',$t(`${m.rows.map(r=>r.label).join(', ')}의 최근 ${span_(S.n)} 꺾은선 그래프`,`Line chart of ${m.rows.map(r=>r.label).join(', ')} over the last ${span_(S.n)}`));
    /* 범례 칩을 누르면 그 행의 선을 켜고 끈다 */
    lg.textContent='';legendBtns=m.rows.map((row,r)=>{
      const b=document.createElement('button');b.type='button';b.className='li';
      const sw=document.createElement('i');sw.className='sw';sw.style.borderTop=swatchStyle(row.ci||0);
      const t=document.createElement('span');t.textContent=row.label;b.append(sw,t);
      b.addEventListener('pointerenter',()=>{if(shown(r))emit(r);});b.addEventListener('pointerleave',()=>emit(null));
      b.addEventListener('click',()=>{const k=keyOf(r);hidden.has(k)?hidden.delete(k):hidden.add(k);emit(null);syncToggles();if(toggleCb)toggleCb([...hidden]);});
      lg.append(b);return b;
    });
    const all=btn('ghost s');
    all.addEventListener('click',()=>{const any=S.rows.some((_,r)=>!shown(r));hidden=any?new Set():new Set(S.rows.map((_,r)=>keyOf(r)));emit(null);syncToggles();if(toggleCb)toggleCb([...hidden]);});
    lg.append(all);legendBtns.all=all;
    for(const k of [...hidden])if(!S.rows.some((_,r)=>keyOf(r)===k))hidden.delete(k);
    draw();syncToggles();
  }
  function emit(r){focusRow(r);if(hoverCb)hoverCb(r);}
  function draw(){
    if(!S)return;
    const w=Math.max(280,plot.clientWidth),h=innerWidth<600?240:320;
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.setAttribute('width',w);svg.setAttribute('height',h);svg.textContent='';
    const all=S.rows.flatMap(s=>s.pct).filter(v=>v!=null);/* 숨긴 행이 있어도 세로 눈금은 그대로 둔다 */
    let lo=Math.min(0,...all),hi=Math.max(100,...all);const step=(hi-lo)>200?50:25;lo=Math.floor(lo/step)*step;hi=Math.ceil(hi/step)*step;
    const n=S.n,xs=n>1?(w-M.l-M.r)/(n-1):0,X=i=>M.l+(n>1?i*xs:(w-M.l-M.r)/2),Y=v=>M.t+(hi-v)/(hi-lo)*(h-M.t-M.b);
    G={w,h,X,Y,xs,lo,hi};
    const mk=(tag,attrs,parent=svg)=>{const e=document.createElementNS(SVG,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);parent.append(e);return e;};
    for(let v=lo;v<=hi;v+=step){
      mk('line',{x1:M.l,x2:w-M.r,y1:Y(v),y2:Y(v),class:v===0?'ax0':'grid'});
      const t=mk('text',{x:M.l-8,y:Y(v)+4,class:'tk','text-anchor':'end'});t.textContent=v;
    }
    const every=Math.max(1,Math.ceil(n/Math.max(2,Math.floor((w-M.l-M.r)/64))));
    for(let i=0;i<n;i+=every){const t=mk('text',{x:X(i),y:h-8,class:'tk','text-anchor':'middle'});t.textContent=String(S.dates[i]).replace(/^(\d{4})[-./]\s?/,'').replace(/-/g,'/');}
    const unit=mk('text',{x:M.l,y:12,class:'tk'});unit.textContent=$t('가장 큰 값 = 100','Highest value = 100');
    paths=S.rows.map((s,r)=>{const ci=s.row.ci||0;const p=mk('path',{class:'ln','stroke-dasharray':lineDash(ci)});p.style.stroke=lineColor(ci);return p;});
    G.xh=mk('line',{class:'xh',y1:M.t,y2:h-M.b,x1:0,x2:0});
    G.dot=mk('circle',{class:'xd',r:5,cx:0,cy:0});
    G.xh.style.visibility=G.dot.style.visibility='hidden';
    setPaths();applyFocus();paths.forEach((p,r)=>{p.style.display=shown(r)?'':'none';});
  }
  function syncToggles(){
    legendBtns.forEach((b,r)=>{const on=shown(r);b.setAttribute('aria-pressed',on);b.classList.toggle('off',!on);});
    if(legendBtns.all){const any=S.rows.some((_,r)=>!shown(r));legendBtns.all.textContent=any?$t('모두 보기','Show all'):$t('모두 숨기기','Hide all');}
    if(G){paths.forEach((p,r)=>{p.style.display=shown(r)?'':'none';});}
  }
  function setPaths(){
    const lim=reveal==null?S.n-1:reveal;
    S.rows.forEach((s,r)=>{
      let d='',pen=false;
      for(let i=0;i<=lim;i++){const v=s.pct[i];if(v==null){pen=false;continue;}d+=(pen?'L':'M')+G.X(i).toFixed(1)+' '+G.Y(v).toFixed(1);pen=true;}
      paths[r].setAttribute('d',d);
    });
  }
  function applyFocus(){
    paths.forEach((p,r)=>{p.classList.toggle('dim',focus!=null&&r!==focus);p.classList.toggle('on',r===focus);});
    if(focus!=null&&paths[focus])svg.append(paths[focus]),svg.append(G.xh),svg.append(G.dot);
    legendBtns.forEach((b,r)=>b.classList.toggle('dim',focus!=null&&r!==focus&&shown(r)));
  }
  function focusRow(r){r=r==null?null:r;if(r!=null&&S&&!shown(r))r=null;if(r===focus)return;focus=r;if(G)applyFocus();}
  function showTip(idx,ev){
    if(idx==null){tip.classList.remove('on');G.xh.style.visibility=G.dot.style.visibility='hidden';return;}
    const x=G.X(idx);G.xh.setAttribute('x1',x);G.xh.setAttribute('x2',x);G.xh.style.visibility='';
    tip.textContent='';const t=document.createElement('small');t.textContent=String(S.dates[idx]).replace(/^(\d{4})[-./]\s?/,'').replace(/-/g,'/');tip.append(t);
    const order=S.rows.map((s,r)=>({r,s,v:s.pct[idx]})).filter(o=>o.v!=null&&shown(o.r)).sort((a,b)=>(b.r===focus)-(a.r===focus)||b.v-a.v);
    const ul=document.createElement('ul');
    order.slice(0,8).forEach(({r,s})=>{
      const li=document.createElement('li');if(r===focus)li.className='on';
      const sw=document.createElement('i');sw.className='sw';sw.style.borderTop=swatchStyle(s.row.ci||0);
      const a=document.createElement('span');a.textContent=s.row.label;
      const b=document.createElement('b');b.textContent=(s.row.shown&&s.row.shown[S.s0+idx])||s.vals[idx].toLocaleString(LOC);
      li.append(sw,a,b);ul.append(li);
    });
    if(order.length>8){const li=document.createElement('li');li.textContent=$t(`외 ${order.length-8}개`,`${order.length-8} more`);ul.append(li);}
    tip.append(ul);
    if(focus!=null&&S.rows[focus].pct[idx]!=null){G.dot.setAttribute('cx',x);G.dot.setAttribute('cy',G.Y(S.rows[focus].pct[idx]));G.dot.style.fill=lineColor(S.rows[focus].row.ci||0);G.dot.style.visibility='';}else G.dot.style.visibility='hidden';
    const pr=plot.getBoundingClientRect(),px=ev.clientX-pr.left;
    tip.style.left=(px>pr.width/2?px-16-tip.offsetWidth:px+16)+'px';tip.style.top='8px';tip.classList.add('on');
  }
  const onMove=ev=>{
    if(!G||!S)return;const r=svg.getBoundingClientRect(),sx=(ev.clientX-r.left)*G.w/r.width,sy=(ev.clientY-r.top)*G.h/r.height;
    const lim=reveal==null?S.n-1:reveal;
    let idx=S.n>1?Math.round((sx-M.l)/G.xs):0;idx=Math.max(0,Math.min(lim,idx));
    let near=null,nd=22;S.rows.forEach((s,k)=>{const v=s.pct[idx];if(v==null||!shown(k))return;const d=Math.abs(G.Y(v)-sy);if(d<nd){nd=d;near=k;}});
    emit(near);showTip(idx,ev);
  };
  svg.addEventListener('pointermove',onMove);svg.addEventListener('pointerdown',onMove);
  /* 손가락으로 누른 행은 손을 떼도 남겨 둔다 */
  svg.addEventListener('pointerleave',ev=>{if(ev.pointerType==='touch')return;emit(null);if(G)showTip(null);});
  new ResizeObserver(()=>{if(S)draw();}).observe(plot);
  return {render,focusRow,onHover:cb=>{hoverCb=cb;},onToggle:cb=>{toggleCb=cb;},reveal:c=>{reveal=c;if(G)setPaths();}};
}
const mkSw=ci=>{const i=document.createElement('i');i.className='sw';i.style.borderTop=swatchStyle(ci||0);return i;};
const E=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const dd=s=>String(s).replace(/^(\d{4})[-./]\s?/,'').replace(/-/g,'/');
const pWords=p=>p<.01?$t('우연으로 보기 어려움','Very unlikely to be chance'):p<.05?$t('우연일 가능성 낮음','Unlikely to be chance'):$t('우연일 수 있음','Could be chance');
/* p값을 사람 말로: 관계가 없는데도 이만큼이 우연히 나올 확률 */
const pPct=p=>p<.001?$t('0.1% 미만','under 0.1%'):p<.01?(p*100).toFixed(1)+'%':Math.round(p*100)+'%';
const pPlain=p=>$t('우연히 이럴 확률 ','odds of this by chance: ')+pPct(p);
/* 조사: 낱말 끝 받침에 맞춰 고른다. jo('이익','이/가') → '이익이'. 숫자·영문 끝은 읽는 소리로, %는 '퍼센트'로 본다 */
function jo(w,pair){
  const [a,b]=pair.split('/'),t=String(w).replace(/[\s)\]}'"’”]+$/,''),c=t.slice(-1),k=c.charCodeAt(0);
  let jong=null;
  if(k>=0xAC00&&k<=0xD7A3)jong=(k-0xAC00)%28;
  else if(/[0-9]/.test(c))jong='0136780'.includes(c)?(c==='1'||c==='7'||c==='8'?8:1):0;
  else if(/[a-z]/i.test(c))jong=/[lr]/i.test(c)?8:/[mn]/i.test(c)?1:0;
  else jong=0;
  if(a==='으로')return w+(jong&&jong!==8?'으로':'로');
  return w+(jong?a:b);
}
const r2s=r=>(r<0?'−':'')+Math.abs(r).toFixed(2);
/* 하루 변화(전날 대비)에서 요일 차이를 뺀다. 주말마다 같이 줄어드는 것만으로 짝이 되지 않게 한다. 요일을 알고 28일 이상일 때만 */
function dayDiffs(vals,wd){
  const d=diffs(vals);if(!wd||vals.length<28)return d;
  const sum=Array(7).fill(0),c=Array(7).fill(0);d.forEach((v,i)=>{if(v!=null){sum[wd[i]]+=v;c[wd[i]]++;}});
  return d.map((v,i)=>v==null||c[wd[i]]<3?null:v-sum[wd[i]]/c[wd[i]]);
}
/* k 일 전 값과의 상관(자기상관) 1~3일치 */
function selfCorr(v){return [1,2,3].map(k=>{const q=pairUp(v,v,k),f=fit(q.xs,q.ys);return f?f.r:0;});}
/* 하루 변화끼리 맞춘 직선의 p: 어제 튀면 오늘 되돌아오는 성질(자기상관)만큼 날수를 줄여 세고, 요일을 뺐으면 그 몫(6)도 뺀다 */
function fairP(f,ax,ay,wd){const infl=Math.max(1,1+2*ax.reduce((a,r,k)=>a+r*ay[k],0));return pOfR(f.r,f.n/infl-(wd?6:0));}
const lagMax=n=>Math.min(UN===UNITS.day?7:4,Math.floor(n/4));
/* b 가 a 를 며칠 어긋나 따라가나. 같은 날과, 기간 1/4(최대 7일) 안의 앞뒤 어긋남을 모두 재서 p 가 가장 낮은 것을 고른다.
   같은 날에 0.05 의 절반, 어긋난 날 2L 가지에 나머지 절반을 나눠 준다(본페로니 보정). 어긋남은 같은 날보다 5배 낮을 때만 쓴다 */
function lagScan(a,b,n,ax,ay,wd){
  const L=lagMax(n),m=4*L,at=k=>{const q=pairUp(a,b,k),f=fit(q.xs,q.ys);if(!f||f.n<8)return null;return {k,f,q,raw:fairP(f,ax,ay,wd)};};
  const z=at(0);let best=z?{...z,p:Math.min(1,z.raw*2),m:2}:null;const p0=best?best.p:1;
  for(let k=-L;k<=L;k++){if(!k)continue;const x=at(k);if(!x)continue;const p=Math.min(1,x.raw*m);if((!best||p<best.p)&&p<p0/5)best={...x,p,m};}
  return best;
}
/* 모든 행 조합(N×N)을 비교해 명제로 쓸 만한 짝만 남긴다. 거르는 순서:
   1) 짝마다 위 lagScan  2) 짝 전체에 벤저미니·호크버그 보정(남긴 것 가운데 우연이 섞이는 비율 5% 이하)
   3) 상관 0.3 이상  4) 가장 크게 흔드는 하루를 빼도 5% 안  5) 앞 행이 오른 날 가운데 60% 이상에서 명제가 맞음 */
function findPairs(S){
  const R=S.rows.length,wd=weekdays(S.dates),adj=wd&&S.n>=28?wd:null,D=S.rows.map(s=>dayDiffs(s.vals,adj)),raw=S.rows.map(s=>diffs(s.vals)),A=D.map(selfCorr),all=[];
  let tested=0;
  for(let i=0;i<R;i++)for(let j=i+1;j<R;j++){const x=lagScan(D[i],D[j],S.n,A[i],A[j],adj);if(!x)continue;tested++;all.push({i,j,...x});}
  all.sort((a,b)=>a.p-b.p);let cut=0;all.forEach((x,k)=>{if(x.p<=.05*(k+1)/tested)cut=k+1;});
  const out=[];
  for(const x of all.slice(0,cut)){
    if(Math.abs(x.f.r)<.3)continue;
    const {xs,ys}=x.q,inf=xs.map((v,k)=>Math.abs((v-x.f.mx)*(ys[k]-x.f.my))),w=inf.indexOf(Math.max(...inf)),f1=fit(xs.filter((_,k)=>k!==w),ys.filter((_,k)=>k!==w));
    if(!f1||f1.r*x.f.r<=0||fairP(f1,A[x.i],A[x.j],adj)>=.05)continue;
    /* 앞서 움직인 행을 주어(a)로 */
    const lag=Math.abs(x.k),a=x.k<0?x.j:x.i,b=x.k<0?x.i:x.j,same=x.f.r>0,q=pairUp(raw[a],raw[b],lag);let up=0,hit=0;q.xs.forEach((v,k)=>{if(v>0&&q.ys[k]!==0){up++;if((q.ys[k]>0)===same)hit++;}});
    if(up<4||hit/up<.6)continue;
    out.push({a,b,lag,same,r:x.f.r,n:x.f.n,p:x.p,up,hit});
  }
  /* 다른 행을 거쳐 이어진 짝(노출→클릭→방문에서 노출→방문)은 via 로 표시해 뒤로 뺀다. 약한 짝부터, 가운데 행 c 를 고정했을 때
     남는 상관(편상관)이 0.3 밑이고 어긋난 날수도 맞아떨어지면 거친 짝으로 본다 */
  const key=(a,b)=>a<b?a+'|'+b:b+'|'+a,E1=new Map(out.map(x=>[key(x.a,x.b),x])),lagOf=(x,a)=>x.a===a?x.lag:-x.lag;
  out.sort((x,y)=>Math.abs(x.r)-Math.abs(y.r));
  for(const x of out)for(let c=0;c<R;c++){
    if(c===x.a||c===x.b)continue;const u=E1.get(key(x.a,c)),v=E1.get(key(c,x.b));if(!u||!v||u.via!=null||v.via!=null)continue;
    if(Math.abs(u.r)<Math.abs(x.r)||Math.abs(v.r)<Math.abs(x.r)||lagOf(u,x.a)+lagOf(v,c)!==x.lag)continue;
    const pr=(x.r-u.r*v.r)/Math.sqrt(Math.max(1e-9,(1-u.r**2)*(1-v.r**2)));if(Math.abs(pr)<.3){x.via=c;break;}
  }
  out.sort((x,y)=>(x.via!=null)-(y.via!=null)||Math.abs(y.r)-Math.abs(x.r));
  return {pairs:out,direct:out.filter(x=>x.via==null).length,tested,adj:!!adj};
}

/* 목표 대비 칸 표: 행 × 날짜(「주」로 묶으면 행 × 주) 달성률을 신호 색 칸으로 보여 준다. 목표 대비의 기본 화면이다.
   누르면 3D 에 그날·그 주를 표시한다. 가장 최근 날이 보이게 오른쪽 끝으로 넘겨 둔다 */
function createSignal(box){
  box.textContent='';box.hidden=true;
  const head=E('div','ch-head'),h2=E('h2',null,$t('목표 대비','Against goals')),per=E('p','co');head.append(h2,per);
  const wrap=E('div','sgt');box.append(head,wrap);
  let goCb=null,focusCb=null;
  const WD=KO?['일','월','화','수','목','금','토']:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  function render(model,{days=14,lo=.7,unit='d'}={}){
    const S=slice(model,days),G=signal(S,lo);box.hidden=!G.any;wrap.textContent='';if(!G.any)return false;
    const wk=unit==='w',starts=new Set(G.weeks.map(w=>w.c0));
    per.textContent=$t(`최근 ${span_(S.n)} · 가장 최근 미달 ${G.cnt[0]} · 주의 ${G.cnt[1]} · 달성 ${G.cnt[2]}`,`Last ${span_(S.n)} · latest: ${G.cnt[0]} missed, ${G.cnt[1]} close, ${G.cnt[2]} met`);
    const tb=E('table'),hd=E('thead'),hr=E('tr'),body=E('tbody');
    const th=(t,sub,cls)=>{const h=E('th',cls,t);h.scope='col';if(sub)h.append(E('small',null,sub));return h;};
    hr.append(E('td'));
    if(wk)G.weeks.forEach(w=>hr.append(th($t(dd(S.dates[w.c0])+' 주','Week of '+dd(S.dates[w.c0])),w.open?$t('진행 중','in progress'):'')));
    else S.dates.forEach((d,i)=>hr.append(th(dd(d),G.wd?WD[G.wd[i]]:'',i>0&&starts.has(i)?'wk':null)));
    hd.append(hr);tb.append(hd,body);
    const cell=(lvl,deep,text,label,spec,open,cls)=>{
      const td=E('td',cls);if(lvl==null){td.append(E('span','sgc na','–'));return td;}
      const b=E('button','sgc '+SG[lvl]+(lvl===0&&deep>1?' d'+Math.min(3,deep):'')+(open?' open':''),text);b.type='button';b.setAttribute('aria-label',label);b.title=label;
      b.addEventListener('click',()=>{if(goCb)goCb(spec);});td.append(b);return td;};
    G.rows.forEach((x,r)=>{
      if(!x)return;
      const row=S.rows[r].row,tr=E('tr'),h=E('th'),nm=E('span','rn');h.scope='row';nm.append(mkSw(row.ci||0),row.label);h.append(nm);
      const w=x.lw>=0?x.weeks[x.lw]:null,nw=x.now,note=w&&w.red>=2?missRun(w.red,$t('주','week')):nw&&nw.lvl===0&&nw.red>=2?missRun(nw.red,$t(UN.k[0],UN.e[0])):nw&&nw.lvl===2&&nw.grn>=3?$t(`${nw.grn}${UN.k[0]} 연속 달성`,`Met ${span_(nw.grn)} in a row`):'';
      if(note)h.append(E('small',null,note));
      tr.append(h);
      if(wk)x.weeks.forEach(v=>{const cols=[];for(let i=v.c0;i<=v.c1;i++)cols.push(i);
        tr.append(cell(v.lvl,v.red,pc(v.rate),`${row.label} ${dd(S.dates[v.c0])} ${pc(v.rate)}${v.lvl==null?'':' '+SGN[v.lvl]}`,{rows:[r],cols,text:`${dd(S.dates[v.c0])}~${dd(S.dates[v.c1])} · ${pc(v.rate)}`},v.open));});
      else S.dates.forEach((d,i)=>{const l=x.lvl[i],t=`${dd(d)} · ${pc(x.rate[i])}`;
        tr.append(cell(l,x.red[i],pc(x.rate[i]),`${row.label} ${t}${l==null?'':' '+SGN[l]}`,{rows:[r],cols:[i],text:t},false,i>0&&starts.has(i)?'wk':null));});
      tr.addEventListener('pointerenter',()=>{if(focusCb)focusCb(r);});tr.addEventListener('pointerleave',()=>{if(focusCb)focusCb(null);});
      body.append(tr);
    });
    wrap.classList.toggle('day',!wk);wrap.append(tb);
    requestAnimationFrame(()=>{wrap.scrollLeft=wrap.scrollWidth;});
    return true;
  }
  return {render,onGo:cb=>{goCb=cb;},onFocus:cb=>{focusCb=cb;}};
}

/* 같이 움직이는 행: 모든 행 조합을 비교해 우연으로 보기 어려운 짝만 명제로 보여 준다(기본).
   두 행을 직접 골라 상관 행렬·산점도·회귀선으로 보는 화면은 「두 행 직접 비교」에 접어 둔다. 둘 다 시트 전체 날짜로 계산한다 */
const PROP_MAX=6;
function createPair(box){
  box.textContent='';
  const head=E('div','ch-head'),h2=E('h2',null,$t('같이 움직이는 행','Rows that move together')),per=E('p','co');head.append(h2,per);
  const pl=E('ol','props'),more=btn('ghost s'),det=E('details','pdet'),dsum=E('summary');dsum.append(icon('right'),E('span',null,$t('두 행 직접 비교','Compare two rows yourself')));more.hidden=true;
  const ctl=E('div','pctl');
  const sel=(id,txt)=>{const l=E('label','fld',txt),s=E('select');s.id=id;l.htmlFor=id;l.append(s);return [l,s];};
  const [xL,xS]=sel('s3px',$t('가로','X')),[yL,yS]=sel('s3py',$t('세로','Y')),[gL,gS]=sel('s3pg',$t('시차','Lag'));
  const bS=seg($t('비교','Compare'),[['v',$t('값 그대로','Values')],['d',$t('변화끼리','Changes')]],'v'),bL=E('div','fld');bL.append(E('span',null,$t('비교','Compare')),bS);
  const o0=E('option',null,$t('자동','Auto'));o0.value='auto';gS.append(o0);
  for(let k=-7;k<=7;k++){const o=E('option',null,k===0?$t('차이 없음','None'):k>0?$t(`세로가 ${span_(k)} 뒤`,`Y ${span_(k)} later`):$t(`세로가 ${span_(-k)} 앞`,`Y ${span_(-k)} earlier`));o.value=String(k);gS.append(o);}
  ctl.append(xL,yL,bL,gL);
  const body=E('div','pbody'),mx=E('div','mx'),right=E('div','pright'),kv=E('dl','kv'),warn=E('p','pwarn');warn.hidden=true;
  const sgH=E('h3','sh',$t('읽는 법','How to read this')),sg=E('ul','sig plain');
  const plot=E('div','plot sc'),svg=document.createElementNS(SVG,'svg'),tip=E('div','tip ctip');svg.setAttribute('role','img');plot.append(svg,tip);
  right.append(sgH,sg,kv,warn,plot);body.append(mx,right);
  det.append(dsum,ctl,body);box.append(head,pl,more,det);
  let S=null,keys=[],X=0,Y=1,changeCb=null,goCb=null,focusCb=null,cur=null,wd=null,F=null,openAll=false;
  const keyOf=r=>S.rows[r].row.key||S.rows[r].row.label;
  const dd1=r=>dayDiffs(S.rows[r].vals,wd),series=r=>bS.value==='d'?dd1(r):S.rows[r].vals;
  /* 하루 변화로 비교할 때의 p 는 명제와 같은 방법으로 구한다 */
  const fitOf=(q,b)=>{const f=fit(q.xs,q.ys);if(f&&b==='d')f.p=fairP(f,selfCorr(dd1(X)),selfCorr(dd1(Y)),wd);return f;};
  /* 자동 시차: 함께 오르는 추세에 묻히지 않게 하루 변화끼리 비교한다(lagScan) */
  function bestLag(){const a=dd1(X),b=dd1(Y);return lagScan(a,b,S.n,selfCorr(a),selfCorr(b),wd);}
  /* 명제 목록. 누르면 그 두 행을 3D 에 표시하고 아래 「두 행 직접 비교」도 그 짝으로 맞춘다 */
  function props(){
    const N=S.rows.length,ps=F.pairs,base=Math.min(PROP_MAX,F.direct);pl.textContent='';
    per.textContent=F.tested?$t(`${span_(S.n)} · ${N}×${N} 조합 ${F.tested}개 중 ${ps.length}개가 뚜렷함`,`${span_(S.n)} · ${ps.length} of ${pl_(F.tested,'pair')} (${N}×${N}) stand out`):'';
    per.title=$t(`${UN.k[5]}끼리 비교${F.adj?', 요일 차이는 뺌':''}. 앞뒤 ${span_(lagMax(S.n))} 어긋남까지 재고, 조합 수만큼 보정해 우연이 섞일 비율을 5% 아래로 둠`,`Compares each ${UN.e[4]}${F.adj?', with weekday effects removed':''}. Tests lags up to ${span_(lagMax(S.n))} and corrects for the number of pairs, keeping false finds under 5%`);
    const show=openAll?ps:ps.slice(0,base);
    show.forEach(x=>{
      const li=E('li'),b=E('button','prop'),tx=E('span','ptx'),na=S.rows[x.a].row,nb=S.rows[x.b].row,chip=r=>{const c=E('span','cc');c.append(mkSw(r.ci),r.label);return c;},josa=(w,k)=>jo(w,k).slice(String(w).length),sh=x.hit/x.up;b.type='button';
      if(KO){if(x.lag)tx.append(chip(na),josa(na.label,'이/가')+' 오르면 ',E('b',null,span_(x.lag)+' 뒤'),' ');else tx.append(chip(na),josa(na.label,'이/가')+` 오른 ${UN.k[3]}에는 `);
        tx.append(chip(nb),x.same?'도 오른다':josa(nb.label,'은/는')+' 내린다');}
      else{tx.append('When ',chip(na),' rises, ',chip(nb),x.same?' rises too':' falls');if(x.lag)tx.append(' ',E('b',null,span_(x.lag)+' later'));}
      const ev=E('span','pev'),br=E('span','pbar'),fl=E('i');fl.style.width=Math.round(sh*100)+'%';br.append(fl);br.setAttribute('aria-hidden','true');ev.append(br,E('span','pct',$t(`오른 ${x.up}${UN.k[0]==='개월'?'달':UN.k[0]} 중 ${x.hit}${UN.k[0]==='개월'?'달':UN.k[0]}`,`${x.hit} of ${span_(x.up)}`)),E('span','pr2',$t('상관 ','corr. ')+r2s(x.r)));ev.title=$t(`${span_(x.n)} 비교 · `,`${span_(x.n)} compared · `)+pPlain(x.p)+(x.via!=null?$t(` · ${jo(S.rows[x.via].row.label,'을/를')} 거쳐 이어짐`,` · linked through ${S.rows[x.via].row.label}`):'');
      b.append(tx,ev,icon('right'));
      b.addEventListener('pointerenter',()=>{if(focusCb)focusCb(x.a);});b.addEventListener('pointerleave',()=>{if(focusCb)focusCb(null);});
      b.addEventListener('click',()=>{X=x.a;Y=x.b;bS.value='d';gS.value=String(x.lag);xS.value=String(X);yS.value=String(Y);matrix();draw();emit();if(goCb)goCb({rows:[x.a,x.b],cols:null,text:$t(`${x.lag?span_(x.lag)+' 뒤 ':''}${x.same?'같이':'반대로'} 움직임 · 상관 ${r2s(x.r)}`,`Move ${x.same?'together':'in opposite directions'}${x.lag?', '+span_(x.lag)+' apart':''} · correlation ${r2s(x.r)}`)});});
      li.append(b);pl.append(li);
    });
    more.hidden=ps.length<=base;if(!more.hidden)setBtn(more,openAll?'up':'down',openAll?$t('접기','Show fewer'):$t((F.direct<=PROP_MAX?'다른 행을 거쳐 이어진 ':'')+`${ps.length-base}개 더 보기`,`Show ${ps.length-base} more`+(F.direct<=PROP_MAX?' linked through another row':'')));
    if(!ps.length)pl.append(E('li','none',F.tested||S.n>=10?$t('우연으로 보기 어려운 조합이 없습니다','No pair stands out from chance'):$t(`값이 ${span_(S.n)}치뿐이라 비교할 수 없습니다. 10${UN.k[0]} 이상 필요합니다`,`Only ${span_(S.n)} of data. At least 10 are needed`)));
  }
  more.addEventListener('click',()=>{openAll=!openAll;props();});
  function render(model,{pair,basis,lag}={}){
    S=slice(model,model.dates.length);wd=S.n>=28?weekdays(S.dates):null;F=findPairs(S);openAll=false;keys=S.rows.map((_,r)=>keyOf(r));
    for(const s of [xS,yS]){s.textContent='';S.rows.forEach((x,r)=>{const o=E('option',null,x.row.label);o.value=String(r);s.append(o);});}
    if(pair){const a=keys.indexOf(pair[0]),b=keys.indexOf(pair[1]);if(a>=0)X=a;if(b>=0)Y=b;}
    else if(F.pairs.length){X=F.pairs[0].a;Y=F.pairs[0].b;}
    if(X>=S.rows.length)X=0;if(Y>=S.rows.length||Y===X)Y=S.rows.length>1?(X===0?1:0):0;
    if(basis)bS.value=basis==='d'?'d':'v';if(lag!=null&&[...gS.options].some(o=>o.value===String(lag)))gS.value=String(lag);
    xS.value=String(X);yS.value=String(Y);
    box.hidden=S.rows.length<2;if(box.hidden){cur=null;return;}
    props();matrix();draw();
  }
  function emit(){if(changeCb)changeCb({pair:[keys[X],keys[Y]],basis:bS.value,lag:gS.value});}
  /* 상관 행렬: 칸 색이 짙을수록 강하게 같이(주황) 또는 반대로(파랑) 움직임 */
  function matrix(){
    mx.textContent='';const n=S.rows.length,A=S.rows.map((_,r)=>series(r)),AC=bS.value==='d'?A.map(selfCorr):null;
    const g=E('div','mxg');g.style.gridTemplateColumns=`minmax(64px,max-content) repeat(${n},minmax(32px,1fr))`;
    g.append(E('span','mxc'));
    S.rows.forEach((s,c)=>{const h=E('span','mxh');h.append(mkSw(s.row.ci));h.title=s.row.label;g.append(h);});
    S.rows.forEach((s,r)=>{
      const rh=E('span','mxr');rh.append(mkSw(s.row.ci),s.row.label);g.append(rh);
      S.rows.forEach((o,c)=>{
        if(r===c){g.append(E('span','mxc self'));return;}
        const p=pairUp(A[r],A[c],0),f=fit(p.xs,p.ys),v=f?f.r:null;if(f&&bS.value==='d')f.p=fairP(f,AC[r],AC[c],wd);
        const b=E('button','mxc'+((r===Y&&c===X)||(r===X&&c===Y)?' on':'')+(f&&f.p<.05?' sig':''));b.type='button';
        b.textContent=v==null?'':(v<=-.005?'−':'')+Math.abs(v).toFixed(2).replace(/^0/,'');
        const k=v==null?0:Math.round(Math.abs(v)*70);b.style.background=v==null?'none':`color-mix(in srgb, var(${v>=0?'--s2':'--s1'}) ${k}%, var(--mat-raise))`;
        b.setAttribute('aria-label',`${s.row.label} × ${o.row.label}: ${v==null?'–':v.toFixed(2)}`);
        b.title=`${o.row.label} ↔ ${s.row.label} ${v==null?'':v.toFixed(2)}${f?' · '+pPlain(f.p):''}`;
        b.addEventListener('click',()=>{X=c;Y=r;xS.value=String(X);yS.value=String(Y);const at=[...g.children].indexOf(b);matrix();const nb=mx.querySelector('.mxg').children[at];if(nb)nb.focus({preventScroll:true});draw();emit();});
        b.addEventListener('pointerenter',()=>{if(focusCb)focusCb(r);});b.addEventListener('pointerleave',()=>{if(focusCb)focusCb(null);});
        g.append(b);
      });
    });
    mx.append(g,E('p','mxn',$t('칸의 숫자는 상관계수(−1~1)입니다. 주황은 같이, 파랑은 반대로 움직인 짝입니다. 굵은 숫자는 우연히 이럴 확률이 5% 미만인 짝입니다.','Each cell is a correlation from −1 to 1. Orange pairs move together, blue pairs move in opposite directions. Bold means under 5% odds of chance.')));
  }
  function kvRow(k,v,tipText){const dt=E('dt',null,k),de=E('dd',null,v);if(tipText)dt.title=tipText;kv.append(dt,de);}
  function draw(){
    if(!S||S.rows.length<2)return;
    const a=series(X),b=series(Y),auto=gS.value==='auto'?bestLag():null,lag=auto?auto.k:gS.value==='auto'?0:+gS.value,p=pairUp(a,b,lag),f=fitOf(p,bS.value);
    if(f&&auto&&auto.k)f.p=Math.min(1,f.p*auto.m);
    const nx=S.rows[X].row.label,ny=S.rows[Y].row.label,dTxt=bS.value==='d'?$t(' '+UN.k[5],' ('+UN.e[4]+')'):'';
    kv.textContent='';cur={p,f,lag};
    sg.textContent='';
    if(!f){kvRow($t('표본','Sample'),span_(p.xs.length));svg.textContent='';warn.hidden=true;sg.append(E('li',null,$t('두 행 모두 값이 있는 때가 3번보다 적어 비교할 수 없습니다.','The two rows share fewer than 3 points, so they cannot be compared.')));return;}
    const strength=Math.abs(f.r)>=.7?$t('강하게','strongly'):Math.abs(f.r)>=.4?$t('어느 정도','moderately'):Math.abs(f.r)>=.2?$t('약하게','weakly'):$t('거의 안','hardly');
    kvRow($t('상관계수','Correlation'),`${f.r.toFixed(2)} · ${strength} ${Math.abs(f.r)<.2?$t('같이 움직임','related'):f.r>0?$t('같은 쪽','together'):$t('반대쪽','opposite')}`,$t('1이면 늘 같은 쪽, −1이면 늘 반대쪽, 0이면 관계없음','1 = always together, −1 = always opposite, 0 = unrelated'));
    kvRow($t('설명력','Explained'),`${Math.round(f.r2*100)}%`,$t(`${ny}${dTxt} 오르내림 중 ${jo(nx+dTxt,'으로/로')} 설명되는 몫 (R²)`,`Share of the movement in ${ny} explained by ${nx} (R²)`));
    const step=Math.pow(10,Math.floor(Math.log10(Math.max(f.sx,1e-9))));
    kvRow($t('기울기','Slope'),$t(`${nx}${dTxt} ${fmtNum(step)} 늘 때 ${ny}${dTxt} ${fmtSigned(f.slope*step)}`,`${nx} +${fmtNum(step)} → ${ny} ${fmtSigned(f.slope*step)}`));
    kvRow($t('시차','Lag'),lag===0?$t('차이 없음','None'):lag>0?$t(`${jo(ny,'이/가')} ${span_(lag)} 뒤`,`${ny} ${span_(lag)} later`):$t(`${jo(ny,'이/가')} ${span_(-lag)} 앞`,`${ny} ${span_(-lag)} earlier`));
    kvRow($t('믿을 만한가','Reliability'),`${pWords(f.p)} · p ${f.p<.001?'< 0.001':f.p.toFixed(3)} · ${span_(f.n)}`,$t('관계가 없는데도 이만큼의 상관이 우연히 나올 확률','Odds of a correlation this large when the rows are unrelated'));
    /* 읽는 법: 결론 → 얼마나 → 다른 방식으로 비교해도 남는지 → 시차 → 한 날에 흔들리는지 → 표본 */
    {const note=x=>sg.append(E('li',null,x)),sig=f.p<.05,pct2=Math.round(f.r2*100);
      if(sig){note($t(`${jo(nx+dTxt,'과/와')} ${jo(ny+dTxt,'은/는')} ${f.r>0?'같은 쪽으로':'반대쪽으로'} 움직였습니다. ${jo(pPlain(f.p),'이라/라')} 우연으로 보기 어렵습니다.`,`${nx} and ${ny} moved ${f.r>0?'together':'in opposite directions'}. Unlikely to be chance (${pPlain(f.p)}).`));
        note($t(`${jo(ny+dTxt,'이/가')} 오르내린 폭의 약 ${pct2}%가 ${jo(nx+dTxt,'과/와')} 함께 움직인 몫입니다.`,`About ${pct2}% of the movement in ${ny} goes along with ${nx}.`));}
      else note($t(`둘이 관계있다고 말하기 어렵습니다. 관계가 없어도 이 정도 상관(${r2s(f.r)})은 나옵니다(${pPlain(f.p)}).`,`Not enough evidence that they are related. A correlation of ${r2s(f.r)} can appear by chance (${pPlain(f.p)}).`));
      if(bS.value==='v'){const oq=pairUp(dd1(X),dd1(Y),lag),fo=fitOf(oq,'d');
        if(fo&&sig&&fo.p>=.05)note($t(`${UN.k[5]}끼리 비교하면 관계가 사라집니다. 둘 다 같은 쪽으로 흘러서 생긴 겉보기 상관일 수 있습니다.`,`The link disappears when you compare each ${UN.e[4]}. Both rows may simply be drifting the same way.`));
        else if(fo&&sig)note($t(`${UN.k[5]}끼리 비교해도 관계가 남습니다(상관 ${r2s(fo.r)}).`,`The link holds when you compare each ${UN.e[4]} (correlation ${r2s(fo.r)}).`));}
      if(f.n>=6){let worst=null;for(let k=0;k<f.n;k++){const fk=fit(p.xs.filter((_,i)=>i!==k),p.ys.filter((_,i)=>i!==k));if(fk&&(!worst||Math.abs(fk.r-f.r)>Math.abs(worst.f.r-f.r)))worst={k,f:fk};}
        if(worst&&((worst.f.p<.05)!==sig||Math.abs(worst.f.r-f.r)>=.2)){const at=dd(S.dates[p.ix[worst.k]]);note($t(`${at} 하나를 빼면 상관이 ${r2s(f.r)} → ${r2s(worst.f.r)}로 바뀝니다. 그 값 하나에 흔들리는 결과입니다.`,`Without ${at} the correlation goes from ${r2s(f.r)} to ${r2s(worst.f.r)}. This result leans on a single point.`));}}
    }
    /* 둘 다 기간 내내 오르거나 내리면 값끼리 상관이 부풀어 보인다 */
    const tA=fit(...(()=>{const xs=[],ys=[];S.rows[X].vals.forEach((v,i)=>{if(v!=null){xs.push(i);ys.push(v);}});return [xs,ys];})()),tB=fit(...(()=>{const xs=[],ys=[];S.rows[Y].vals.forEach((v,i)=>{if(v!=null){xs.push(i);ys.push(v);}});return [xs,ys];})());
    warn.textContent='';warn.hidden=!(bS.value==='v'&&tA&&tB&&tA.p<.05&&tB.p<.05);
    if(!warn.hidden){const bt=btn('s',null,$t('변화끼리 보기','Compare changes'));bt.addEventListener('click',()=>{bS.value='d';matrix();draw();emit();});warn.append($t('두 행 모두 한쪽으로 흘러 상관이 부풀 수 있습니다 ','Both rows drift over time, which can inflate the correlation '),bt);}
    scatter(nx+dTxt,ny+dTxt);
  }
  const M={l:56,r:16,t:16,b:40};
  function scatter(lx,ly){
    const {p,f}=cur,w=Math.max(280,plot.clientWidth),h=innerWidth<600?260:320;
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.setAttribute('width',w);svg.setAttribute('height',h);svg.textContent='';
    svg.setAttribute('aria-label',$t(`${lx}, ${ly} 산점도, 상관계수 ${f.r.toFixed(2)}`,`Scatter plot of ${lx} and ${ly}, correlation ${f.r.toFixed(2)}`));
    const ext=a=>{let lo=Math.min(...a),hi=Math.max(...a);if(lo===hi){lo-=1;hi+=1;}const pad=(hi-lo)*.08;return [lo-pad,hi+pad];};
    const [x0,x1]=ext(p.xs),[y0,y1]=ext(p.ys),Xp=v=>M.l+(v-x0)/(x1-x0)*(w-M.l-M.r),Yp=v=>M.t+(y1-v)/(y1-y0)*(h-M.t-M.b);
    const mk=(tag,at)=>{const e=document.createElementNS(SVG,tag);for(const k in at)e.setAttribute(k,at[k]);svg.append(e);return e;};
    for(let k=0;k<=4;k++){const yv=y0+(y1-y0)*k/4,xv=x0+(x1-x0)*k/4;mk('line',{x1:M.l,x2:w-M.r,y1:Yp(yv),y2:Yp(yv),class:'grid'});const t=mk('text',{x:M.l-8,y:Yp(yv)+4,class:'tk','text-anchor':'end'});t.textContent=fmtNum(yv);const u=mk('text',{x:Xp(xv),y:h-22,class:'tk','text-anchor':'middle'});u.textContent=fmtNum(xv);}
    const ax=mk('text',{x:w-M.r,y:h-4,class:'tk','text-anchor':'end'});ax.textContent=lx+' →';
    const ay=mk('text',{x:M.l,y:10,class:'tk'});ay.textContent='↑ '+ly;
    mk('line',{x1:Xp(x0),y1:Yp(f.icept+f.slope*x0),x2:Xp(x1),y2:Yp(f.icept+f.slope*x1),class:'reg'});
    const last=Math.max(...p.ix);
    p.xs.forEach((xv,k)=>{const c=mk('circle',{cx:Xp(xv),cy:Yp(p.ys[k]),r:p.ix[k]===last?6:4.5,class:'pt'+(p.ix[k]===last?' last':'')});c.dataset.k=k;});
  }
  const ptTip=ev=>{
    const c=ev.target.closest&&ev.target.closest('circle.pt');if(!c||!cur){tip.classList.remove('on');return;}
    const k=+c.dataset.k,i=cur.p.ix[k];tip.textContent='';
    tip.append(E('small',null,dd(S.dates[i])+(cur.lag?` (X: ${dd(S.dates[i-cur.lag])})`:'')));
    const ul=E('ul');[[X,cur.p.xs[k]],[Y,cur.p.ys[k]]].forEach(([r,v])=>{const li=E('li');li.append(mkSw(S.rows[r].row.ci),E('span',null,S.rows[r].row.label),E('b',null,fmtNum(v)));ul.append(li);});tip.append(ul);
    const pr=plot.getBoundingClientRect(),px=ev.clientX-pr.left;tip.style.left=(px>pr.width/2?px-16-tip.offsetWidth:px+16)+'px';tip.style.top='8px';tip.classList.add('on');
  };
  svg.addEventListener('pointermove',ptTip);svg.addEventListener('pointerleave',()=>tip.classList.remove('on'));
  svg.addEventListener('click',ev=>{const c=ev.target.closest&&ev.target.closest('circle.pt');if(!c||!cur||!goCb)return;const i=cur.p.ix[+c.dataset.k];
    goCb({rows:[X,Y],cells:[[X,i-cur.lag],[Y,i]],text:dd(S.dates[i])+(cur.lag?` (${S.rows[X].row.label}: ${dd(S.dates[i-cur.lag])})`:'')});});
  xS.addEventListener('change',()=>{X=+xS.value;if(X===Y){Y=X===0?1:0;yS.value=String(Y);}matrix();draw();emit();});
  yS.addEventListener('change',()=>{Y=+yS.value;if(X===Y){X=Y===0?1:0;xS.value=String(X);}matrix();draw();emit();});
  bS.addEventListener('change',()=>{matrix();draw();emit();});
  gS.addEventListener('change',()=>{draw();emit();});
  new ResizeObserver(()=>{if(S&&S.rows.length>=2&&!box.hidden&&cur&&cur.f)scatter(S.rows[X].row.label+(bS.value==='d'?$t(' '+UN.k[5],' ('+UN.e[4]+')'):''),S.rows[Y].row.label+(bS.value==='d'?$t(' '+UN.k[5],' ('+UN.e[4]+')'):''));}).observe(plot);
  return {render,onChange:cb=>{changeCb=cb;},onGo:cb=>{goCb=cb;},onFocus:cb=>{focusCb=cb;}};
}

window.Sheet3DViewer={$t,KO,LOC,setUnit,createViewer,createChart,createPair,createSignal,fmtRoof,icon,btn,setBtn,seg,_stat:{fit,pOfR,weekdays,slice,signal,weekly,trendRows,findPairs}};
})();
