const test=require('node:test'); const assert=require('node:assert/strict'); const B=require('../core.js');
const row={price:120,quantity:100,purchase:30,exchange:1,shipping:8,other:2,feeRate:10,ads:500,fixed:300};
test("采购汇率和各项费用独立核对",()=>{const r=B.profit({price:120,quantity:100,purchase:15,exchange:2,shipping:8,other:2,feeRate:10,ads:500,fixed:300});assert.deepEqual(r,{revenue:12000,cost:4000,fees:1200,ads:500,fixed:300,profit:6000,margin:50,unitProfit:60,breakEvenQuantity:12});});
test("零售价没有虚构利润率",()=>{const r=B.profit({...row,price:0});assert.equal(r.margin,null);assert.ok(r.profit<0);assert.equal(r.breakEvenQuantity,null);});
test("负成本被拒绝",()=>{assert.throws(()=>B.profit({...row,purchase:-1}));});
test("缺失费用被拒绝",()=>{assert.throws(()=>B.profit({...row,ads:''}));});
test("汇率为零被拒绝",()=>{assert.throws(()=>B.profit({...row,exchange:0}));});
test("百分之百费率没有收支平衡销量",()=>{assert.equal(B.profit({...row,feeRate:100}).breakEvenQuantity,null);});
test("零销量被拒绝",()=>{assert.throws(()=>B.profit({...row,quantity:0}));});
test("超大数值不返回无穷大",()=>{assert.throws(()=>B.profit({...row,price:1e308,quantity:1e308}));});
test("千位分隔符可读取",()=>{assert.equal(B.profit({...row,price:'1,000'}).revenue,100000);});

