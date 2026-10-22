/**
 * 딸깍ISO (가칭) - 1분 실시간 견적 계산기 및 모의 견적서 생성기
 */

// ==========================================
// 1. 설정 및 기본 데이터 (가설 단가 기준)
// ==========================================
const APPS_SCRIPT_URL = ''; // 구글 Apps Script 배포 URL 입력 시 실제 접수 및 PDF 자동 발송 연동

const ESTIMATOR_CONFIG = {
  standards: {
    iso9001: {
      id: 'iso9001',
      name: 'ISO 9001',
      fullName: 'ISO 9001 품질경영시스템',
      desc: '대기업 납품, 조달청 공공입찰, 금융 신용평가 필수 규격',
      price: 900000,
      type: 'instant'
    },
    iso14001: {
      id: 'iso14001',
      name: 'ISO 14001',
      fullName: 'ISO 14001 환경경영시스템',
      desc: '친환경 공급망 평가(ESG), 해외 수출 및 글로벌 제조사 요건',
      price: 900000,
      type: 'instant'
    },
    iso45001: {
      id: 'iso45001',
      name: 'ISO 45001',
      fullName: 'ISO 45001 안전보건경영시스템',
      desc: '중대재해처벌법 대응, 건설·제조·현장 근로자 안전 시스템',
      price: 1000000,
      type: 'instant'
    }
  },
  consultOnly: {
    iso27001: {
      id: 'iso27001',
      name: 'ISO 27001',
      fullName: 'ISO/IEC 27001 정보보안경영시스템',
      desc: 'IT/B2B SaaS 필수, 클라우드 엔터프라이즈 보안 요구 대응',
      type: 'consult'
    },
    iso42001: {
      id: 'iso42001',
      name: 'ISO 42001',
      fullName: 'ISO/IEC 42001 인공지능(AI) 경영시스템',
      desc: 'AI 기술 거버넌스, 생성형 AI 신뢰성 인증 및 EU AI Act 선제 대응',
      type: 'consult'
    },
    ecovadis: {
      id: 'ecovadis',
      name: 'EcoVadis',
      fullName: 'EcoVadis 글로벌 공급망 ESG 평가',
      desc: '글로벌 다국적 기업 공급망 지속가능성 평가 및 브론즈·실버 메달 획득 자문',
      type: 'consult'
    }
  },
  sizeMultiplier: {
    '10': 1.0,
    '30': 1.3,
    '50': 1.6,
    '100': 2.0,
    'over': null // 101명 이상 상담 요망
  },
  sizeLabels: {
    '10': '1~10명 (규모 배율 1.0×)',
    '30': '11~30명 (규모 배율 1.3×)',
    '50': '31~50명 (규모 배율 1.6×)',
    '100': '51~100명 (규모 배율 2.0×)',
    'over': '101명 이상 (대규모 사업장 별도 상담)'
  },
  discountRates: {
    '2': 0.10, // 2개 규격 통합 심사 시 10%
    '3': 0.15  // 3개 이상 규격 통합 심사 시 15%
  },
  expressSurcharge: 0.25, // 신속 급행 가산율 25%
  vatRate: 0.10,
  validDays: 14
};

// ==========================================
// 2. 유틸리티 함수
// ==========================================
function formatWon(num) {
  if (isNaN(num)) return '0원';
  return Math.round(num).toLocaleString('ko-KR') + '원';
}

