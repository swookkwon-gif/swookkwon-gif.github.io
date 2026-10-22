/**
 * 딸깍ISO (가칭) - Google Apps Script 백엔드 처리기
 * 
 * 주요 기능:
 * 1. setup() : 최초 구글 시트 테이블 구조 및 가설 단가 자동 초기화
 * 2. doGet() : 최신 단가 및 설정 JSON 반환
 * 3. doPost() : 견적 접수 검증, 서버 단가 재계산, 견적서 HTML/PDF 생성, 메일 2통 발송, DB 기록
 */

// ==========================================
// 1. 초기 셋업 함수 (스프레드시트에서 최초 1회 실행)
// ==========================================
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // Pricing 시트
  let pSheet = ss.getSheetByName('Pricing');
  if (!pSheet) pSheet = ss.insertSheet('Pricing');
  pSheet.clear();
  pSheet.appendRow(['key', 'value', 'description']);
  const defaultPricing = [
    ['price.iso9001', '900000', 'ISO 9001 기본 단가(원, 10인 이하)'],
    ['price.iso14001', '900000', 'ISO 14001 기본 단가(원)'],
    ['price.iso45001', '1000000', 'ISO 45001 기본 단가(원)'],
    ['size.10', '1.0', '1~10명 규모 배율'],
    ['size.30', '1.3', '11~30명 규모 배율'],
    ['size.50', '1.6', '31~50명 규모 배율'],
    ['size.100', '2.0', '51~100명 규모 배율'],
    ['discount.2', '0.10', '2개 표준 통합 심사 할인율'],
    ['discount.3', '0.15', '3개 이상 표준 통합 심사 할인율'],
    ['express', '0.25', '신속 진행 가산율'],
    ['vat', '0.10', '부가가치세율'],
    ['validDays', '14', '견적서 유효기간(일)']
  ];
  defaultPricing.forEach(row => pSheet.appendRow(row));

  // Requests 시트
  let rSheet = ss.getSheetByName('Requests');
  if (!rSheet) rSheet = ss.insertSheet('Requests');
  if (rSheet.getLastRow() === 0) {
    rSheet.appendRow([
      '접수시각', '회사명', '이메일', '선택표준', '직원수', '일정', 
      '공급가', '부가세', '합계', '상담필요여부', '처리상태'
    ]);
  }
}

// ==========================================
// 2. 단가 정보 제공 API (doGet)
// ==========================================
function doGet() {
  const cfg = loadConfig_();
  return ContentService.createTextOutput(JSON.stringify(cfg))
    .setMimeType(ContentService.MimeType.JSON);
}

// ==========================================
// 3. 견적 요청 처리 API (doPost)
// ==========================================
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000); // 동시성 제어 10초
    
    const payload = JSON.parse(e.postData.contents);
    const company = (payload.company || '').trim();
    const email = (payload.email || '').trim();
    const standards = payload.standards || [];
    const size = payload.size || '10';
    const speed = payload.speed || 'normal';

    if (!company || !email || !standards.length) {
      return jsonResponse_({ ok: false, error: '필수 입력 항목이 누락되었습니다.' });
    }

    // 서버 단가로 안전하게 재계산
    const cfg = loadConfig_();
    const calcResult = computeQuote_(cfg, standards, size, speed);

    // 구글 시트에 요청 내역 기록
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const rSheet = ss.getSheetByName('Requests');
    const timestamp = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
    rSheet.appendRow([
      timestamp, company, email, standards.join(', '), size, speed,
      calcResult.supplyAmount || 0, calcResult.vatAmount || 0, calcResult.totalAmount || 0,
      calcResult.needConsult ? 'Y' : 'N', '접수완료'
    ]);

    // 견적서 PDF 생성 및 고객 발송
    const pdfBlob = createQuotePdf_(company, email, calcResult, cfg);
    const ownerEmail = PropertiesService.getScriptProperties().getProperty('OWNER_EMAIL') || '';

    // 고객 메일 발송
    GmailApp.sendEmail(email, `[딸깍ISO] ${company} 귀하의 공인 ISO 견적서가 도착했습니다.`, 
      `${company} 귀하,\n\n요청하신 ISO 인증 견적서를 첨부 파일(PDF)로 보내드립니다.\n문의사항이 있으시면 본 메일로 회신해 주시기 바랍니다.\n\n한남컨설팅 딸깍ISO 운영팀 드림`, 
      {
        attachments: [pdfBlob],
        name: '딸깍ISO 견적센터'
      }
    );

    // 대표/관리자 알림 메일 발송
    if (ownerEmail) {
      GmailApp.sendEmail(ownerEmail, `[신규 견적 접수] ${company} (${email})`, 
        `새로운 ISO 견적 요청이 접수되었습니다.\n\n- 회사명: ${company}\n- 이메일: ${email}\n- 표준: ${standards.join(', ')}\n- 규모: ${size}인 / 일정: ${speed}\n- 예상금액: ${calcResult.totalAmount ? calcResult.totalAmount.toLocaleString() + '원' : '상담요망'}\n- 접수시각: ${timestamp}`
      );
    }

    return jsonResponse_({ ok: true });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}

