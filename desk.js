function Desk({$,values,render,notify,table,load,edit,get}){
 const D=Deep,M=ProfitModel,fmt=M.money,round=Business.round;
 const el=s=>document.querySelector(s),add=(node,s)=>node.insertAdjacentHTML('beforeend',s);
 const work=el('.workspace'),ext=el('.extensions'),money=(x,r)=>fmt(x,r.currency);
 const labels=['利润测算','方案对比','敏感度矩阵','批量筛亏损','财务决策单'];
 work.insertAdjacentHTML('beforebegin','<div id="tabs">'+labels.map((x,i)=>'<button data-tab="'+i+'">'+x+'</button>').join('')+'<div class="files"><button id="json">保存 JSON</button><button id="read">导入 JSON</button><input hidden type="file" accept=".json" id="archive"></div></div><div id="panel" hidden></div>');
 const options=Object.keys(M.symbols).map(c=>'<option>'+c+'</option>').join('');
 add($('extras'),'<div class="deepFields">'+Object.entries(D.fields).map(([k,c])=>{
   const attr=' name="'+k+'" id="'+k+'"';
   return '<label>'+c+(['returns','damage','goal','upper'].includes(k)?' %':'')+
    (['sale','buy'].includes(k)?'<select'+attr+'>'+options+'</select>':'<input'+attr+(k==='day'?' type="date"':' inputmode="decimal" maxlength="18"')+'>')+'</label>';
 }).join('')+'</div><p id="units"></p><p>商品名右侧选报告币。除采购外均填销售币。退货退全款、退佣金，可再售部分转回库存。分档起点填 0 关闭，超过起点的部分按第二档收费。</p>');
 $('extras').querySelector('.deepFields').prepend($('exchange').closest('label'));
 $('exchange').closest('label').querySelector('.edit').className='';$('exchange').closest('label').className='';
 add($('inputs').querySelector('.reset'),'<button type="button" id="adEdit">设置广告目标</button>');
 $('adEdit').onclick=()=>{$('extras').open=true;$('goal').focus()};
 $('hud').insertAdjacentHTML('beforeend','<div id="limits"></div>');
 $('scenarios').insertAdjacentHTML('beforebegin','<section id="adInfo" class="card"></section>');
 const panel=$('panel'),batchBox=$('batch');
 batchBox.hidden=true;batchBox.open=true;batchBox.querySelector('summary').hidden=true;
 const abc=['A','B','C'],keys=['price','quantity','returns','ads'],names=['售价','销量','退货率 %','广告额'];
 let plans=[],tab=0,axis='ads',source=[],file='',primary=0,backup=1;
 function stats(a){
   const r=values();
   $('units').textContent='1 '+r.buy+' × 采购汇率 → '+r.sale+'，1 '+r.sale+' × 报告汇率 → '+r.currency;
   $('volume').textContent='保本销量  '+(a?.v.breakEvenQuantity==null?'—':a.v.breakEvenQuantity.toLocaleString()+' 件');
   $('ratios').textContent='保本 ACOS '+(a?.v.acos==null?'—':a.v.acos+'%')+'  /  ROAS '+(a?.v.roas??'—');
   $('room').dataset.negative=!!a&&a.v.left<0;
   $('room').textContent=a?money(a.v.left,r):'—';
   $('limits').textContent=$('adInfo').textContent='';
   if(!a){if(tab&&tab!==3)go(0);return}
   const v=a.v,m=x=>money(x,r);
   $('limits').textContent=v.before<0?'广告前已亏，请先调整售价或成本':'保本广告上限 '+m(v.cap)+'　目标可投 '+m(v.target);
   $('adInfo').textContent='广告前毛利（已扣固定费） '+m(v.before)+'　·　已投 '+m(v.ads)+'　·　目标净利率 '+r.goal+'%　·　'+(v.left<0?'距目标还差 ':'还可投 ')+m(Math.abs(v.left))+(v.acos==null?'':'　·　保本 ACOS '+v.acos+'%　·　保本 ROAS '+v.roas);
   if(tab&&tab!==3)go(tab);
 }
 $('inputs').addEventListener('input',e=>{
   const k=e.target.id;
   if(['buy','sale'].includes(k))$('exchange').value=$('buy').value===$('sale').value?1:'';
   if(['currency','sale'].includes(k))$('fx').value=$('sale').value===$('currency').value?1:'';
 },true);
 function go(i){
   if(i&&i!==3&&!get()){notify('请先检查测算参数');return}
   tab=i;
   document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.tab===i));
   work.hidden=ext.hidden=i!==0;panel.hidden=!i;
   ext.append(batchBox);batchBox.hidden=true;panel.replaceChildren();panel.className='card';
   if(!plans.length&&get()&&[1,4].includes(i))plans=abc.map(()=>({...get().r}));
   if(i===1)compare();
   if(i===2)matrix();
   if(i===3){panel.append(batchBox);batchBox.hidden=false;batch()}
   if(i===4)decision();
   if(!i)renderIfNeeded();
 }
 function renderIfNeeded(){if(get())render()}
 document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>go(+b.dataset.tab));
 $('home').addEventListener('click',()=>go(0));
 function compare(){
   add(panel,'<h2>方案对比</h2><p>各方案保留复制时的成本和汇率。按净利排名，差额以当前账目为准。</p><div id="plans"></div>');
   plans.forEach((r,i)=>{
     add($('plans'),'<article><div class="planTitle"><h2>方案 '+abc[i]+'</h2><strong id="rank'+i+'"></strong></div><button id="copy'+i+'">复制当前账目</button><div class="deepFields">'+keys.map((k,j)=>'<label>'+names[j]+(k==='ads'||k==='price'?' · '+r.sale:'')+'<input inputmode="decimal" maxlength="18" id="'+k+i+'"></label>').join('')+'</div><div class="res" id="res'+i+'"></div></article>');
     $('copy'+i).onclick=()=>{plans[i]={...get().r};go(1)};
     keys.forEach(k=>{const a=$(k+i);a.value=r[k];a.oninput=()=>{r[k]=a.value;rank()}});
   });
   rank();
 }
 function rank(){
   const profits=plans.map((r,i)=>{
     $('rank'+i).textContent='';
     const out=$('res'+i);out.replaceChildren();
     try{
       if(r.currency!==get().r.currency)throw Error('报告币不同，请重新复制');
       const v=D.calc(r),m=x=>money(x,r);
       out.append(table(['净利 · '+r.currency,m(v.profit)],[['净利率',v.margin==null?'—':v.margin+'%'],['保本价',fmt(v.minimum,r.sale)],['保本销量',v.breakEvenQuantity??'—'],['与当前差额',m(round(v.profit-get().v.profit))]]));
       return v.profit;
     }catch(e){out.textContent=e.message;return null}
   });
   if(profits.includes(null))return;
   const hi=Math.max(...profits),lo=Math.min(...profits);
   profits.forEach((p,i)=>{const b=$('rank'+i);b.textContent=hi===lo?'持平':p===hi?'最优':p===lo?'最差':'';b.style.color=p===hi?'var(--green)':'var(--red)'});
 }
 function matrix(){
   const r=get().r,grid=D.matrix(r,axis),low=Math.min(...grid.flat().map(c=>c.profit));
   add(panel,'<h2>敏感度矩阵</h2><div class="tools"><button id="byAds">售价 × 广告额</button><button id="byReturns">售价 × 退货率</button></div><p>横轴为售价（'+r.sale+'），纵轴为'+(axis==='ads'?'广告额（'+r.sale+'）':'退货率')+'。点击净利带回测算。</p><div id="grid"></div><p>最低净利　'+money(low,r)+'</p>');
   $('byAds').onclick=()=>{axis='ads';go(2)};$('byReturns').onclick=()=>{axis='returns';go(2)};
   $(axis==='ads'?'byAds':'byReturns').className='chosen';
   add($('grid'),'<b>'+r.currency+'</b>'+grid[0].map(c=>'<b>'+c.price+'</b>').join(''));
   grid.forEach(line=>{
     add($('grid'),'<b>'+line[0].a+(axis==='ads'?'':'%')+'</b>');
     line.forEach(c=>{
       const b=document.createElement('button');b.textContent=c.profit.toLocaleString('en-US');
       b.className=(c.profit<0?'neg':'pos')+(c.profit===low?' worst':'');
       b.onclick=()=>{$('price').value=c.price;$(axis).value=c.a;tab=0;edit('price');go(0)};
       $('grid').append(b);
     });
   });
 }
 function download(name,data,type){
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 }
 const settings=['feeRate','exchange','fx'];
 add(batchBox.querySelector('.batchBtns'),'<button id="csv">导出 CSV</button>');
 $('fileinfo').insertAdjacentHTML('beforebegin','<div class="tools">'+settings.map(k=>'<label>'+D.headers[k]+' <input id="all'+k+'" placeholder="保持原值" inputmode="decimal"></label>').join('')+'<button id="apply">统一调整</button><select id="filter"><option>全部商品</option><option>仅亏损和报错</option><option>仅亏损</option><option>仅报错</option></select></div><div class="tools"><button id="badX">导出亏损和报错 XLSX</button><button id="badC">导出亏损和报错 CSV</button></div><p>按报告币分组，组内按亏损从大到小排列。涨价与广告减额均按销售币计算，二选一即可保本。</p>');
 $('choose').onclick=()=>$('upload').click();
 $('template').onclick=()=>Sheet.exportRows('输入模板',[{SKU:'SKU-01',...D.input({...D.defaults,...Business.scenario(0),currency:'CNY'})}]);
 let rows=[],visible=[],over={};
 $('upload').onchange=async e=>{
   const f=e.target.files[0];if(!f)return;e.target.value='';
   try{
     const data=await Sheet.readRows(f,[],['SKU',...Object.values(D.headers)]);
     const aliases={商品编号:'SKU',编号:'SKU',sku:'SKU',商品名:'名称',销量:'数量',头程:'物流单件成本',报告币:'币种',广告额:'广告费用',费率:'平台费率'};
     const cols=data.headers.map(k=>Object.hasOwn(aliases,k)?aliases[k]:k);
     if(new Set(cols).size!==cols.length)throw Error('重复映射的列名');
     source=data.rows.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[Object.hasOwn(aliases,k)?aliases[k]:k,v])));
     file=f.name;over={};settings.forEach(k=>$('all'+k).value='');batch();
   }catch(e){source=[];batch();$('fileinfo').textContent=e.message}
 };
 $('apply').onclick=()=>{over=Object.fromEntries(settings.map(k=>[k,$('all'+k).value.trim()]).filter(([,v])=>v));batch()};
 $('filter').onchange=batch;
 const bad=r=>r.测算利润==null||r.测算利润<0;
 function batch(){
   rows=D.batch(source,over);
   visible=rows.filter(r=>[true,bad(r),r.测算利润<0,r.测算利润==null][$('filter').selectedIndex]);
   $('fileinfo').textContent=rows.length?file+' · '+rows.length+' 行　亏损 '+rows.filter(r=>r.测算利润<0).length+' 款　报错 '+rows.filter(r=>r.测算利润==null).length+' 行':'请导入含唯一 SKU 的 XLSX、XLS、CSV 或 TSV 表格';
   $('batchExport').disabled=$('csv').disabled=!visible.length;
   $('badX').disabled=$('badC').disabled=!rows.some(bad);
   const box=$('batchTable'),cols=['原行','SKU','名称','币种','测算利润','利润率','销售币','至少涨价','至少少投','结果'],t=table(cols,[]);
   box.replaceChildren(t);box.scrollTop=0;let count=0;
   function more(){
     for(const r of visible.slice(count,count+100)){
       const tr=t.insertRow();tr.className=bad(r)?'bad':'';
       for(const k of cols)tr.insertCell().textContent=r[k]==null?'—':r[k]+(k==='利润率'?'%':'');
     }count+=100;
   }
   more();box.onscroll=()=>{if(box.scrollHeight-box.scrollTop-box.clientHeight<100&&count<visible.length)more()};
 }
 function output(list,csv){
   if(!csv)return Sheet.exportRows('批量利润',list);
   const safe=list.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,typeof v==='string'&&/^\s*[=+@-]/.test(v)?"'"+v:v])));
   download('批量利润.csv','\uFEFF'+XLSX.utils.sheet_to_csv(XLSX.utils.json_to_sheet(safe)),'text/csv');
 }
 $('badX').onclick=()=>output(rows.filter(bad),false);$('badC').onclick=()=>output(rows.filter(bad),true);
 $('batchExport').onclick=()=>output(visible,false);$('csv').onclick=()=>output(visible,true);

 function decision(){
   const opts=abc.map(x=>'<option>方案 '+x+'</option>').join('');
   add(panel,'<div class="tools"><label>主选 <select id="mainPlan">'+opts+'</select></label><label>备选 <select id="altPlan">'+opts+'</select></label><button class="chosen" id="print">打印决策单</button></div><section id="paper"><h2>经营决策单</h2></section>');
   $('mainPlan').selectedIndex=primary;$('altPlan').selectedIndex=backup;
   $('mainPlan').onchange=e=>{primary=e.target.selectedIndex;if(backup===primary)backup=(primary+1)%3;go(4)};
   $('altPlan').onchange=e=>{backup=e.target.selectedIndex;if(backup===primary)primary=(backup+1)%3;go(4)};
   $('print').onclick=()=>window.print();
   try{
     const rs=[plans[primary],plans[backup],get().r],vs=rs.map(D.calc);
     if(rs.some(r=>r.currency!==get().r.currency))throw Error('请先统一方案报告币');
     const row=(label,f)=>[label,...rs.map((r,i)=>f(r,vs[i]))];
     $('paper').append(table(['报告币 · '+rs[0].currency,'主选 '+abc[primary],'备选 '+abc[backup],'当前'],[
       row('商品',r=>r.name),row('净利 / 净利率',(r,v)=>v.profit+' / '+(v.margin==null?'—':v.margin+'%')),
       row('售价 / 发货量',r=>r.sale+' '+r.price+' / '+r.quantity),
       row('退货率 / 货损占比',r=>r.returns+'% / '+r.damage+'%'),
       row('采购 / 采购汇率',r=>r.buy+' '+r.purchase+' / '+r.exchange),
       row('报告汇率 / 日期',r=>r.fx+' / '+(r.day||'—')),
       row('头程 / 尾程 / 仓储',r=>[r.shipping,r.tail,r.storage].join(' / ')),
       row('退货运费 / 其他单件',r=>r.back+' / '+r.other),
       row('佣金率 / 超额档',r=>r.feeRate+'% / '+(+r.threshold?r.threshold+' 以上 '+r.upper+'%':'—')),
       row('广告 / 固定费',r=>r.ads+' / '+r.fixed),
       row('保本价 / 销量',(r,v)=>fmt(v.minimum,r.sale)+' / '+(v.breakEvenQuantity??'—')),
       row('目标净利率 / 归因销售额',r=>r.goal+'% / '+(r.attr||'—')),
       row('保本广告额 / 目标余量',(r,v)=>v.cap+' / '+v.left)
     ]));
     const diff=k=>round(vs[0][k]-vs[1][k]);
     const p=document.createElement('p');p.textContent='主选比备选的净利变化为 '+diff('profit')+' '+rs[0].currency+'。扣除退款后收入变化 '+diff('revenue')+'，单件成本合计变化 '+diff('cost')+'，佣金变化 '+diff('fees')+'，广告变化 '+diff('ads')+'，固定费变化 '+diff('fixed')+'。';$('paper').append(p);
   }catch(e){$('print').disabled=true;$('paper').append(e.message)}
 }
 $('json').onclick=()=>{
   try{
     if(!get())throw Error('请先检查账目');
     if(!plans.length)plans=abc.map(()=>({...get().r}));
     plans.forEach(D.calc);
     download('利润方案.json',JSON.stringify({version:2,current:values(),plans,primary,backup,axis,source,file,over}),'application/json');
   }catch(e){notify(e.message)}
 };
 $('read').onclick=()=>$('archive').click();
 $('archive').onchange=async e=>{
   const f=e.target.files[0];if(!f)return;e.target.value='';
   try{
     const data=JSON.parse(await f.text()),valid=i=>[0,1,2].includes(i);
     if(data.version!==2||data.plans?.length!==3||!valid(data.primary)||!valid(data.backup)||data.primary===data.backup||!['ads','returns'].includes(data.axis)||!Array.isArray(data.source)||data.source.length>20000||typeof data.file!=='string'||!data.over||Object.keys(data.over).some(k=>!settings.includes(k)))throw Error();
     for(const r of [data.current,...data.plans]){
       if(typeof r.name!=='string'||!r.name.trim()||Object.keys(r).length!==Object.keys(D.headers).length||Object.keys(D.headers).some(k=>typeof r[k]!=='string'))throw Error();
       D.calc(r);
     }
     D.batch(data.source,data.over);
     ({plans,primary,backup,axis,source,file,over}=data);settings.forEach(k=>$('all'+k).value=over[k]??'');
     tab=0;load(0,{row:data.current,editing:true});go(0);notify('已还原账目和三个方案');
   }catch(e){notify('参数文件无效，请检查版本与字段')}
 };
 go(0);
 return {stats,batch};
}

