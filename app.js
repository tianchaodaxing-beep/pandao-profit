(()=>{
  'use strict';
  const B=Business,M=ProfitModel,{$,mount,translate,t,names}=ProfitUI;
  const en=()=>PandaoLang.language==='en';
  mount();
  const form=$('inputs'),slider=$('slider'),plot=$('plot');
  const text=(id,value)=>{$(id).textContent=value};
  let adsView=false;
  let mode=0,previous=null,editing=false,active=null,graph=null,loaded=null,timer;
  const fmt=(value,fixed=false)=>M.money(value,$('currency').value,fixed);
  const pct=value=>value==null?'—':value+'%';
  const priceFmt=x=>M.money(x,$('sale').value);
  const sign=value=>(value>0?'+':'')+fmt(value);
  const values=()=>Object.fromEntries(new FormData(form));
  const status={healthy:['盈利','利润健康'],thin:['薄利提醒','接近保本'],loss:['亏损预警','正在亏损']};
  function notify(message){
    clearTimeout(timer);text('notice',t(message));$('notice').hidden=false;
    timer=setTimeout(()=>$('notice').hidden=true,3400);
  }
  function load(i,restore=null){
    if(restore?.editing&&!restore.max)previous=null;
    mode=i;editing=restore?.editing??false;
    const r=restore?.row??{...Deep.defaults,...B.scenario(i),currency:'CNY',name:t(names[i])};
    for(const [k,v] of Object.entries(r))$(k).value=v;
    slider.max=restore?.max??M.scale(r.price);
    document.querySelectorAll('[data-mode]').forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
    $('extras').open=restore?.extras??false;
    render();
  }
  function choose(i){
    previous={row:values(),mode,editing,max:slider.max,extras:$('extras').open};
    load(i);
  }
  function updateLanguage(code){
    const autoName=$('name').value===t(names[mode]);
    const prevDemo=previous&&previous.row.name===t(names[previous.mode]);
    translate(code);
    if(autoName)$('name').value=t(names[mode]);
    if(prevDemo)previous.row.name=t(names[previous.mode]);
    render();renderBatch();
  }
  function edit(source){
    editing=true;previous=null;
    if(source==='price'){
      const n=M.numeric($('price').value);
      if(n>0&&Number.isFinite(n)&&(n>Number(slider.max)||n<slider.max/10))slider.max=M.scale(n);
    }
    render();
  }
  form.onsubmit=e=>e.preventDefault();
  form.oninput=e=>{
    if(e.target===slider)$('price').value=slider.value;
    edit(e.target.id);
  };
  for(const b of document.querySelectorAll('[data-adjust]'))b.onclick=()=>{
    try{$('price').value=M.adjust(B.num($('price').value,'售价',0),+b.dataset.adjust);edit('price')}
    catch(e){notify(e.message)}
  };
  for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>choose(+b.dataset.mode);
  $('reset').onclick=()=>choose(0);
  $('undo').onclick=()=>{if(previous){const old=previous;previous=null;load(old.mode,old)}};
  for(const code of ['en','zh'])$(code).onclick=()=>{updateLanguage(code);drawer(false)};
  function drawer(on){
    document.body.classList.toggle('drawer',on);$('shade').hidden=!on;
    $('menu').setAttribute('aria-expanded',on);
  }
  $('menu').onclick=()=>drawer(true);
  $('shade').onclick=()=>drawer(false);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){drawer(false);clearProbe()}});
  $('home').onclick=()=>{drawer(false);window.scrollTo(0,0)};
  $('all').onclick=()=>{drawer(false);$('directory').showModal()};
  $('close').onclick=$('back').onclick=()=>$('directory').close();
  $('directory').onclick=e=>{if(e.target===$('directory'))$('directory').close()};
  function render(){
    const r=values();
    $('undo').hidden=!previous;
    form.querySelectorAll('[aria-invalid]').forEach(el=>el.removeAttribute('aria-invalid'));
    form.querySelectorAll('.symbol').forEach(el=>el.textContent=M.symbols[el.nextElementSibling.id==='purchase'?r.buy:r.sale]);
    const p=M.numeric(r.price);
    slider.value=Number.isFinite(p)?p:0;
    slider.style.setProperty('--fill',100*slider.value/slider.max+'%');
    const fees=M.numeric(r.fixed)+M.numeric(r.ads);
    text('sum',Number.isFinite(fees)?M.money(fees,r.sale):'—');
    clearProbe();
    let v;
    try{
      if(!r.name.trim())throw Error('请输入商品名');
      for(const [key,label] of Object.entries(M.columns)){
        if(key==='name')continue;
        if(!/^(?:\d+(?:\.\d*)?|\.\d+|\d{1,3}(?:,\d{3})+(?:\.\d*)?)$/.test(r[key].trim())){
          $(key).setAttribute('aria-invalid','true');
          throw Error(en()?'Check '+t(label):'请检查'+label);
        }
      }
      v=Deep.calc(r);graph=M.dashboard(r,v,Number(slider.max),adsView);
    }catch(e){
      graph=active=null;desk.stats(null);if(e.message.includes('汇率'))$('extras').open=true;
      document.body.dataset.tone='invalid';
      $('export').disabled=$('save').disabled=true;
      $('invalid').hidden=false;text('invalid',t(e.message));
      for(const id of ['unit','total','minimum'])text(id,'—');
      text('health','—');text('badge',t('输入有误'));$('detail').replaceChildren();
      return;
    }
    active={r,v};desk.stats(active);$('invalid').hidden=true;$('export').disabled=$('save').disabled=false;
    document.body.dataset.tone=v.tone;
    const s=M.snapshot(r,v);
    text('unit',s.unit);text('total',s.total);text('minimum',v.minimum==null?t('无法保本'):s.minimum);
    text('badge',t(status[v.tone][0])+' · '+t('净利率')+' '+s.pct);
    text('health',t(status[v.tone][1]));
    $('hud').classList.toggle('wideUnit',s.unit.length>7);
    $('unit').style.fontSize=s.unit.length>9?'clamp(16px,'+Math.max(2.45,70/s.unit.length)+'cqw,38px)':'';
    for(const key of ['total','minimum'])$(key).style.fontSize=$(key).textContent.length>11?'14px':'';
    $('keys').dataset.currency=r.currency;
    const labels=['商品','物流','平台广告',M.numeric(r.other)?'固定及其他':'固定','净利'];
    for(const [i,part] of s.parts.entries()){
      const seg=document.querySelectorAll('.bar i')[i],label=document.querySelectorAll('.legend span')[i];
      seg.style.width=part.width+'%';
      const money=fmt(i===4?v.profit:part.amount);
      label.title=seg.title=t(labels[i])+' '+money;
      label.innerHTML=t(labels[i])+' <b>'+pct(part.percent)+'</b>';
    }
    draw();
    if($('scenarios').open)details();
  }
  function switchChart(ads){
    adsView=ads;
    $('byPrice').setAttribute('aria-pressed',!ads);
    $('adTrend').setAttribute('aria-pressed',ads);
    $('keys').innerHTML=ads?'<i></i>净利 · 左轴 <i></i>净利率 · 右轴':'<i></i>盈利 <i></i>亏损';
    plot.dataset.ads=ads;
    plot.setAttribute('aria-label',ads?'广告投入与净利、净利率':'售价与净利');
    if(active)render();
  }
  $('byPrice').onclick=()=>switchChart(false);
  $('adTrend').onclick=()=>switchChart(true);
  switchChart(false);
  function place(id,point,caption,amount,preferBelow=false){
    const el=$(id);el.hidden=!point;
    if(!point)return;
    const tip=el.querySelector('.pin');
    el.style.left=point.x*100+'%';el.style.top=point.y*100+'%';
    tip.querySelector('span').textContent=caption;
    tip.querySelector('b').innerHTML=amount;
    const w=plot.clientWidth,h=plot.clientHeight,half=tip.offsetWidth/2;
    const offset=Math.min(w-half,Math.max(half,point.x*w))-point.x*w;
    tip.style.setProperty('--shift',offset+'px');
    el.classList.toggle('below',preferBelow||point.y*h<tip.offsetHeight-1);
    return tip;
  }
  let tickKey='';
  function ticks(){
    const key=graph.max+$('sale').value+plot.clientWidth;
    if(key===tickKey)return;
    tickKey=key;
    const max=graph.max,step=max/(plot.clientWidth<420?(graph.ads?2:4):graph.ads?5:8),n=Math.round(max/step),cur=$('sale').value;
    $('ticks').replaceChildren(...Array.from({length:n+1},(_,i)=>{
      const price=i*step,el=document.createElement('span');
      el.textContent=M.money(price,cur);
      el.style.left=price/max*100+'%';
      if(!i)el.className='first';else if(i===n)el.className='last';
      return el;
    }));
  }
  function draw(){
    if(!graph)return;
    const {now,zero,points,breakeven:be,max}=graph;
    const split=graph.ads?0:be?be.x:1;
    const dual=graph.marginScale!=null;
    $('keys').lastChild.textContent=graph.ads?(dual?'净利率 · 右轴':'净利率不可用'):'亏损';
    const axis=[],span=graph.hi-graph.lo||1;
    const base=10**Math.floor(Math.log10(span/6));
    const step=[1,2,2.5,5,10].find(n=>n*base>=span/6)*base;
    plot.style.setProperty('--gridWidth',plot.clientWidth+'px');
    for(let i=-6;i<=6;i++){
      const value=i*step,y=zero-value*(graph.ads ? .78 : .798)/span;
      if(y<0||y>.88)continue;
      const label=(n,suffix='')=>Math.abs(n)>=10000?B.round(n/10000)+'万'+suffix:B.round(n).toLocaleString()+suffix;
      axis.push('<span style="top:'+100*y+'%">'+label(value)+'</span>');
      if(dual)axis.push('<span class="right" style="top:'+100*y+'%">'+label(value*graph.marginScale,'%')+'</span>');
    }
    $('yAxis').innerHTML=axis.join('');
    $('marginLine').setAttribute('d',dual?'M0 '+points[0].marginY*300+'L1000 '+points.at(-1).marginY*300:'');
    const loss=points.filter(p=>p.x<=split), gain=points.filter(p=>p.x>=split);
    const X=p=>(p.x*1000).toFixed(2), Y=p=>(p.y*300).toFixed(2), Z=(zero*300).toFixed(2);
    const line=pts=>pts.map((p,i)=>(i?'L':'M')+X(p)+' '+Y(p)).join('');
    const area=pts=>line(pts)+'L'+X(pts[pts.length-1])+' '+Z+'L'+X(pts[0])+' '+Z+'Z';
    $('lossLine').setAttribute('d',loss.length>1?line(loss):'');
    $('linePath').setAttribute('d',gain.length>1?line(gain):'');
    $('lossArea').setAttribute('d',loss.length>1?area(loss):'');
    $('areaPath').setAttribute('d',gain.length>1?area(gain):'');
    $('zero').setAttribute('d','M0 '+Z+'H1000');
    ticks();
    plot.setAttribute('aria-valuemax',max);
    plot.setAttribute('aria-valuenow',now.price);
    plot.setAttribute('aria-valuetext',priceFmt(now.price)+' → '+sign(now.profit));
    const bp=place('be',be,t('保本点'),be?priceFmt(be.price):'');
    const amount=priceFmt(now.price)+' → <em>'+sign(now.profit)+'</em>';
    const np=place('now',now,graph.ads?'当前广告额':t('当前售价'),amount);
    if(bp){
      const a=bp.getBoundingClientRect(),b=np.getBoundingClientRect();
      if(a.right+8>b.left&&b.right+8>a.left&&a.bottom+5>b.top&&b.bottom+5>a.top){
        const left=be.x<=now.x?bp:np,right=left===bp?np:bp;
        const center=Math.max(left.offsetWidth+4,Math.min(plot.clientWidth-right.offsetWidth-4,(be.x+now.x)*plot.clientWidth/2));
        left.style.setProperty('--shift',center-5-left.offsetWidth/2-Math.min(be.x,now.x)*plot.clientWidth+'px');
        right.style.setProperty('--shift',center+5+right.offsetWidth/2-Math.max(be.x,now.x)*plot.clientWidth+'px');
      }
    }
  }
  const resize=new ResizeObserver(()=>{clearProbe();draw()});resize.observe(plot);
  function inspect(x){
    if(!graph)return;
    const a=graph.inspect(x),cross=$('cross'),tip=$('floatCard');
    const left=a.x*plot.clientWidth,top=a.y*plot.clientHeight;
    $('probe').hidden=cross.hidden=tip.hidden=false;
    $('probe').style.left=a.x*100+'%';$('probe').style.top=a.y*100+'%';
    cross.style.setProperty('--x',left+'px');cross.style.setProperty('--y',top+'px');
    cross.lastElementChild.hidden=a.marginY==null;
    cross.lastElementChild.style.top=a.marginY*100+'%';
    const rows=[[graph.ads?'广告投入':'售价',priceFmt(a.price)],['净利',sign(a.profit)],['净利率',pct(a.margin)],['距保本差额',priceFmt(a.gap)]];
    tip.innerHTML=rows.map(([label,value])=>'<div>'+label+'<b>'+value+'</b></div>').join('');
    const w=tip.offsetWidth,h=tip.offsetHeight;
    tip.style.left=Math.max(-20,Math.min(plot.clientWidth-w+20,left>plot.clientWidth/2?left-w-16:left+16))+'px';
    tip.style.top=Math.max(0,Math.min(plot.clientHeight-h,top-h/2))+'px';
    plot.setAttribute('aria-valuenow',a.price);plot.setAttribute('aria-valuetext',priceFmt(a.price)+' → '+sign(a.profit));
  }
  function clearProbe(){
    $('probe').hidden=$('cross').hidden=$('floatCard').hidden=true;
    if(graph){plot.setAttribute('aria-valuenow',graph.now.price);plot.setAttribute('aria-valuetext',fmt(graph.now.price)+' → '+sign(graph.now.profit))}
  }
  function pointer(e){
    const rect=plot.getBoundingClientRect();
    inspect((e.clientX-rect.left)/rect.width);
  }
  plot.onpointermove=plot.onclick=pointer;
  plot.onpointerleave=e=>{if(e.pointerType!=='touch')clearProbe()};
  plot.onblur=clearProbe;
  plot.onkeydown=e=>{
    if(!graph||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    const old=$('probe').hidden?graph.now.x:parseFloat($('probe').style.left)/100;
    inspect(Math.min(1,Math.max(0,({Home:0,End:1,ArrowLeft:old-.01,ArrowRight:old+.01})[e.key])));
  };
  function table(head,rows){
    const table=document.createElement('table');
    for(const [i,row] of [head,...rows].entries()){
      const tr=table.insertRow();
      for(const value of row){
        const cell=document.createElement(i?'td':'th');cell.textContent=value;tr.append(cell);
      }
    }
    return table;
  }
  function details(){
    if(!active)return;
    const {r,v}=active,wrap=document.createElement('div');
    wrap.append(table([t('情景'),t('售价'),t('总利润'),t('净利率')],[-10,0,10].map(d=>{
      const price=d?M.adjust(r.price,d):M.numeric(r.price),a=Deep.calc({...r,price});
      return [d===0?t('当前'):d>0?'+10%':'-10%',priceFmt(price),fmt(a.profit),pct(a.margin)];
    })));
    const note=document.createElement('p');note.id='breakQty';
    note.textContent=t('保本销量')+' '+(v.breakEvenQuantity==null?'—':v.breakEvenQuantity+(en()?'':' 件'));
    wrap.append(note);
    $('detail').replaceChildren(wrap,table([t('收支明细'),t('金额')],[
      ['销售收入',v.revenue],['采购成本',v.costs[0]],
      ['物流',v.costs[1]],['其他单件成本',M.numeric(r.other)*M.numeric(r.quantity)*r.fx],
      ['平台费用',v.fees],['广告费用',v.ads],['固定费用',v.fixed],['总利润',v.profit]
    ].map(([k,n])=>[k==='其他单件成本'?(en()?'Other costs':'其他成本'):t(k),fmt(n)])));
  }
  $('scenarios').ontoggle=()=>{if($('scenarios').open)details()};
  function exportRows(name,rows){
    try{Sheet.exportRows(name,rows)}catch(e){notify('表格导出失败')}
  }
  $('export').onclick=()=>{if(active)exportRows('利润测算.xlsx',[{...Deep.input(active.r),...M.workbookRow(active.r,active.v)}])};
  const desk=Desk({$,values,render,notify,table,load,edit,get:()=>active});
  function renderBatch(){desk.batch()}
  let open;
  window.addEventListener('beforeprint',()=>{open=[$('extras').open,$('scenarios').open];$('extras').open=$('scenarios').open=true;clearProbe();details();draw()});
  window.addEventListener('afterprint',()=>{if(open){[$('extras').open,$('scenarios').open]=open;open=null;draw()}});
  translate(PandaoLang.language);
  load(0);
  $('save').onclick=async()=>{
    try{
      const {r,v}=active,canvas=document.createElement('canvas');
      canvas.width=1800;canvas.height=1080;
      const ctx=canvas.getContext('2d');ctx.scale(2,2);
      await $('panda').decode();
      drawShare(ctx,M.snapshot(r,v));
      const data=await new Promise(res=>canvas.toBlob(res,'image/png'));
      if(!data)throw Error();
      const a=document.createElement('a');
      a.download=en()?'PANDAO-Profit.png':'PANDAO-利润测算.png';a.href=URL.createObjectURL(data);
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    }catch(e){notify('图片保存失败')}
  };
  function drawShare(c,s){
    const ink='#101b2d',muted='#526074',tone={healthy:'#059669',thin:'#d97706',loss:'#dc2626'}[s.tone];
    function rect(x,y,w,h,r,color){c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
    function line(txt,x,y,size,weight=500,color=ink,max=820){
      c.fillStyle=color;c.font=weight+' '+size+'px "Segoe UI","Microsoft YaHei UI",sans-serif';
      c.fillText(txt,x,y,max);
    }
    rect(0,0,900,540,0,'#f4f6fa');rect(22,22,856,496,23,'white');
    rect(53,60,15,15,4,'#2563eb');rect(61,52,14,14,4,'#e51e50');
    line('PANDAO',84,73,23,700);line(t('成本与利润测算'),202,72,18,550,muted);
    line(t('利润测算')+' · '+s.currency,52,129,29,650,ink,515);
    line(t('售价')+' '+priceFmt(M.numeric(active.r.price))+'    '+t('数量')+' '+s.quantity,52,168,19,500,muted,494);
    line(t('单件净利'),52,222,20,600);
    line(s.unit,50,293,66,700,ink,315);
    line(t(status[s.tone][0])+' · '+t('净利率')+' '+s.pct,380,282,19,600,tone,215);
    c.drawImage($('panda'),584,45,268,266);
    rect(52,310,796,1,0,'#e0e6eb');
    [t('总利润'),t('保本售价'),t('保本销量')].forEach((key,i)=>{
      const x=52+272*i;line(key,x,355,18,500,muted);
      line([s.total,s.minimum,s.count==null?'—':s.count+(en()?'':' 件')][i],x,396,28,650,ink,230);
    });
  }
})();
