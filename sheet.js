(function(root){
"use strict";
  function safeCell(value) {
    return typeof value === "string" && /^[\s]*[=+@-]/.test(value)
      ? "'" + value
      : value;
  }
  function exportRows(name, rows) {
    if (root.PandaoLang) { name = root.PandaoLang.t(name); rows = root.PandaoLang.headers(rows); }
    if (!rows.length) throw Error("没有可导出的结果");
    const safe = rows.map((r) =>
      Object.fromEntries(Object.entries(r).map(([k, v]) => [k, safeCell(v)])),
    );
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(safe), "结果");
    XLSX.writeFile(book, name.endsWith(".xlsx") ? name : name + ".xlsx");
  }
  async function readRows(file, dateHeaders = [], expectedHeaders = []) {
    if (!file) throw Error("请选择表格");
    if (file.size > 10 * 1024 * 1024) throw Error("请选择小于10 MB的表格");
    if (!/\.(xlsx|xls|csv|tsv)$/i.test(file.name))
      throw Error("请选择 Excel 或 CSV 表格");
    let book;
    if (/\.(csv|tsv)$/i.test(file.name)) {
      const bytes = await file.arrayBuffer();
      let txt = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
      if (txt.includes("\uFFFD"))
        txt = new TextDecoder("gb18030").decode(bytes);
      book = XLSX.read(txt, { type: "string", raw: true });
    } else
      book = XLSX.read(await file.arrayBuffer(), {
        type: "array",
        cellDates: dateHeaders.length > 0,
      });
    const sheet = book.Sheets[book.SheetNames[0]];
    if (!sheet) throw Error("表格没有工作表");
    const data = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: "",
      blankrows: true,
    });
    if (!data.length) throw Error("表格没有数据");
    if (data.length > 20001) throw Error("单次最多读取20,000行，请拆分文件");
    const headers = data.shift().map((x) =>
      String(x)
        .replace(/^\uFEFF/, "")
        .trim(),
    );
    if (root.PandaoLang) for (let i=0;i<headers.length;i++) headers[i]=root.PandaoLang.canonicalHeader(headers[i],expectedHeaders);
    if (headers.some((x) => !x) || new Set(headers).size !== headers.length)
      throw Error("第一行须为非空且不重复的列名");
    if(headers.includes("__line"))throw Error("请更换保留列名");
    const rows = data
      .map((r,i)=>Object.assign(r,{line:i+2+XLSX.utils.decode_range(sheet["!ref"]).s.r})).filter((r) => r.some((x) => String(x).trim()))
      .map((r) => Object.fromEntries([["__line",r.line],...headers.map((k, i) => {
        const v = r[i];
        const value = dateHeaders.includes(k) && v instanceof Date
          ? [v.getFullYear(), String(v.getMonth() + 1).padStart(2, "0"), String(v.getDate()).padStart(2, "0")].join("-")
          : v ?? "";
        return [k, value];
      })]));
    if (!rows.length) throw Error("表格没有数据行，请填写模板后重新选择");
    return { headers, rows, name: file.name };
  }
  root.Sheet={readRows,exportRows};
})(globalThis);
