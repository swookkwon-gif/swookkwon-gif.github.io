/**
 * 딸깍ISO 견적 자동화 — Google Apps Script (웹 앱)
 *
 * 설치:
 * 1) 새 구글 시트를 만들고 확장 프로그램 > Apps Script 에 이 코드를 붙여넣는다.
 * 2) setup() 을 한 번 실행한다 (Pricing, Requests 시트 생성).
 * 3) 프로젝트 설정 > 스크립트 속성에 OWNER_EMAIL, COMPANY_INFO 를 넣는다.
 * 4) 배포 > 새 배포 > 웹 앱 (실행: 나, 액세스: 모든 사용자) 후 /exec URL을 index.html 의 APPS_SCRIPT_URL 에 넣는다.
 *
 * 금액은 항상 이 스크립트가 시트 단가로 다시 계산한다. 브라우저가 보낸 금액은 신뢰하지 않는다.
 */

var PRICING_ROWS = [
  ['key', 'value', '설명 (가설 단가, 시장 검증 전)'],
  ['label.iso9001', 'ISO 9001 품질경영', ''],
  ['label.iso14001', 'ISO 14001 환경경영', ''],
  ['label.iso45001', 'ISO 45001 안전보건', ''],
  ['price.iso9001', 900000, '원, VAT 별도'],
  ['price.iso14001', 900000, '원, VAT 별도'],
  ['price.iso45001', 1000000, '원, VAT 별도'],
  ['size.10', 1, '1~10명 배율'],
  ['size.30', 1.3, '11~30명 배율'],
  ['size.50', 1.6, '31~50명 배율'],
  ['size.100', 2, '51~100명 배율'],
  ['discount.2', 0.10, '2개 표준 동시 진행 할인율'],
  ['discount.3', 0.15, '3개 이상 할인율'],
  ['express', 0.25, '신속 진행 가산율'],
  ['vat', 0.10, '부가세율'],
  ['validDays', 14, '견적 유효 일수']
];
var CONSULT_ONLY = [
  {id: 'iso27001', label: 'ISO 27001 정보보안'},
  {id: 'iso42001', label: 'ISO 42001 AI 경영시스템'},
  {id: 'ecovadis', label: 'EcoVadis 대응'}
];

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var p = ss.getSheetByName('Pricing') || ss.insertSheet('Pricing');
  p.clear();
  p.getRange(1, 1, PRICING_ROWS.length, 3).setValues(PRICING_ROWS);
  var r = ss.getSheetByName('Requests') || ss.insertSheet('Requests');
  if (r.getLastRow() === 0) {
    r.appendRow(['접수시각', '회사명', '이메일', '표준', '직원수', '일정', '공급가', '부가세', '합계', '상담필요', '상태']);
  }
}

function loadConfig_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Pricing');
  var rows = sh.getDataRange().getValues().slice(1);
  var kv = {};
  rows.forEach(function (row) { kv[String(row[0])] = row[1]; });
  var cfg = {standards: {}, consultOnly: CONSULT_ONLY, sizeMult: {}, discount: {}};
  Object.keys(kv).forEach(function (k) {
    var parts = k.split('.');
    if (parts[0] === 'price') {
      cfg.standards[parts[1]] = {label: kv['label.' + parts[1]] || parts[1], price: Number(kv[k])};
    } else if (parts[0] === 'size') {
      cfg.sizeMult[parts[1]] = Number(kv[k]);
    } else if (parts[0] === 'discount') {
      cfg.discount[parts[1]] = Number(kv[k]);
    }
  });
  cfg.express = Number(kv.express);
  cfg.vat = Number(kv.vat);
  cfg.validDays = Number(kv.validDays);
  return cfg;
}

