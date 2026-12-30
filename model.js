(function(root, factory) {
  if (typeof module === 'object') module.exports=factory(require('./core.js'));
  else root.ProfitModel=factory(root.Business);
})(globalThis,function(B) {
  'use strict';
  const symbols={CNY:'¥',USD:'$',KRW:'₩',EUR:'€',JPY:'¥',GBP:'£',HKD:'HK$',SGD:'S$',TWD:'NT$'};
  const formats=[0,2].map(d=>new Intl.NumberFormat('en-US',{minimumFractionDigits:d,maximumFractionDigits:2}));
  const money=(value,currency='CNY',fixed=false)=>value==null?'—':
    (value<0?'-':'')+(symbols[currency]||currency+' ')+formats[+fixed].format(Math.abs(value));
  const numeric=value=>Number(String(value).replace(/,/g,''));
  function adjust(price,percent){return B.round(numeric(price)*(100+percent)/100)}
  function scale(price){
    const amount=Math.max(1,numeric(price)), step=10**Math.floor(Math.log10(amount));
    return Math.ceil(amount*1.34/step)*step;
  }
  function breakdown(v){
    const total=v.costs.reduce((n,c)=>n+c,0);
    return v.costs.map((c,i)=>({
      amount:c, width:total?c/total*100:0,
      percent:v.revenue?Math.round((i===4?v.profit:c)/v.revenue*1000)/10:null
    }));
  }
  function snapshot(row,v=B.analysis(row)){
    const pct=v.margin==null?'—':v.margin+'%';
    const format=(n,f=false)=>money(n,row.currency,f);
    return {name:row.name,currency:row.currency,price:format(numeric(row.price)),quantity:numeric(row.quantity),
      unit:format(v.unitProfit,true),total:format(v.profit),minimum:money(v.minimum,row.sale||row.currency),count:v.breakEvenQuantity,
      pct,tone:v.tone,parts:breakdown(v),fees:format(v.ads+v.fixed),hasOther:numeric(row.other)>0};
  }

  // Honest even axes. Price runs on a uniform scale and profit uses one slope for
  // gains and losses, so the drawn line is the real profit formula: straight, with
  // the break-even price exactly where the line crosses the zero line.
  function trend(row,v=B.analysis(row),domain=scale(row.price)){
    const current=numeric(row.price), q=numeric(row.quantity), k=1-numeric(row.feeRate)/100;
    const cost=(numeric(row.purchase)*numeric(row.exchange)+numeric(row.shipping)+numeric(row.other))*q+
      numeric(row.ads)+numeric(row.fixed);
    const profit=v.profitAt|| (p=>p*q*k-cost);
    const min=v.minimum;
    const target=Math.max(1,domain,current*1.1,(min||0)*1.65);
    const pow=10**Math.floor(Math.log10(target))/5;
    const max=Math.ceil(target/pow)*pow;
    const lo=Math.min(0,profit(0)), hi=Math.max(0,profit(max)), span=hi-lo||1;
    const top=.062,bottom=.86;
    const zero=top+hi/span*(bottom-top);
    const yOf=n=>top+(hi-n)/span*(bottom-top);
    const priceAt=x=>Math.min(1,Math.max(0,x))*max;
    const locate=p=>Math.min(1,Math.max(0,p/max));
    function point(p,x=locate(p)){
      return {x,y:yOf(profit(p)),price:p,profit:B.round(profit(p))};
    }
    const exact=p=>({...point(p),profit:v.profitAt?B.round(profit(p)):B.profit({...row,price:p}).profit});
    const now=exact(current), breakeven=min==null?null:exact(min);
    const xs=Array.from({length:129},(_,i)=>i/128);
    if(v.profitAt&&+row.threshold<max)xs.push(+row.threshold/max);
    xs.push(now.x,breakeven?breakeven.x:0);
    const points=[...new Set(xs)].sort((a,b)=>a-b).map(x=>point(priceAt(x),x));
    return {max,zero,lo,hi,now,breakeven,points,at:x=>exact(B.round(priceAt(x)))};
  }
  function dashboard(row,v,domain,ads=false){
    const fx=numeric(row.fx),quantity=numeric(row.quantity);
    const retained=quantity*(1-numeric(row.returns)/100)*fx;
    const revenue=numeric(row.price)*retained;
    const current=numeric(row.ads),cap=v.profitAt(numeric(row.price))/fx+current;
    function adGraph(){
      const target=Math.max(1,current*1.2,cap*1.5);
      const step=10**Math.floor(Math.log10(target))/2;
      const max=Math.ceil(target/step)*step,hi=Math.max(0,cap*fx),lo=(cap-max)*fx;
      const scale=.78/(hi-lo),zero=.06+hi*scale;
      function point(price){
        const profit=(cap-price)*fx;
        return {price,x:price/max,profit:B.round(profit),y:zero-profit*scale,
          marginY:revenue?zero-profit*scale*.625:null};
      }
      return {max,hi,lo,zero,now:point(current),breakeven:cap<0?null:point(cap),
        points:[point(0),point(max)],at:x=>point(B.round(max*x)),
        marginScale:revenue?100/(.625*revenue):null};
    }
    const g=ads?adGraph():trend(row,v,domain);
    g.ads=ads;
    g.inspect=x=>{
      const a=g.at(Math.max(0,Math.min(1,x)));
      const sales=ads?revenue:a.price*retained;
      const limit=ads?cap:v.minimum;
      return {...a,margin:sales?B.round(100*a.profit/sales):null,
        gap:limit==null?null:B.round(ads?limit-a.price:a.price-limit)};
    };
    return g;
  }
  const columns={name:'名称',price:'售价',quantity:'数量',purchase:'采购成本',exchange:'采购汇率',
    shipping:'物流单件成本',other:'其他单件成本',feeRate:'平台费率',ads:'广告费用',fixed:'固定费用'};
  function inputRow(r){
    return Object.fromEntries(Object.entries(columns).map(([k,c])=>[c,k==='name'?r[k]:numeric(r[k])]));
  }
  function workbookRow(r,v=B.analysis(r)){
    return {...inputRow(r),币种:r.currency,销售收入:v.revenue,总单件成本:v.cost,平台费用:v.fees,
      测算利润:v.profit,利润率:v.margin,单件利润:v.unitProfit,保本最低售价:v.minimum??'—',保本销量:v.breakEvenQuantity??'—'};
  }
  return {symbols,money,numeric,adjust,scale,breakdown,snapshot,trend,dashboard,columns,inputRow,workbookRow};
});