// ==========================================
// 4. 내부 헬퍼 함수
// ==========================================
function loadConfig_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const pSheet = ss.getSheetByName('Pricing');
  const rows = pSheet.getDataRange().getValues();
  const raw = {};
  for (let i = 1; i < rows.length; i++) {
    raw[rows[i][0]] = Number(rows[i][1]);
  }
  return {
    standards: {
      iso9001: { label: 'ISO 9001 품질경영시스템', price: raw['price.iso9001'] || 900000 },
      iso14001: { label: 'ISO 14001 환경경영시스템', price: raw['price.iso14001'] || 900000 },
      iso45001: { label: 'ISO 45001 안전보건경영시스템', price: raw['price.iso45001'] || 1000000 }
    },
    sizeMult: {
      '10': raw['size.10'] || 1.0,
      '30': raw['size.30'] || 1.3,
      '50': raw['size.50'] || 1.6,
      '100': raw['size.100'] || 2.0
    },
    discount: {
      '2': raw['discount.2'] || 0.10,
      '3': raw['discount.3'] || 0.15
    },
    express: raw['express'] || 0.25,
    vat: raw['vat'] || 0.10,
    validDays: raw['validDays'] || 14
  };
}

function computeQuote_(cfg, standards, size, speed) {
  const inst = standards.filter(id => cfg.standards[id]);
  const cons = standards.filter(id => !cfg.standards[id]);
  const out = { lines: [], needConsult: cons.length > 0 || size === 'over', hasPrice: false };

  if (!inst.length || size === 'over') return out;

  const mult = cfg.sizeMult[size] || 1.0;
  let base = 0;
  inst.forEach(id => {
    const p = cfg.standards[id].price * mult;
    base += p;
    out.lines.push([cfg.standards[id].label + (mult !== 1 ? ` (규모 ×${mult})` : ''), p]);
  });

  const dRate = cfg.discount[String(Math.min(inst.length, 3))] || 0;
  const disc = base * dRate;
  if (disc) out.lines.push([`복수 표준 통합 할인 ${Math.round(dRate * 100)}%`, -disc]);

  let sub = base - disc;
  if (speed === 'express') {
    const e = sub * cfg.express;
    out.lines.push([`신속 진행 가산 +${Math.round(cfg.express * 100)}%`, e]);
    sub += e;
  }

  const vat = sub * cfg.vat;
  return {
    hasPrice: true,
    lines: out.lines,
    supplyAmount: sub,
    vatAmount: vat,
    totalAmount: sub + vat,
    needConsult: out.needConsult
  };
}

function createQuotePdf_(company, email, calcResult, cfg) {
  let linesHtml = '';
  calcResult.lines.forEach(l => {
    const isNeg = l[1] < 0;
    linesHtml += `<tr><td style="padding:8px;border-bottom:1px solid #ddd;">${l[0]}</td><td style="padding:8px;text-align:right;border-bottom:1px solid #ddd;">${isNeg ? '-' : ''}${Math.round(Math.abs(l[1])).toLocaleString()}원</td></tr>`;
  });

  const html = `
    <html>
      <body style="font-family:'Apple SD Gothic Neo',sans-serif;padding:30px;color:#1e293b;">
        <h1 style="color:#0f172a;border-bottom:2px solid #0f172a;padding-bottom:10px;">ISO 심사·인증 견적서</h1>
        <p><strong>수신:</strong> ${company} 귀하 (${email})<br><strong>발행처:</strong> 한남컨설팅 (딸깍ISO 운영본부)</p>
        <table style="width:100%;border-collapse:collapse;margin-top:20px;">
          <thead>
            <tr style="background:#f1f5f9;"><th style="padding:8px;text-align:left;">규격 및 세부 항목</th><th style="padding:8px;text-align:right;">금액</th></tr>
          </thead>
          <tbody>
            ${linesHtml}
            <tr style="font-weight:bold;background:#f8fafc;"><td style="padding:10px;">공급가액 소계</td><td style="padding:10px;text-align:right;">${Math.round(calcResult.supplyAmount).toLocaleString()}원</td></tr>
            <tr style="font-weight:bold;background:#f8fafc;"><td style="padding:10px;">부가가치세 (10%)</td><td style="padding:10px;text-align:right;">${Math.round(calcResult.vatAmount).toLocaleString()}원</td></tr>
            <tr style="font-size:1.2em;font-weight:bold;background:#eff6ff;color:#1d4ed8;"><td style="padding:12px;">총 합계</td><td style="padding:12px;text-align:right;">${Math.round(calcResult.totalAmount).toLocaleString()}원</td></tr>
          </tbody>
        </table>
        <p style="margin-top:30px;font-size:0.85em;color:#64748b;">* 본 견적서는 표준 단가 기준이며 세부 공정에 따라 조정될 수 있습니다.</p>
      </body>
    </html>
  `;
  return Utilities.newBlob(html, 'text/html', 'quote.html').getAs('application/pdf').setName(`견적서_${company}.pdf`);
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