function getFormattedDate(offsetDays = 0) {
  const d = new Date();
  if (offsetDays) d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}.${month}.${day}`;
}

// ==========================================
// 3. 핵심 견적 계산 로직
// ==========================================
function calculateQuote(selectedIds, sizeKey, speedKey) {
  const cfg = ESTIMATOR_CONFIG;
  const instantIds = selectedIds.filter(id => cfg.standards[id]);
  const consultIds = selectedIds.filter(id => cfg.consultOnly[id]);

  const result = {
    selectedIds,
    instantIds,
    consultIds,
    hasPrice: false,
    needConsult: consultIds.length > 0 || sizeKey === 'over',
    lines: [],
    supplyAmount: 0,
    vatAmount: 0,
    totalAmount: 0,
    sizeKey,
    speedKey
  };

  // 아무 표준도 선택되지 않은 경우
  if (selectedIds.length === 0) {
    return result;
  }

  // 즉시 견적 표준이 하나도 없거나, 101명 이상 규모인 경우 금액 없이 전액 상담
  if (instantIds.length === 0 || sizeKey === 'over') {
    return result;
  }

  const mult = cfg.sizeMultiplier[sizeKey] || 1.0;
  let baseSum = 0;

  // 1) 개별 표준 기본 공급가 계산
  instantIds.forEach(id => {
    const std = cfg.standards[id];
    const stdPrice = std.price * mult;
    baseSum += stdPrice;
    result.lines.push({
      label: `${std.fullName} (기본단가 ${formatWon(std.price)} × 규모 ${mult}배)`,
      amount: stdPrice
    });
  });

  // 2) 복수 규격 통합 심사 할인 적용
  const discountRate = cfg.discountRates[String(Math.min(instantIds.length, 3))] || 0;
  let discountedSubtotal = baseSum;
  if (discountRate > 0) {
    const discountAmount = baseSum * discountRate;
    discountedSubtotal = baseSum - discountAmount;
    result.lines.push({
      label: `복수 규격 통합 심사 할인 (${Math.round(discountRate * 100)}% 절감)`,
      amount: -discountAmount,
      isDiscount: true
    });
  }

  // 3) 일정 옵션 (신속 급행 진행 시 가산)
  let finalSupply = discountedSubtotal;
  if (speedKey === 'express') {
    const surchargeAmount = discountedSubtotal * cfg.expressSurcharge;
    finalSupply += surchargeAmount;
    result.lines.push({
      label: `신속 급행 심사 가산 (+${Math.round(cfg.expressSurcharge * 100)}%)`,
      amount: surchargeAmount,
      isSurcharge: true
    });
  }

  // 4) 부가세 계산
  const vat = finalSupply * cfg.vatRate;
  const total = finalSupply + vat;

  result.hasPrice = true;
  result.supplyAmount = finalSupply;
  result.vatAmount = vat;
  result.totalAmount = total;

  return result;
}

// ==========================================
// 4. DOM 렌더링 및 인터랙션 핸들러
// ==========================================
let currentQuoteResult = null;

function renderEstimatorUI() {
  const selected = [...document.querySelectorAll('input[name="standard"]:checked')].map(el => el.value);
  const size = document.getElementById('input-size').value;
  const speed = document.getElementById('input-speed').value;

  // 카드 활성화 스타일 토글
  document.querySelectorAll('.standard-card').forEach(card => {
    const input = card.querySelector('input[type="checkbox"]');
    if (input && input.checked) {
      card.classList.add('active');
    } else {
      card.classList.remove('active');
    }
  });

  const res = calculateQuote(selected, size, speed);
  currentQuoteResult = res;

  // 화면 우측 결과 렌더링
  const totalEl = document.getElementById('result-total-price');
  const tableEl = document.getElementById('result-breakdown-body');
  const alertEl = document.getElementById('result-consult-alert');

  if (res.hasPrice) {
    totalEl.className = 'price-main';
    totalEl.textContent = formatWon(res.totalAmount);
    
    let html = '';
    res.lines.forEach(line => {
      const isNeg = line.amount < 0;
      html += `
        <tr>
          <td>${line.label}</td>
          <td class="${isNeg ? 'negative' : ''}">${isNeg ? '-' : ''}${formatWon(Math.abs(line.amount))}</td>
        </tr>
      `;
    });
    html += `
      <tr>
        <td>부가가치세 (10%)</td>
        <td>${formatWon(res.vatAmount)}</td>
      </tr>
    `;
    tableEl.innerHTML = html;
  } else if (res.needConsult && selected.length > 0) {
    totalEl.className = 'price-main consult-state';
    totalEl.textContent = '별도 맞춤 상담';
    tableEl.innerHTML = `<tr><td colspan="2" style="text-align:center;color:var(--text-muted);padding:14px 0;">선택하신 규격(정보보안/AI/ESG) 또는 100인 초과 사업장은 기업 환경 분석 후 최적 견적을 제안합니다.</td></tr>`;
  } else {
    totalEl.className = 'price-main';
    totalEl.textContent = '0원';
    tableEl.innerHTML = `<tr><td colspan="2" style="text-align:center;color:var(--text-muted);padding:14px 0;">필요한 ISO 표준을 1개 이상 선택해 주세요.</td></tr>`;
  }

  // 컨설팅 알림 뱃지
  if (res.needConsult && selected.length > 0) {
    alertEl.innerHTML = `
      <div class="consult-alert">
        <strong>💡 맞춤 견적 안내:</strong> 선택하신 정보보안(27001), AI(42001), EcoVadis 표준 또는 대규모 사업장 범위는 기업 시스템 환경에 맞춰 전문 위원 자문 후 정밀 견적서가 함께 제공됩니다.
      </div>
    `;
  } else {
    alertEl.innerHTML = '';
  }
}

// 모의 견적서 모달 띄우기
function openQuoteModal() {
  const modal = document.getElementById('quote-modal');
  const body = document.getElementById('modal-doc-content');
  const company = (document.getElementById('input-company').value.trim()) || '(주)귀사';
  const email = (document.getElementById('input-email').value.trim()) || 'contact@client.com';

  if (!currentQuoteResult || currentQuoteResult.selectedIds.length === 0) {
    alert('견적서 출력을 위해 최소 1개 이상의 ISO 규격을 선택해 주세요.');
    return;
  }

  const res = currentQuoteResult;
  let itemsHtml = '';
  
  if (res.hasPrice) {
    res.lines.forEach((l, idx) => {
      const isNeg = l.amount < 0;
      itemsHtml += `
        <tr style="border-bottom:1px solid #e2e8f0;">
          <td style="padding:10px;text-align:center;">${idx + 1}</td>
          <td style="padding:10px;">${l.label}</td>
          <td style="padding:10px;text-align:right;font-weight:600;color:${isNeg ? '#059669' : '#0f172a'};">
            ${isNeg ? '-' : ''}${formatWon(Math.abs(l.amount))}
          </td>
        </tr>
      `;
    });

    itemsHtml += `
      <tr style="border-top:2px solid #0f172a;background:#f8fafc;">
        <td colspan="2" style="padding:12px;font-weight:700;">공급가액 소계</td>
        <td style="padding:12px;text-align:right;font-weight:700;">${formatWon(res.supplyAmount)}</td>
      </tr>
      <tr style="background:#f8fafc;">
        <td colspan="2" style="padding:12px;font-weight:700;">부가가치세 (VAT 10%)</td>
        <td style="padding:12px;text-align:right;font-weight:700;">${formatWon(res.vatAmount)}</td>
      </tr>
      <tr style="background:#eff6ff;font-size:1.1rem;">
        <td colspan="2" style="padding:14px;font-weight:800;color:#1e3a8a;">총 견적 합계 (VAT 포함)</td>
        <td style="padding:14px;text-align:right;font-weight:800;color:#1d4ed8;">${formatWon(res.totalAmount)}</td>
      </tr>
    `;
  } else {
    itemsHtml = `
      <tr>
        <td colspan="3" style="padding:24px;text-align:center;color:#475569;">
          <strong>[맞춤 상담 견적 대상]</strong><br>
          고객사의 전산 인프라, 조직 규모, 정보자산 범위를 종합 검토하여 전담 심사위원이 정밀 견적서를 송부드립니다.
        </td>
      </tr>
    `;
  }

  body.innerHTML = `
    <div class="quote-document-header">
      <div>
        <h2 class="quote-doc-title">ISO 심사·인증 견적서</h2>
        <div style="font-size:0.85rem;color:var(--text-muted);margin-top:4px;">문서번호: EST-${Date.now().toString().slice(-6)}</div>
      </div>
      <div class="quote-doc-meta">
        <div><strong>발행일자:</strong> ${getFormattedDate(0)}</div>
        <div><strong>유효기한:</strong> ${getFormattedDate(14)} (14일간 유효)</div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:24px;background:#f8fafc;padding:16px;border-radius:10px;border:1px solid #e2e8f0;">
      <div>
        <div style="font-size:0.8rem;font-weight:700;color:#64748b;margin-bottom:6px;">[ 공급받는 자 ]</div>
        <div style="font-size:1rem;font-weight:700;color:#0f172a;">${company} 귀하</div>
        <div style="font-size:0.85rem;color:#475569;margin-top:2px;">수신 이메일: ${email}</div>
        <div style="font-size:0.85rem;color:#475569;">사업장 규모: ${ESTIMATOR_CONFIG.sizeLabels[res.sizeKey]}</div>
      </div>
      <div>
        <div style="font-size:0.8rem;font-weight:700;color:#64748b;margin-bottom:6px;">[ 공급자 (운영사) ]</div>
        <div style="font-size:1rem;font-weight:700;color:#0f172a;">한남컨설팅 (딸깍ISO 운영본부)</div>
        <div style="font-size:0.85rem;color:#475569;margin-top:2px;">전화: 02-0000-0000 | 메일: quote@example.com</div>
        <div style="font-size:0.85rem;color:#475569;">공인 파트너 인증원 심사 협력 네트워크</div>
      </div>
    </div>

    <table style="width:100%;border-collapse:collapse;font-size:0.92rem;margin-bottom:24px;">
      <thead>
        <tr style="background:#0f172a;color:#fff;">
          <th style="padding:10px;width:10%;text-align:center;">No</th>
          <th style="padding:10px;text-align:left;">심사 규격 및 세부 산출 내역</th>
          <th style="padding:10px;width:30%;text-align:right;">금액</th>
        </tr>
      </thead>
      <tbody>
        ${itemsHtml}
      </tbody>
    </table>

    <div style="background:#fffbeb;border:1px solid #fde68a;padding:14px;border-radius:8px;font-size:0.82rem;color:#92400e;line-height:1.5;">
      <strong>안내 사항:</strong><br>
      1. 본 견적서는 시장 검증을 위한 가설 기준 표준 단가표에 의거해 자동 산출된 사전 견적서입니다.<br>
      2. 기업의 실제 공정 위험도, 다중 사업장(지사/공장) 유무, 인정기관(KAB/글로벌) 지정 기준에 따라 최종 계약 금액이 미세 조정될 수 있습니다.<br>
      3. 심사 신청 및 서류 준비를 원클라우드로 진행하시면 전담 지도위원이 배정됩니다.
    </div>
  `;

  modal.classList.add('open');
}

function closeQuoteModal() {
  const modal = document.getElementById('quote-modal');
  if (modal) modal.classList.remove('open');
}

// 폼 제출 핸들러 (Apps Script 연동 및 데모 시뮬레이션)
async function handleQuoteSubmit(e) {
  e.preventDefault();
  const msgEl = document.getElementById('estimator-form-msg');
  const btn = document.getElementById('btn-submit-quote');

  const selected = [...document.querySelectorAll('input[name="standard"]:checked')].map(el => el.value);
  const email = document.getElementById('input-email').value.trim();
  const company = document.getElementById('input-company').value.trim();
  const consent = document.getElementById('input-consent').checked;
  const honeypot = document.getElementById('input-honeypot').value;

  // 허니팟 스팸 방지
  if (honeypot) {
    console.warn('Bot detected');
    return;
  }

  // 유효성 검사
  if (selected.length === 0) {
    msgEl.innerHTML = `<span style="color:var(--rose-600);font-weight:700;">⚠️ 인증이 필요한 규격을 최소 1개 이상 선택해 주세요.</span>`;
    return;
  }
  if (!company) {
    msgEl.innerHTML = `<span style="color:var(--rose-600);font-weight:700;">⚠️ 회사명(상호)을 입력해 주세요.</span>`;
    return;
  }
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    msgEl.innerHTML = `<span style="color:var(--rose-600);font-weight:700;">⚠️ 올바른 이메일 형식을 입력해 주세요.</span>`;
    return;
  }
  if (!consent) {
    msgEl.innerHTML = `<span style="color:var(--rose-600);font-weight:700;">⚠️ 견적서 발송을 위한 개인정보 수집·이용에 동의해 주세요.</span>`;
    return;
  }

  btn.disabled = true;
  btn.textContent = '견적서 생성 및 처리 중...';

  // 실제 Apps Script URL이 설정되어 있는 경우
  if (APPS_SCRIPT_URL) {
    try {
      const payload = {
        company,
        email,
        standards: selected,
        size: document.getElementById('input-size').value,
        speed: document.getElementById('input-speed').value,
        consent: true
      };
      const res = await fetch(APPS_SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.ok) {
        msgEl.innerHTML = `<span style="color:var(--emerald-600);font-weight:700;">✅ ${email} 메일함으로 정식 견적서 PDF가 발송되었습니다.</span>`;
      } else {
        msgEl.innerHTML = `<span style="color:var(--rose-600);font-weight:700;">❌ 발송 실패: ${data.error || '잠시 후 다시 시도해 주세요.'}</span>`;
      }
    } catch (err) {
      msgEl.innerHTML = `<span style="color:var(--rose-600);font-weight:700;">❌ 네트워크 오류가 발생했습니다.</span>`;
    }
  } else {
    // Apps Script 미설정 시: 고품질 드래프트 모의 성공 피드백 + 즉시 견적서 모달 호출
    setTimeout(() => {
      msgEl.innerHTML = `
        <div style="background:var(--emerald-100);border:1px solid rgba(16,185,129,0.3);color:#065f46;padding:12px;border-radius:8px;font-size:0.88rem;margin-top:10px;">
          <strong>🎉 견적서 생성 완료 (드래프트 모드):</strong><br>
          요청하신 <strong>${company}</strong> 귀하의 ISO 견적이 정상 집계되었습니다.<br>
          하단의 <strong>[견적서 상세 미리보기 및 인쇄]</strong> 버튼으로 즉시 PDF로 저장하실 수 있습니다.
        </div>
      `;
      openQuoteModal();
    }, 600);
  }

  btn.disabled = false;
  btn.textContent = '견적서 PDF 이메일로 받기';
}

// ==========================================
// 5. 초기화 이벤트 등록
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  renderEstimatorUI();

  const form = document.getElementById('estimator-form');
  if (form) {
    form.addEventListener('change', renderEstimatorUI);
    form.addEventListener('submit', handleQuoteSubmit);
  }

  const previewBtn = document.getElementById('btn-preview-quote');
  if (previewBtn) {
    previewBtn.addEventListener('click', openQuoteModal);
  }

  const closeBtn = document.getElementById('modal-close-btn');
  if (closeBtn) {
    closeBtn.addEventListener('click', closeQuoteModal);
  }

  const modalOverlay = document.getElementById('quote-modal');
  if (modalOverlay) {
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) closeQuoteModal();
    });
  }
});
