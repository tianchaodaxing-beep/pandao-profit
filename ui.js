(function(){
  'use strict';
  const lang=PandaoLang, M=ProfitModel;
  const names=['旅行收纳包','陶瓷马克杯','设计服务'];
  const words={
    '成本与利润测算':'Cost & profit','利润测算':'Profit','报价核对':'Quotes','会议任务':'Meeting tasks','全部工具':'All tools',
    '跨境电商':'Cross-border','国内网店':'Domestic','服务外包':'Services','撤销':'Undo','恢复默认':'Restore defaults',
    '数据在本机处理':'Processed locally','保存图片':'Save image','导出表格':'Export XLSX',
    '商品名':'Item','币种':'Currency','售价':'Price','数量':'Quantity','采购':'Purchase','物流':'Shipping','平台费':'Platform fee',
    '广告与固定费用':'Ads & fixed costs','广告费用':'Advertising','固定费用':'Fixed costs','其他单件成本':'Other per unit',
    '采购汇率':'Exchange rate','单件净利':'Net per unit','净利率':'Margin','总利润':'Total profit','保本售价':'Break-even price',
    '保本销量':'Break-even units','保本点':'Break-even','当前售价':'Current price','利润与售价趋势':'Profit by price',
    '成本构成':'Cost breakdown','商品':'Product','平台广告':'Fees & ads','固定':'Fixed','固定及其他':'Fixed & other','净利':'Net',
    '盈利':'Profit','薄利提醒':'Low margin','亏损预警':'Loss','利润健康':'Healthy','接近保本':'Low margin','正在亏损':'At a loss',
    '售价情景比较与收支明细':'Price scenarios & income statement','批量表格测算':'Batch calculation',
    '导入表格':'Import file','下载输入模板':'Download template','导出批量结果':'Export results','当前':'Current',
    '件':' units','输入有误':'Check inputs','无法保本':'No break-even','金额':'Amount','收支明细':'Income statement',
    '旅行收纳包':'Travel organizer','陶瓷马克杯':'Ceramic mug','设计服务':'Design service',
    '本机工具':'Offline tools','关闭':'Close','打开导航':'Open menu','请输入商品名':'Enter an item name',
    '缺少模板列':'Missing columns','文件无法读取':'Cannot read this file','已计算':'Calculated','结果':'Result',
    '汇率说明':'Reporting currency per unit of purchase currency','表格导出失败':'Export failed','图片保存失败':'Image export failed',
    '人民币':'Yuan','美元':'US dollar','韩元':'Won','日元':'Yen','欧元':'Euro','英镑':'Pound','港币':'HK dollar','新币':'SG dollar','新台币':'NT dollar'
  };
  const t=s=>lang.language==='en'?(words[s]??lang.t(s)):s;
  const tools=[
    ['profit','利润测算','Profit'],['quote','报价核对','Quotes'],['meeting','会议任务','Meeting tasks'],
    ['inventory','库存与补货','Inventory'],['reconcile','表格对账','Reconciliation'],['knowledge','资料检索','Document search'],
    ['cashflow','现金流预算','Cash flow'],['funnel','客户转化','Sales funnel'],['receivables','应收账款','Receivables'],
    ['schedule','工期排程','Scheduling'],['suppliers','供应商评分','Suppliers'],['timesheet','工时与费用','Timesheets']
  ];
  const paths={
    calc:'M7 3h10a3 3 0 013 3v12a3 3 0 01-3 3H7a3 3 0 01-3-3V6a3 3 0 013-3ZM8 8h8M8 12h2m4 0h2m-8 4h2m4 0h2',
    quote:'M6 3h8l5 5v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5a2 2 0 012-2Zm7 0v6h6M8 13h7m-7 4h6',
    meeting:'M5 5h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2ZM7 3v4m10-4v4M3 10h18M9 15l2 2 4-4',
    tools:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    save:'M12 3v12m-5-5 5 5 5-5M4 14v4a2 2 0 002 2h12a2 2 0 002-2v-4',
    image:'M5 4h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2ZM3 17l5-5 4 4 4-5 5 6M9 9a1 1 0 11-2 0 1 1 0 112 0Z',
    menu:'M3 6h18M3 12h18M3 18h18',down:'M6 9l6 6 6-6',close:'M6 6l12 12M6 18 18 6',
    local:'M12 3l8 3v6q0 6-8 9-8-3-8-9V6zM8 12l3 3 5-6',undo:'M9 5l-6 6 6 6M4 11h11q6 0 6 7'
  };
  const icon=k=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
  const brand=`<div class="brand"><svg viewBox="0 0 28 28" aria-hidden="true"><path fill="#2563eb" d="M2 13Q2 9 6 9H10Q11 17 18 18V22Q18 26 14 26H6Q2 26 2 22Z"/><path fill="#e51e50" d="M12 6Q12 2 16 2H22Q26 2 26 6V12Q26 16 22 16H20Q13 16 12 9Z"/></svg>PANDAO</div>`;
  const $=id=>document.getElementById(id);
  const tr=s=>`<span data-t="${s}">${s}</span>`;
  const field=(id,label,kind='currency')=>`<label class="field">${tr(label)}
    <span class="edit">${kind==='currency'?'<b class="symbol"></b>':''}<input id="${id}" name="${id}" data-label="${label}" inputmode="decimal" autocomplete="off" maxlength="18">${kind==='quantity'?tr('件'):kind==='rate'?'%':''}</span></label>`;
  const summary=(label)=>`<summary>${tr(label)}${icon('down')}</summary>`;
  const toolUrl=id=>"https://tianchaodaxing-beep.github.io/pandao-"+id+"/";
  const openTool=(id,content)=>`<a href="${toolUrl(id)}" target="_blank" rel="noopener">${content}</a>`;
  function mount(){
    document.body.insertAdjacentHTML('beforeend',`
    <button id="shade" hidden data-label="关闭"></button>
    <aside id="side">
      ${brand}
      <nav>
        <button id="home" aria-current="page">${icon('calc')}${tr('利润测算')}<i></i></button>
        ${openTool('quote',icon('quote')+tr('报价核对'))}
        ${openTool('meeting',icon('meeting')+tr('会议任务'))}
        <button id="all">${icon('tools')}<span>${tr('全部工具')} (12)</span></button>
      </nav>
      <div class="preferences"><div class="switch"><button id="zh">中文</button><button id="en">English</button></div>
        <small>${icon('local')}${tr('数据在本机处理')}</small></div>
    </aside>
    <main>
      <header>
        <div class="mobile"><button id="menu" data-label="打开导航" aria-controls="side" aria-expanded="false">${icon('menu')}</button>${brand}</div>
        <h1>${tr('成本与利润测算')}</h1>
        <div class="modes"><div class="switch">${Business.plans.map(([s],i)=>`<button data-mode="${i}">${tr(s)}</button>`).join('')}</div>
          <button id="undo" hidden>${icon('undo')}${tr('撤销')}</button>
        </div>
        <div class="actions">
          <button id="export">${icon('save')}${tr('导出表格')}</button>
          <button id="save">${icon('image')}${tr('保存图片')}</button>
        </div>
      </header>
      <div class="workspace">
        <form id="inputs" class="card" autocomplete="off">
          <div class="product"><input name="name" id="name" maxlength="80" data-label="商品名"><span>·</span>
            <select title="报告币" id="currency" name="currency" data-label="币种"></select>
          </div>
          <section class="price">
            <label for="price">${tr('售价')}</label>
            <div class="priceLine"><label class="edit"><b class="symbol"></b><input id="price" name="price" inputmode="decimal" maxlength="18" data-label="售价"></label>
              <button type="button" data-adjust="-5">-5%</button><button type="button" data-adjust="5">+5%</button></div>
            <input type="range" min="0" step=".01" id="slider" data-label="售价">
          </section>
          <div class="fields">${field('quantity','数量','quantity')}${field('purchase','采购')}${field('shipping','头程')}${field('feeRate','平台费','rate')}</div>
          <details id="extras"><summary><span>${tr('广告、换汇与退货')} · <span id="sum"></span></span>${icon('down')}</summary>
            <div class="fields">${field('ads','广告费用')}${field('fixed','固定费用')}${field('other','其他单件成本')}${field('exchange','采购汇率','number')}</div>
          </details>
          <div id="invalid" role="alert" hidden></div>
          <div class="reset"><button type="button" id="reset">${icon('undo')}${tr('恢复默认')}</button></div>
        </form>
        <section id="hud" class="card" aria-live="polite">
          <article class="card">${tr('单件净利')}<strong id="unit"></strong><small id="health"></small></article>
          <article class="card">${tr('总利润')}<strong id="total"></strong><small id="badge"></small></article>
          <article class="card">${tr('保本售价')}<strong id="minimum"></strong><small id="volume"></small></article>
          <article class="card"><span>广告余量</span><strong id="room"></strong><small id="ratios"></small></article>
        </section>
        <section id="trend" class="card"><div class="trendHead"><h2>盈亏趋势</h2><div class="views"><button id="byPrice">售价分析</button><button id="adTrend">广告投入</button></div></div>
          <div id="keys"></div>
          <div id="plot" role="slider" tabindex="0" data-label="利润与售价趋势" aria-valuemin="0">
            <svg id="curve" viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id="line"><stop stop-color="#2563eb"/><stop offset=".55" stop-color="#2f9fc4"/><stop offset="1" stop-color="#07b5cf"/></linearGradient>
                <linearGradient id="area" x2="0" y2="1"><stop stop-color="#2563eb" stop-opacity=".2"/><stop offset="1" stop-color="#11b7df" stop-opacity=".035"/></linearGradient>
                <linearGradient id="fade" x2="0" y2="1"><stop stop-color="white" stop-opacity=".32"/><stop offset="1" stop-color="white" stop-opacity=".028"/></linearGradient>
                <mask id="mask"><rect width="1000" height="300" fill="url(#fade)"/></mask>
              </defs>
              ${[0,60,120,180,240,300].map(y=>`<path d="M0 ${y}H1000" class="gridLine"/>`).join('')}
              <path id="lossArea"/><path id="areaPath" fill="url(#area)" mask="url(#mask)"/>
              <path id="zero"/><path id="marginLine" fill="none" stroke="#8264ed" stroke-dasharray="7 5" stroke-width="2.6"/><path id="lossLine" fill="none"/><path id="linePath" fill="none" stroke="url(#line)"/>
            </svg>
            <div class="marker" id="be"><div class="pin">${tr('保本点')}<b></b></div></div>
            <div class="marker" id="now"><div class="pin">${tr('当前售价')}<b></b></div></div>
            <div class="marker" id="probe" hidden><div class="pin"><span></span><b></b></div></div>
            <div id="yAxis"></div><div id="cross" hidden><i></i><b></b></div><div id="floatCard" hidden></div><div id="ticks" aria-hidden="true"></div>
          </div>
        </section>
        <section id="costs" class="card"><h2>${tr('成本构成')}</h2>
          <div class="bar">${'<i></i>'.repeat(5)}</div><div class="legend">${'<span></span>'.repeat(5)}</div>
        </section>
      </div>
      <div class="extensions">
        <details id="scenarios" class="card">${summary('售价情景比较与收支明细')}<div id="detail"></div></details>
        <details id="batch" class="card">${summary('批量表格测算')}
          <div class="batchBtns"><button id="choose">${tr('导入表格')}</button><input id="upload" type="file" hidden accept=".xlsx,.xls,.csv,.tsv">
            <button id="template">${tr('下载输入模板')}</button><button id="batchExport" disabled>${tr('导出批量结果')}</button></div>
          <p id="fileinfo" role="status"></p><div id="batchTable"></div>
        </details>
      </div>
      <footer><span id="license"></span><a href="mailto:tianchaodaxing@gmail.com">tianchaodaxing@gmail.com</a><a id="hub" href="https://github.com/tianchaodaxing-beep/pandao-open-tools" target="_blank" rel="noopener">${tr('全部工具 ↗')}</a></footer>
    </main>
    <dialog id="directory"><div><h2>${tr('全部工具')} (12)</h2><button id="close" data-label="关闭">${icon('close')}</button></div>
      <nav>${tools.map(([k,z,en])=>k==='profit'?`<button id="back">${tr(z)}</button>`:openTool(k,`<span data-en="${en}" data-zh="${z}">${z}</span>`)).join('')}</nav></dialog>
    <p id="notice" role="alert" hidden></p>`);
    $('hud').firstElementChild.append($('panda'));
    $('inputs').querySelectorAll('button').forEach(b=>b.type='button');
  }
  function translate(code){
    lang.set(code);
    document.documentElement.lang=code==='en'?'en':'zh-CN';
    document.title=t('成本与利润测算')+' · PANDAO';
    document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t));
    document.querySelectorAll('[data-en]').forEach(el=>el.textContent=el.dataset[code]);
    document.querySelectorAll('[data-label]').forEach(el=>el.setAttribute('aria-label',t(el.dataset.label)));
    document.querySelectorAll('#side .switch button').forEach(el=>el.setAttribute('aria-pressed',el.id===code));
    $('license').textContent=code==='en'?'Free noncommercial use · Licensing ':'个人与非商用免费 · 商用授权联系 ';
    $('exchange').title=code==='en'?t('汇率说明'):'每单位采购币可兑换的销售币金额';
    const cur=$('currency').value||'CNY';
    $('currency').replaceChildren(...Object.keys(M.symbols).map((c,i)=>new Option(t(['人民币','美元','韩元','欧元','日元','英镑','港币','新币','新台币'][i])+' '+c,c)));
    $('currency').value=cur;
    document.querySelectorAll('#side a,#directory a').forEach(a=>a.search='?lang='+code);
  }
  window.ProfitUI={mount,translate,t,$,names};
})();