const fs=require("node:fs"),path=require("node:path");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
test("个人与非商用授权、双语页脚及版本",()=>{
 assert.match(read("LICENSE"),/Personal & Non-Commercial License/);
 assert.ok(read("LICENSE").includes("tianchaodaxing@gmail.com"));
 assert.ok(read("ui.js").includes("个人与非商用免费 · 商用授权联系 "));
 assert.ok(read("ui.js").includes("mailto:tianchaodaxing@gmail.com"));
 assert.ok(read("i18n.js").includes("Free noncommercial use · Licensing"));
 assert.equal(JSON.parse(read("package.json")).version,"1.1.0");
});
test("离线头像与本地脚本",()=>{
 const html=read("index.html"),avatar=html.match(/data:image\/png;base64,([^"]+)/)[1];
 assert.equal(require("node:crypto").createHash("sha256").update(Buffer.from(avatar,"base64")).digest("hex"),"fd8d593e7527d7b0e12e492ad7e389a3257b41caca16b1ee7453a062fd3971b2");
 assert.doesNotMatch(html+read("app.js")+read("ui.js"),/(?:src\s*[:=]\s*["']https?:|<link[^>]+href\s*=\s*["']https?:|url\(\s*["']?https?:|@import|fonts\.googleapis|cdn\.)/i);
 assert.match(read("style.css"),/@media print/);
});
test("跨年日期回归",()=>assert.equal(B.dateIn("1月5日前","2026-12-29"),"2027-01-05"));
test("场景隔离及各行业总利润",()=>{
 assert.equal(B.plans.length,3);assert.deepEqual([0,1,2].map(i=>B.analysis(B.scenario(i)).profit),[6000,4110,6170]);
 const v=B.scenario(1);v.price=0;assert.equal(B.scenario(1).price,59);
});
test("保本价向上取分，含固定费用及广告",()=>{
 const v=B.analysis(row);assert.equal(v.minimum,53.34);assert.equal(B.profit({...row,price:53.33}).profit,-.3);
 assert.equal(B.profit({...row,price:53.34}).profit,.6);
});
test("成本构成覆盖报告币收入",()=>{
 const v=B.analysis({...row,purchase:15,exchange:2});assert.deepEqual(v.costs,[3000,800,1700,500,6000]);assert.equal(v.costs.reduce((a,b)=>a+b),v.revenue);
});
test("薄利及亏损分开预警",()=>{
 assert.equal(B.analysis({...row,price:55}).tone,"thin");assert.equal(B.analysis({...row,price:50}).tone,"loss");assert.equal(B.analysis({...row,price:60}).tone,"healthy");
});
test("百分之百费率保本边界与零收入",()=>{
 assert.equal(B.analysis({...row,feeRate:100}).minimum,null);
 assert.equal(B.analysis({...row,price:0}).margin,null);
 assert.equal(B.analysis({...row,feeRate:100,purchase:0,shipping:0,other:0,fixed:0,ads:0}).minimum,0);
});

const M=require('../model.js');
const sample={...B.scenario(0),currency:'CNY'};
const data=M.snapshot(sample);
test('白瓷演示输入逐项检查',()=>{
  assert.deepEqual(sample,{name:'旅行收纳包',currency:'CNY',price:120,quantity:100,purchase:30,shipping:8,other:0,exchange:1,feeRate:10,ads:500,fixed:500});
  assert.deepEqual([data.fees,data.unit,data.pct,data.total,data.minimum],['¥1,000','¥60.00','50%','¥6,000','¥53.34']);
});
test('保本销量按实际费用逐件复算，原算例仍为12件',()=>{
  assert.equal(B.analysis(row).breakEvenQuantity,12);
  assert.equal(data.count,15);
  assert.deepEqual([12,14,15].map(quantity=>B.profit({...sample,quantity}).profit),[-160,-20,50]);
});
test('成本百分比按收入计算，分段按未取整的比例绘制',()=>{
  assert.deepEqual(data.parts.map(s=>s.percent),[25,6.7,14.2,4.2,50]);
  assert.equal(data.parts.reduce((x,y)=>x+y.width,0),100);
});
test('售价滑块和5%快捷调价更新同一份结果',()=>{
  assert.equal(M.scale(sample.price),200);
  assert.deepEqual([-5,5].map(d=>M.adjust(120,d)),[114,126]);
  assert.deepEqual([114,126,150].map(price=>M.snapshot({...sample,price}).total),['¥5,460','¥6,540','¥8,700']);
});
test('曲线锚点精确关联保本售价与实际利润',()=>{
  const g=M.trend(sample);
  assert.ok(Math.abs(g.breakeven.x-53.34/g.max)<1e-9&&Math.abs(g.breakeven.y-g.zero)<.001);
  assert.equal(g.at(g.breakeven.x).price,53.34);assert.equal(g.breakeven.profit,.6);
  assert.ok(Math.abs(g.now.x-120/g.max)<1e-9);assert.equal(g.at(g.now.x).profit,6000);
  assert.equal(g.at(0).price,0);assert.equal(g.at(1).price,g.max);
});
test('售价横轴均匀线性，利润随售价成真实直线',()=>{
  const g=M.trend(sample);
  assert.equal(g.max,M.scale(sample.price));
  for(const x of [0,.1,.25,.4,.5,.75,1])assert.equal(g.at(x).price,B.round(x*g.max));
  for(const p of g.points)assert.ok(Math.abs(p.x-p.price/g.max)<1e-9);
  const [a,b,c]=[.2,.4,.6].map(x=>g.at(x));
  assert.ok(Math.abs((b.profit-a.profit)-(c.profit-b.profit))<.011);
  const first=g.points[0],last=g.points[g.points.length-1];
  for(const p of g.points)assert.ok(Math.abs((p.y-first.y)*(last.x-first.x)-(last.y-first.y)*(p.x-first.x))<1e-9);
  const be=g.breakeven;
  assert.ok(be.x<g.now.x&&be.y>g.now.y);
});
test('界面没有多余演示数据角标，恢复默认按钮保留',()=>{
  assert.ok(!read('ui.js').includes('演示数据')&&!read('index.html').includes('演示数据'));
  assert.doesNotMatch(read('ui.js'),/id="demo"/);
  assert.doesNotMatch(read('app.js'),/\('demo'\)/);
  assert.doesNotMatch(read('style.css'),/#demo/);
  assert.match(read('ui.js'),/id="reset"/);
  assert.ok(read('ui.js').includes('恢复默认'));
});
test('悬停曲线逐点比对，利润随售价单调不降',()=>{
  for(const r of [sample,{...sample,feeRate:100},{...sample,price:0},B.scenario(1),B.scenario(2)]){
    const g=M.trend(r);
    let old=-Infinity;
    for(let i=0;i<=80;i++){
      const p=g.at(i/80);assert.equal(p.profit,B.profit({...r,price:p.price}).profit);
      assert.ok(p.profit>=old);old=p.profit;
    }
  }
});
test('薄利、亏损、健康三态与分享卡金额',()=>{
  const results=[55,40,60].map(price=>M.snapshot({...sample,price}));
  assert.deepEqual(results.map(x=>x.tone),['thin','loss','healthy']);
  assert.deepEqual(results.map(x=>x.unit),['¥1.50','-¥12.00','¥6.00']);
  assert.equal(results[1].parts[4].percent,-30);assert.equal(results[1].parts[4].width,0);
});
test('PNG 数据模型与报告币、数量、广告费用同步',()=>{
  const s=M.snapshot({...sample,ads:600,currency:'USD'});
  assert.deepEqual([s.total,s.unit,s.minimum,s.fees,s.count],['$5,900','$59.00','$54.45','$1,100',16]);
  assert.match(read('app.js'),/canvas.width=1800;canvas.height=1080/);
  assert.match(read('app.js'),/toBlob\(res,'image\/png'\)/);
});
test('双语切换及中英文准确许可文案',()=>{
  require('../i18n.js');PandaoLang.set('en');
  assert.equal(PandaoLang.t('个人与非商用免费 · 商用授权联系'),'Free noncommercial use · Licensing');
  assert.equal(PandaoLang.t('保本销量'),'Break-even units');
  PandaoLang.set('zh');assert.equal(PandaoLang.t('跨境电商'),'跨境电商');
  assert.ok(read('ui.js').includes('mailto:tianchaodaxing@gmail.com'));
});
test('导出数字列可以回填，模板列与两版兼容',()=>{
  const w=M.workbookRow(sample);
  assert.deepEqual([w.测算利润,w.保本最低售价,w.保本销量,w.单件利润,w.利润率],[6000,53.34,15,60,50]);
  assert.equal(Object.keys(M.inputRow(sample)).length,10);
  assert.equal(M.workbookRow({...sample,price:'1,000'}).售价,1000);
});
test('无收入及不可保本状态不会显示虚假比率或保本点',()=>{
  assert.equal(M.snapshot({...sample,price:0}).pct,'—');
  assert.equal(M.trend({...sample,feeRate:100}).breakeven,null);
});
test('导航指向线上12款工具与总站，不带沙盒相对路径',()=>{
  const ui=read('ui.js');
  assert.doesNotMatch(ui,/href="tools\//,'沙盒 tools/ 相对路径不得进生产');
  for(const id of ['quote','meeting','inventory','reconcile','knowledge','cashflow','funnel','receivables','schedule','suppliers','timesheet'])
    assert.ok(ui.includes('"+id+"/"'),'缺少线上入口 '+id);
  assert.ok(ui.includes('https://github.com/tianchaodaxing-beep/pandao-open-tools'),'缺少返回总站链接');
});