// 페이지의 calc() 와 같은 규칙. 두 곳이 어긋나지 않도록 함께 수정할 것.
function computeQuote_(cfg, selected, size, speed) {
  var inst = selected.filter(function (id) { return cfg.standards[id]; });
  var cons = selected.filter(function (id) { return !cfg.standards[id]; });
  var out = {lines: [], needConsult: cons.length > 0 || size === 'over', hasPrice: false, consultItems: cons};
  if (!inst.length || size === 'over') return out;
  var mult = cfg.sizeMult[size];
  if (!mult) throw new Error('invalid size');
  var base = 0;
  inst.forEach(function (id) {
    var p = cfg.standards[id].price * mult;
    base += p;
    out.lines.push([cfg.standards[id].label + (mult !== 1 ? ' (규모 x' + mult + ')' : ''), p]);
  });
  var dRate = cfg.discount[String(Math.min(inst.length, 3))] || 0;
  var disc = base * dRate;
  if (disc) out.lines.push(['복수 표준 통합 할인 ' + Math.round(dRate * 100) + '%', -disc]);
  var sub = base - disc;
  if (speed === 'express') {
    var e = sub * cfg.express;
    out.lines.push(['신속 진행 가산 ' + Math.round(cfg.express * 100) + '%', e]);
    sub += e;
  }
  var vat = sub * cfg.vat;
  out.hasPrice = true; out.supply = sub; out.vat = vat; out.total = sub + vat;
  return out;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// 페이지가 단가를 읽어 가는 용도 (단가 변경이 시트 수정만으로 반영된다)
function doGet() {
  return json_(loadConfig_());
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var d = JSON.parse(e.postData.contents);
    if (d.website) return json_({ok: true});                 // 허니팟: 봇은 조용히 무시
    if (!d.consent) return json_({ok: false, error: '개인정보 수집 동의가 필요합니다.'});
    var email = String(d.email || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json_({ok: false, error: '이메일 형식을 확인해 주세요.'});
    var company = String(d.company || '').trim().slice(0, 100);
    var cfg = loadConfig_();
    var valid = Object.keys(cfg.standards).concat(CONSULT_ONLY.map(function (c) { return c.id; }));
    var selected = (d.standards || []).filter(function (id) { return valid.indexOf(id) >= 0; });
    if (!selected.length) return json_({ok: false, error: '표준을 선택해 주세요.'});
    var size = String(d.size), speed = d.speed === 'express' ? 'express' : 'normal';
    if (size !== 'over' && !cfg.sizeMult[size]) return json_({ok: false, error: '직원 수 값이 올바르지 않습니다.'});

    // 같은 이메일의 1시간 내 중복 발송 제한
    var props = PropertiesService.getScriptProperties();
    var key = 'last_' + email.toLowerCase();
    var last = Number(props.getProperty(key) || 0);
    if (Date.now() - last < 60 * 60 * 1000) return json_({ok: false, error: '같은 이메일로는 1시간에 한 번만 신청할 수 있습니다.'});

    var q = computeQuote_(cfg, selected, size, speed);
    var info = props.getProperty('COMPANY_INFO') || '[상호명] · [사업자등록번호] · [주소] · [연락처]';
    var owner = props.getProperty('OWNER_EMAIL') || Session.getEffectiveUser().getEmail();
    var html = buildQuoteHtml_(cfg, q, company, info);
    var pdf = Utilities.newBlob(html, 'text/html', 'quote.html').getAs('application/pdf').setName('ISO_견적서_' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd') + '.pdf');

    var subject = '[딸깍ISO] ISO 견적서' + (company ? ' - ' + company : '');
    var body = (company ? company + ' 담당자님,\n\n' : '') +
      (q.hasPrice ? '요청하신 ISO 견적서를 첨부합니다. 합계(VAT 포함) ' + Math.round(q.total).toLocaleString('ko-KR') + '원입니다.\n' : '요청하신 내용은 범위 확인 후 별도 견적으로 안내드리겠습니다.\n') +
      '\n견적은 ' + cfg.validDays + '일간 유효합니다. 문의는 이 메일에 회신해 주세요.\n\n' + info;
    GmailApp.sendEmail(email, subject, body, {attachments: q.hasPrice ? [pdf] : [], name: '딸깍ISO', replyTo: owner});
    GmailApp.sendEmail(owner, '[신규 견적 요청] ' + (company || email),
      '회사: ' + company + '\n이메일: ' + email + '\n표준: ' + selected.join(', ') + '\n직원수: ' + size + '\n일정: ' + speed + '\n합계: ' + (q.hasPrice ? Math.round(q.total) : '상담 필요'));

    SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Requests').appendRow([
      new Date(), company, email, selected.join(', '), size, speed,
      q.hasPrice ? Math.round(q.supply) : '', q.hasPrice ? Math.round(q.vat) : '', q.hasPrice ? Math.round(q.total) : '',
      q.needConsult ? 'Y' : 'N', '발송됨']);
    props.setProperty(key, String(Date.now()));
    return json_({ok: true});
  } catch (err) {
    return json_({ok: false, error: '처리 중 오류가 발생했습니다.'});
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function buildQuoteHtml_(cfg, q, company, info) {
  var f = function (n) { return Math.round(Math.abs(n)).toLocaleString('ko-KR') + '원'; };
  var today = new Date();
  var until = new Date(today.getTime() + cfg.validDays * 86400000);
  var d = function (x) { return Utilities.formatDate(x, 'Asia/Seoul', 'yyyy-MM-dd'); };
  var rows = q.lines.map(function (l) {
    return '<tr><td>' + l[0] + '</td><td style="text-align:right">' + (l[1] < 0 ? '-' : '') + f(l[1]) + '</td></tr>';
  }).join('');
  var consult = q.needConsult ? '<p style="color:#065f46">별도 상담 견적 대상: ' + q.consultItems.join(', ') + (q.consultItems.length ? '' : '(직원 101명 이상)') + '</p>' : '';
  return '<html><body style="font-family:sans-serif;font-size:12px;color:#14213d">' +
    '<h2>ISO 인증 견적서</h2><p>수신: ' + (company || '-') + '<br>발행일: ' + d(today) + ' · 유효기간: ' + d(until) + '</p>' +
    '<table style="width:100%;border-collapse:collapse" border="1" cellpadding="6">' +
    '<tr style="background:#eef2ff"><th align="left">항목</th><th align="right">금액</th></tr>' + rows +
    (q.hasPrice ? '<tr><td>공급가액</td><td style="text-align:right">' + f(q.supply) + '</td></tr>' +
      '<tr><td>부가세</td><td style="text-align:right">' + f(q.vat) + '</td></tr>' +
      '<tr><td><b>합계</b></td><td style="text-align:right"><b>' + f(q.total) + '</b></td></tr>' : '') +
    '</table>' + consult +
    '<p style="font-size:10px;color:#5b6475">본 견적은 입력하신 정보 기준의 예상 금액이며, 최종 금액은 계약서를 따릅니다.<br>' + info + '</p></body></html>';
}
