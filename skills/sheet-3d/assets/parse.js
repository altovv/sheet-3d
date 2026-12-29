/* sheet-3d parser: CSV/TSV text → {unit, dates, rows}. Runs in the browser and in Node (tests).
   Three layouts: dates across the top, dates down the first column, or long rows (date, name, value). */
(function(g){
const MON={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
const ok=(y,m,d)=>m>=1&&m<=12&&d>=1&&d<=31?{y,m,d}:null;
/* Reads one cell as a date. Month-only values ("2026-03", "Mar 2026") get mo:true. mm/dd is read as month first; dmy flips it */
function parseDate(s,dmy){
  s=String(s==null?'':s).trim();if(!s||s.length>32)return null;let m;
  if(m=s.match(/^(\d{4})[-./]\s?(\d{1,2})[-./]\s?(\d{1,2})\.?(?:[T\s(].*)?$/))return ok(+m[1],+m[2],+m[3]);
  if(m=s.match(/^(\d{4})년\s?(\d{1,2})월\s?(\d{1,2})일$/))return ok(+m[1],+m[2],+m[3]);
  if((m=s.match(/^(\d{4})[-./](\d{1,2})$/))||(m=s.match(/^(\d{4})년\s?(\d{1,2})월$/))){const x=ok(+m[1],+m[2],1);return x&&{...x,mo:true};}
  if(m=s.match(/^(\d{1,2})[-./](\d{1,2})[-./](\d{4}|\d{2})$/)){const y=+m[3]<100?2000+ +m[3]:+m[3],f=dmy||+m[1]>12;return f?ok(y,+m[2],+m[1]):ok(y,+m[1],+m[2]);}
  if(m=s.match(/^(\d{1,2})[-/](\d{1,2})\.?\s*(?:\(.\))?$/))return dmy||+m[1]>12?ok(null,+m[2],+m[1]):ok(null,+m[1],+m[2]);
  if(m=s.match(/^(\d{1,2})월\s?(\d{1,2})일(?:\s*\(.\))?$/))return ok(null,+m[1],+m[2]);
  if((m=s.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?$/))&&MON[m[1].slice(0,3).toLowerCase()])return ok(m[3]?+m[3]:null,MON[m[1].slice(0,3).toLowerCase()],+m[2]);
  if((m=s.match(/^(\d{1,2})[\s-]([A-Za-z]{3,9})\.?(?:[\s,-]+(\d{4}))?$/))&&MON[m[2].slice(0,3).toLowerCase()])return ok(m[3]?+m[3]:null,MON[m[2].slice(0,3).toLowerCase()],+m[1]);
  if((m=s.match(/^([A-Za-z]{3,9})\.?[\s-]+(\d{4})$/))&&MON[m[1].slice(0,3).toLowerCase()])return {y:+m[2],m:MON[m[1].slice(0,3).toLowerCase()],d:1,mo:true};
  return null;
}
/* Reads one cell as a number: 1,234 / ₩1,200 / (300) / 12.5% / 1.2K. eu: 1.234,56 */
function num(s,eu){
  s=String(s==null?'':s).trim();if(!s||/[#!]/.test(s))return null;
  const neg=/^\(.*\)$/.test(s);s=s.replace(/[₩$€£¥%()\s\u00a0원건명개]/g,'').replace(/^[−–]/,'-');s=eu?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');
  const m=s.match(/^([+-]?\d*\.?\d+(?:e[+-]?\d+)?)([KMB])?$/i);if(!m)return null;
  const v=+m[1]*({K:1e3,M:1e6,B:1e9}[(m[2]||'').toUpperCase()]||1);return Number.isFinite(v)?(neg?-v:v):null;
}
/* RFC 4180 style: quotes, escaped quotes, line breaks inside quotes. Guesses , ; or tab from the first lines */
function table(text){
  text=String(text).replace(/^\ufeff/,'');const head=text.split(/\r?\n/).slice(0,10).join('\n').replace(/"[^"]*"/g,'');
  const cnt=c=>head.split(c).length,sep=['\t',';',','].reduce((a,b)=>cnt(b)>cnt(a)?b:a,'\t');
  const rows=[];let row=[],cell='',q=false;
  for(let i=0;i<text.length;i++){const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else q=false;}else cell+=c;}
    else if(c==='"'&&!cell)q=true;else if(c===sep){row.push(cell);cell='';}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';}
    else cell+=c;}
  if(cell||row.length){row.push(cell);rows.push(row);}
  return {sep,rows:rows.filter(r=>r.some(x=>String(x).trim()))};
}
const days=(a,b)=>{const y=2001;let n=(Date.UTC(b.y||y,b.m-1,b.d)-Date.UTC(a.y||y,a.m-1,a.d))/864e5;if(!a.y&&n<-180)n+=365;return n;};
function unitOf(ds){
  if(ds.length>1&&ds.every(d=>d.mo))return 'month';
  const g=[];for(let i=1;i<ds.length;i++)g.push(days(ds[i-1],ds[i]));g.sort((a,b)=>a-b);const m=g[g.length>>1];
  return m<=3?'day':m>=6&&m<=8?'week':m>=28&&m<=31?'month':'step';
}
/* error codes: 'empty' | 'nodate' | 'nonum' | 'short' */
function parse(text,{maxRows=300,maxCols=2000}={}){
  const T=table(text);let v=T.rows;if(!v.length)return {error:'empty'};
  const eu=T.sep===';'&&v.some(r=>r.some(c=>/^\s*[+-]?\d{1,3}(\.\d{3})*,\d+\s*%?$/.test(c)));
  const all=v.slice(0,400).flat(),dmy=all.some(c=>{const m=String(c).trim().match(/^(\d{1,2})[-./](\d{1,2})[-./]\d{2,4}$/);return m&&+m[1]>12;});
  const D=c=>parseDate(c,dmy),W=Math.max(...v.map(r=>r.length));
  let hr=0,hb=0;v.slice(0,40).forEach((r,i)=>{const n=r.filter(D).length;if(n>hb){hb=n;hr=i;}});
  let vc=0,vb=0;for(let c=0;c<Math.min(W,20);c++){const n=v.filter(r=>D(r[c])).length;if(n>vb){vb=n;vc=c;}}
  if(Math.max(hb,vb)<3)return {error:Math.max(hb,vb)?'short':'nodate'};
  let dates,ds,rows=[];const full=[];
  if(vb>hb){
    const first=v.findIndex(r=>D(r[vc])),head=first>0?v[first-1]:[],body=v.slice(first).filter(r=>D(r[vc]));
    const cols=[];for(let c=0;c<W;c++)if(c!==vc){const n=body.filter(r=>num(r[c],eu)!=null).length,f=body.filter(r=>String(r[c]||'').trim()).length;cols.push({c,n,f});}
    const nums=cols.filter(x=>x.n>=2&&x.n>=x.f*.6),txt=cols.filter(x=>x.f&&!nums.includes(x)),key=r=>String(r[vc]).trim(),uniq=[...new Set(body.map(key))];
    if(!nums.length)return {error:'nonum'};
    if(uniq.length<body.length&&txt.length){
      /* long rows: one line per date and name. Lines that repeat the same date and name are added up */
      const at=new Map(uniq.map((k,i)=>[k,i])),by=new Map();
      for(const r of body)for(const x of nums){const n=num(r[x.c],eu);if(n==null)continue;const nm=[...txt.map(q=>String(r[q.c]||'').trim()).filter(Boolean),...(nums.length>1?[String(head[x.c]||'').trim()]:[])].join(' · ');
        if(!by.has(nm))by.set(nm,Array(uniq.length).fill(null));const a=by.get(nm),i=at.get(key(r));a[i]=(a[i]||0)+n;}
      dates=uniq;for(const [nm,a] of by)full.push({name:nm||'–',values:a,shown:a.map(()=>'')});
    }else{dates=body.map(key);for(const x of nums)full.push({name:String(head[x.c]||'').trim()||'#'+(x.c+1),values:body.map(r=>num(r[x.c],eu)),shown:body.map(r=>String(r[x.c]||'').trim())});}
  }else{
    const head=v[hr],dc=[];head.forEach((c,i)=>{if(D(c))dc.push(i);});dates=dc.map(i=>String(head[i]).trim());let parent='';
    for(const r of v.slice(hr+1)){const lab=r.slice(0,dc[0]).map(x=>String(x||'').trim());if(lab[0])parent=lab[0];const sub=lab.slice(1).filter(Boolean).join(' · '),nm=lab[0]?[lab[0],sub].filter(Boolean).join(' · '):sub?[parent,sub].filter(Boolean).join(' · '):'';
      if(nm)full.push({name:nm,values:dc.map(i=>num(r[i],eu)),shown:dc.map(i=>String(r[i]||'').trim())});}
  }
  ds=dates.map(D);
  /* oldest first */
  let idx=dates.map((_,i)=>i);if(ds.every(d=>d.y))idx.sort((a,b)=>Date.UTC(ds[a].y,ds[a].m-1,ds[a].d)-Date.UTC(ds[b].y,ds[b].m-1,ds[b].d));else if(days(ds[0],ds[1])<0&&days(ds[0],ds[1])>-60)idx.reverse();
  idx=idx.slice(-maxCols);const pick=a=>idx.map(i=>a[i]),seen={};
  for(const r of full){const values=pick(r.values);if(values.filter(x=>x!=null).length<2)continue;const l=r.name.slice(0,60);seen[l]=(seen[l]||0)+1;rows.push({key:seen[l]>1?l+'~'+seen[l]:l,label:l,values,shown:pick(r.shown)});if(rows.length>=maxRows)break;}
  if(!rows.length)return {error:'nonum'};
  /* One spelling for every input format: 2026-03-05, 26/03 for months, 3/5 when the year is unknown */
  const p2=n=>String(n).padStart(2,'0'),unit=unitOf(pick(ds)),show=d=>unit==='month'&&d.mo?p2(d.y%100)+'/'+p2(d.m):d.y?`${d.y}-${p2(d.m)}-${p2(d.d)}`:d.m+'/'+d.d;
  return {unit,dates:pick(ds).map(show),rows};
}
/* A row named "Revenue goal" (goal/target/plan/목표/계획) becomes the goal of the row "Revenue" */
const GW=/\s*[·\-_/(]?\s*(목표치|목표값|목표|계획|\btarget\b|\bgoal\b|\bplan\b)\s*\)?\s*/i,AW=/\s*[·\-_/(]?\s*(실적|실제|현황|\bactual\b|\bresult\b)\s*\)?\s*/i;
function guessGoals(rows){const n=s=>s.replace(/[\s·\-_/()]/g,'').toLowerCase(),act=new Map(),out={};
  for(const r of rows)if(!GW.test(r.label)){const k=n(r.label.replace(AW,''));if(k&&!act.has(k))act.set(k,r.key);}
  for(const r of rows)if(GW.test(r.label)){const k=act.get(n(r.label.replace(GW,'')));if(k&&!Object.hasOwn(out,k))out[k]=r.key;}
  return out;}
/* Rows where lower is better: cost, churn, refunds, errors, latency */
const LOW=/광고비|비용|지출|CAC|단가|CPC|CPM|CPA|이탈|해지|반품|환불|불량|오류|지연|cost|spend|expense|churn|refund|return rate|bounce|error|bug|latency|defect|complaint/i;
g.Sheet3DParse={parse,parseDate,num,table,guessGoals,lowerIsBetter:l=>LOW.test(l),isGoalName:l=>GW.test(l)};
})(typeof window==='undefined'?globalThis:window);
