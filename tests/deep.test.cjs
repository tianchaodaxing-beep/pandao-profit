const test=require('node:test'),a=require('node:assert/strict'),B=require('../core'),M=require('../model'),D=require('../deep');
const r={...B.scenario(0),...D.defaults,currency:'CNY'},calc=x=>D.calc({...r,...x});
const row={SKU:'01',...D.input(r)},day='2026-12-30';
test('三档售价与旧版保本点',()=>{
 const v=calc();a.deepEqual([v.profit,v.minimum,v.breakEvenQuantity],[6000,53.34,15]);
 a.deepEqual([108,120,132].map(price=>calc({price}).profit),[4920,6000,7080])
});
test('销售币保本价不随报告币改变',()=>{
 const v=calc({currency:'USD',fx:0.14,day});a.deepEqual([v.profit,v.minimum,v.cap,v.ads],[840,53.34,910,70])
});
test('两段汇率和日期缺失、同币汇率不为一均拒算',()=>{
 for(const x of [{currency:'USD'},{currency:'USD',day,fx:''},{day,exchange:2},{buy:'JPY',day:'2026-02-30',exchange:2},{fx:0}])a.throws(()=>calc(x));
 a.equal(calc({buy:'JPY',exchange:2,currency:'USD',fx:0.14,day}).profit,420)
});
test('全额退款退佣金，可再售退货不扣采购',()=>{
 const v=calc({returns:10,tail:2,storage:1,back:5});a.deepEqual([v.revenue,v.fees,v.cost,v.profit],[10800,1080,3850,4870]);
 a.equal(calc({returns:10,tail:2,storage:1,back:5,damage:50}).profit,4720)
});
test('全退与百分百佣金无法靠提价保本',()=>{
 for(const x of [{returns:100},{feeRate:100},{threshold:10,upper:100}])a.equal(calc(x).minimum,null);
 a.equal(calc({returns:100}).margin,null)
});
test('超额累进分档跨档逐分回算',()=>{
 for(const [threshold,upper,price] of [[40,20,55],[60,20,53.34],[30,0,51],[10,50,88]]){
  const v=calc({threshold,upper});a.equal(v.minimum,price);a.ok(v.profitAt(price)>=-1e-7);a.ok(v.profitAt(price-.01)<0)
 }
 a.equal(calc({feeRate:100,threshold:20,upper:0}).minimum,68)
});
test('曲线包含真实分档拐点，悬停值与单笔一致',()=>{
 const row={...r,threshold:43,upper:20};const g=M.trend(row,D.calc(row));
 a.ok(g.points.some(p=>Math.abs(p.price-43)<1e-8));for(const x of [0,.3,.7,1])a.equal(g.at(x).profit,calc({...row,price:g.at(x).price}).profit)
});
test('广告目标净利与归因边界',()=>{
 const v=calc({goal:20,attr:10000});a.deepEqual([v.before,v.left,v.target,v.acos,v.roas],[6500,3600,4100,65,1.54]);
 a.deepEqual([calc().acos,calc().roas],[54.17,1.85]);
 for(const x of [{price:0},{attr:0},{price:10,attr:1000}])a.deepEqual([calc(x).acos,calc(x).roas],[null,null]);
 a.equal(calc({price:20}).cap,0);a.ok(calc({price:20}).before<0)
});
test('两种矩阵五乘五可逐格复算，原账不变',()=>{
 for(const key of ['returns','ads'])for(const start of [0,3,99,100]){
  const obj={...r,[key]:start},grid=D.matrix(obj,key);a.equal(grid.length,5);a.equal(new Set(grid.map(line=>line[0].a)).size,5);
  for(const line of grid){a.equal(line.length,5);for(const c of line)a.equal(c.profit,calc({[key]:c.a,price:c.price}).profit)}
  a.equal(obj[key],start)
 }
});
test('重复编号全部报错，保留原行，拒绝旧结果污染',()=>{
 const lines=D.batch([row,{...row,__line:9,测算利润:-1},{...row,SKU:''}]);
 a.equal(lines[1].原行,9);a.ok(lines.every(x=>x.测算利润==null));a.deepEqual(lines.map(x=>x.结果),['SKU 重复','SKU 重复','缺少 SKU'])
});
test('同名不同 SKU 的止损、亏损排序与批量变费率',()=>{
 const list=D.batch([row,{...row,SKU:'02',售价:50},{...row,SKU:'03',售价:20}]);
 a.deepEqual(list.map(x=>x.测算利润),[-3000,-300,6000]);a.equal(list[0].至少少投,'仅减广告不足');
 a.deepEqual([list[1].至少涨价,list[1].至少少投],[3.34,300]);a.equal(D.batch([row],{feeRate:12})[0].测算利润,5760)
});
test('批量汇率覆盖和单笔换汇一致',()=>{
 const rr={...row,采购币:'JPY',币种:'USD',汇率日期:day};
 a.equal(D.batch([rr],{exchange:2,fx:.14})[0].测算利润,420);
 a.equal(D.batch([{...rr,报告汇率:''}])[0].测算利润,undefined)
});
test('非法费用和金额不进入合计',()=>{
 for(const x of [{tail:-1},{price:'1,,2'},{quantity:0},{returns:101},{damage:101},{attr:-1},{goal:101},{upper:120}])a.throws(()=>calc(x))
});
test('JSON 序列化后还原三案与全部费用',()=>{
 const plans=[108,120,132].map(price=>({...r,price,returns:7,back:1,storage:2,threshold:60,upper:5}));
 a.deepEqual(JSON.parse(JSON.stringify(plans)).map(x=>D.calc(x).profit),plans.map(x=>D.calc(x).profit))
});
