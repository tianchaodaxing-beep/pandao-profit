(function(root,factory){
 if(typeof module==='object')module.exports=factory(require('./core'),require('./model'));
 else root.Deep=factory(root.Business,root.ProfitModel);
})(globalThis,(B,M)=>{
 const {num,round}=B;
 const fields={buy:'采购币',sale:'销售币',fx:'报告汇率',day:'汇率日期',tail:'尾程',storage:'仓储',returns:'退货率',back:'退货运费',damage:'不可回收比例',threshold:'分档起点',upper:'超额佣金率',goal:'目标净利率',attr:'广告归因销售额'};
 const defaults={buy:'CNY',sale:'CNY',fx:1,day:'',tail:0,storage:0,returns:0,back:0,damage:0,threshold:0,upper:0,goal:0,attr:''};
 const ceil=x=>Math.ceil(x-Number.EPSILON*Math.abs(x)*5);
 function calc(r){
   for(const c of [r.buy,r.sale,r.currency])if(!Object.hasOwn(M.symbols,c))throw Error('请检查币种');
   const n=(k,max=Infinity)=>num(r[k],fields[k]||M.columns[k],0,max);
   for(const k of [...Object.keys(M.columns),...Object.keys(fields)]){
     if(['name','buy','sale','day'].includes(k)||k==='attr'&&r[k]==='')continue;
     if(!/^(?:\d+(?:\.\d*)?|\.\d+|\d{1,3}(?:,\d{3})+(?:\.\d*)?)$/.test(String(r[k]).trim()))throw Error('请检查'+(fields[k]||M.columns[k]));
   }
   const fx=num(r.fx,'报告汇率',1e-10),ex=num(r.exchange,'采购汇率',1e-10);
   if((r.sale===r.currency&&fx!==1)||(r.buy===r.sale&&ex!==1))throw Error('同币种汇率应为 1');
   if(r.buy!==r.sale||r.sale!==r.currency){
     if(!/^\d{4}-\d\d-\d\d$/.test(r.day)||!Number.isFinite(Date.parse(r.day))||new Date(r.day).toISOString().slice(0,10)!==r.day)throw Error('请填写有效汇率日期');
     if(r.buy===r.currency&&Math.abs(ex*fx-1)>.001)throw Error('请核对两段汇率的倒数关系');
   }
   const q=num(r.quantity,'数量',1e-6),p=n('price'),ret=n('returns',100)/100,keep=1-ret;
   const buy=n('purchase')*ex*(keep+ret*n('damage',100)/100);
   const ship=n('shipping')+n('tail')+n('storage')+ret*n('back'),other=n('other');
   const ads=n('ads'),fixed=n('fixed'),base=buy+ship+other,need=base+(ads+fixed)/q;
   const rate=n('feeRate',100)/100,cut=n('threshold'),upper=n('upper',100)/100;
   const slope=keep*(1-rate),next=cut?keep*(1-upper):slope;
   const net=x=>cut&&x>cut?cut*slope+(x-cut)*next:x*slope;
   const profitAt=x=>((net(x)-base)*q-ads-fixed)*fx;
   let min=need===0?0:cut&&need>cut*slope?(next?cut+(need-cut*slope)/next:null):slope?need/slope:null;
   if(min!==null){round(min);min=ceil(min*100)/100}
   const contribution=net(p)-base,result=profitAt(p),revenue=p*q*keep*fx,fees=(p*keep-net(p))*q*fx;
   const cap=(contribution*q-fixed)*fx,target=cap-revenue*n('goal',100)/100;
   const s=r.attr===''?revenue:n('attr')*fx,margin=revenue?round(result/revenue*100):null;
   return {profitAt,minimum:min,profit:round(result),unitProfit:round(result/q),revenue:round(revenue),fees:round(fees),margin,
     cost:round(base*q*fx),fixed:round(fixed*fx),ads:round(ads*fx),costs:[buy*q*fx,ship*q*fx,fees+ads*fx,(other*q+fixed)*fx,Math.max(0,result)],
     breakEvenQuantity:contribution>0?ceil((ads+fixed)/contribution):null,tone:result< -1e-8?'loss':margin<10?'thin':'healthy',
     cap:round(Math.max(0,cap)),before:round(cap),target:round(Math.max(0,target)),left:round(target-ads*fx),
     acos:s>0&&cap>0?round(cap/s*100):null,roas:s>0&&cap>0?round(s/cap):null,
     raise:result<0&&min!=null?ceil(Math.max(0,min-p)*100)/100:null,
     reduce:result<0&&cap>=0?ceil(-result/fx*100)/100:null};
 }
 function matrix(r,key){
   const x=M.numeric(r[key]),p=M.numeric(r.price),step=key==='returns'?5:Math.max(1,round(x/4));
   const start=Math.min(key==='returns'?80:Infinity,Math.max(0,x-2*step));
   const axis=Array.from({length:5},(_,i)=>round(start+step*i));
   if(!axis.includes(x))axis[key==='returns'&&x>90?3:1]=x;
   axis.sort((a,b)=>a-b);
   return axis.map(a=>[-20,-10,0,10,20].map(d=>{
     const price=p?M.adjust(p,d):(d+20)/10,row={...r,price,[key]:a};
     return {price,a,profit:calc(row).profit};
   }));
 }
 const headers={...M.columns,...fields,currency:'币种'};
 function input(r){return Object.fromEntries(Object.entries(headers).map(([k,c])=>[c,r[k]]))}
 function batch(rows,over={}){
   const ids=rows.map(r=>String(r.SKU??'').trim()),counts=new Map();
   ids.forEach(id=>counts.set(id,(counts.get(id)||0)+1));
   return rows.map((row,i)=>{
     const SKU=ids[i],base={原行:row.__line??i+2,SKU,名称:row.名称,币种:row.币种||'CNY'};
     try{
       if(!SKU||counts.get(SKU)>1)throw Error(SKU?'SKU 重复':'缺少 SKU');
       const r={...defaults,currency:'CNY'};
       for(const [k,c] of Object.entries(headers))if(row[c]!=null&&row[c]!=='')r[k]=row[c];
       if(!String(r.name??'').trim())throw Error('缺少名称');
       if((row.采购汇率==null||row.采购汇率==='')&&over.exchange==null)throw Error('缺少采购汇率');
       if(r.sale!==r.currency&&(row.报告汇率==null||row.报告汇率==='')&&over.fx==null)throw Error('缺少报告汇率');
       Object.assign(r,over);
       const v=calc(r);
       return {...base,...input(r),...M.workbookRow(r,v),结果:v.profit<0?'亏损':'已计算',至少涨价:v.raise??'—',至少少投:v.reduce??(v.profit<0?'仅减广告不足':'—')};
     }catch(e){
       const original=Object.fromEntries(Object.values(headers).filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]]));
       return {...original,...base,结果:e.message};
     }
   }).sort((a,b)=>Number(a.测算利润==null)-Number(b.测算利润==null)||String(a.币种).localeCompare(String(b.币种))||(a.测算利润??Infinity)-(b.测算利润??Infinity));
 }
 return {calc,fields,defaults,headers,batch,matrix,input};
});
