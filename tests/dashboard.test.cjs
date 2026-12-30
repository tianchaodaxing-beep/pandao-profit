const test=require('node:test'),a=require('node:assert/strict'),B=require('../core'),M=require('../model'),D=require('../deep');
const row={...B.scenario(0),...D.defaults,currency:'CNY'};
function view(ads,params={}){
 const r={...row,...params};
 return M.dashboard(r,D.calc(r),200,ads);
}
test('切换广告与售价视角保留当前利润',()=>{
 const p=view(false),g=view(true);
 a.equal(p.now.profit,g.now.profit);a.equal(g.now.price,500);a.equal(p.now.price,120);
 a.equal(g.breakeven.price,6500);a.equal(g.breakeven.marginY,g.zero);
 a.equal(g.inspect(.5).margin,12.5);a.equal(g.inspect(.5).gap,1500);
});
test('售价悬停按单件保本差额计算，端点限制在坐标范围内',()=>{
 const p=view(false);
 a.equal(p.inspect(-1).margin,null);a.equal(p.inspect(2).price,p.max);
 a.equal(p.inspect(.6).gap,66.66);a.equal(p.inspect(.6).margin,50);
});
test('广告额按销售币计，净利按报告币计',()=>{
 const g=view(true,{currency:'USD',day:'2026-12-30',fx:.14});
 a.equal(g.inspect(.5).profit,210);a.equal(g.inspect(.5).gap,1500);
 a.equal(g.inspect(.5).margin,12.5);
});
test('无收入时不绘制虚构净利率，广告前已亏无保本点',()=>{
 const g=view(true,{price:0});a.equal(g.breakeven,null);
 a.equal(g.marginScale,null);a.equal(g.inspect(.3).margin,null);
});
test('分档和退货情形两视角探针与原公式一致',()=>{
 const params={threshold:60,upper:15,returns:8,damage:20};
 for(const ads of [false,true])for(const x of [.2,.5,.7,1]){
  const g=view(ads,params),p=g.inspect(x);
  const v=D.calc({...row,...params,[ads?'ads':'price']:p.price});
  a.equal(p.profit,v.profit);a.equal(p.margin,v.margin);
 }
});
