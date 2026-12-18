/**
- 精神科職能治療・實證新知與政策資料庫
- 純前端靜態應用（支援 GitHub Pages 部署）
 */

/* ==========================================================================
1. 設定區：支援 Google Sheets 公開端點 (SHEET_ID) 與 GAS Web App (GAS_API_URL)
   ========================================================================== */
// 方式 A：Google Sheets (OT_Knowledge_Base) 公開讀取端點（若已填寫 SHEET_ID 將優先使用）
const SHEET_ID = '【貼上你的 OT_Knowledge_Base Google Sheet ID】';
const SHEET_NAME = 'OT_Knowledge_Base';

// 方式 B：Google Apps Script Web App JSON API
const GAS_API_URL = 'https://script.google.com/macros/s/AKfycbxsbmELiXB8hG_xKzZvJEscRpJb5pR1cxAEYGY2KMfkKGZJT8sm6BAqO_xIWrNjSQmz5A/exec';

// 預設分類篩選標籤
const CORE_CATEGORY_FILTERS = [
  '思覺失調/精神復健',
  '失智/高齡長照 3.0',
  '國際指引/期刊',
  '國內衛福部/學會政策',
];

const CACHE_KEY = 'psych_ot_db_cache_v2';
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 分鐘 localStorage 快取
const FONT_PREF_KEY = 'psych_ot_large_font_v1';
const HABIT_STATE_KEY = 'psych_ot_habit_checks_v1';
const PAGE_SIZE = 6; // 每頁顯示 6 筆（3 排雙欄 Bento Grid）

/* ==========================================================================
2. 應用程式狀態
   ========================================================================== */
const state = {
  activeTab: 'evidence', // 'evidence' | 'policies'
  evidence: [],
  policies: [],
  evidenceLimit: PAGE_SIZE,
  policiesLimit: PAGE_SIZE,
  searchQuery: '',
  selectedQuarter: 'all',
  selectedTag: 'all',
  cardViews: new Map(), // key: cardId, value: 'B' | 'A'
  habitChecks: loadHabitChecks(),
  isLoading: true,
  qrContext: {
    title: '',
    quarter: '',
    classroomText: '',
    habits: [],
    pubmedUrl: '',
    laypersonUrl: '',
    plainText: '',
    mode: 'poster', // 'poster' | 'text-qr' | 'pubmed-qr'
  },
};

/* ==========================================================================
3. 示範資料（僅於尚未設定 GAS_API_URL 時供預覽測試使用）
   ========================================================================== */
const DEMO_DATA = {
  evidence: [
    {
      '日期': '2026-12-01',
      '季度主題': 'Q1 認知執行',
      '論文標題': '元認知策略訓練對思覺失調症門診個案執行功能與社區獨立生活能力之隨機對照試驗',
      '期刊與發表時間': 'American Journal of Occupational Therapy (AJOT), 2026 Oct',
      'PMID與原文連結': '39481205',
      '軌道B_史考特白話衛教版': `【一分鐘職能教室】
很多家屬常覺得：「他不是故意懶惰，為什麼出門買個東西總是忘東忘西、站在超商發呆？」其實這跟大腦的「總指揮官」（執行功能）當機有關。這篇最新研究發現，與其一直幫病友把事情做好，不如用「停、想、做、檢」四步驟的元認知對話，陪他自己想出解決辦法，大腦的規劃力在 8 週後真的會進步！

【給家屬與病友的3個居家微習慣】
1. 出門採買前，只寫「3 樣東西」的便利貼，讓病友自己決定先拿哪一樣。
2. 遇到忘記或做錯時，先深呼吸不責備，改問：「我們下次可以怎麼提醒自己？」
3. 每天睡前花 2 分鐘，一起勾選今天完成的一件小事，累積成功感。`,
      '軌道A_臨床評讀版': `【PICO速覽】
P：穩定門診思覺失調症成人 (n=76)｜I：每週 2 次、共 8 週之職能導向元認知策略訓練 (CO-OP 改良版)｜C：傳統認知復健電腦遊戲｜O：EFPT 執行功能表現測驗與社區自主量表顯著提升 (p < .01)。

【治療師的犀利質疑】
研究納入個案多為病識感較佳且具基本閱讀能力者，對於負性症狀顯著或急性期剛出院之個案，類化效果仍待驗證；此外追蹤期僅 3 個月，長期維持度尚不明確。

【臨床轉化建議】
建議於日間留院或社區復健中心團體中，將「目標—計畫—執行—檢核」口訣融入烹飪、記帳等真實生活情境，而非僅進行紙筆訓練。`,
      '應用標籤': '執行功能, 思覺失調症, 居家練習, CO-OP',
      '公開狀態': '公開',
    },
    {
      '日期': '2026-11-18',
      '季度主題': 'Q2 情緒感覺',
      '論文標題': '感覺調節介入室（Sensory Room）應用於急性精神科病房降低焦慮與約束事件之成效分析',
      '期刊與發表時間': 'British Journal of Occupational Therapy, 2026 Sep',
      'PMID與原文連結': 'https://pubmed.ncbi.nlm.nih.gov/39104512/',
      '軌道B_史考特白話衛教版': `【一分鐘職能教室】
當焦慮或幻聽來襲時，大腦就像同時開了十台電視機一樣吵鬧，這時候「講道理」往往沒用，反而需要先讓身體的五感（視覺、觸覺、聽覺）安靜下來。研究證實，透過有重量的毛毯、柔和燈光與規律呼吸，能快速幫神經系統踩煞車，減少衝突與恐慌。

【給家屬與病友的3個居家微習慣】
1. 準備一個「安心小盒子」：放入喜歡的護手霜、光滑小石頭或薄荷滾珠，心煩時拿出來聞一聞、摸一摸。
2. 覺得情緒快爆表時，先去洗臉或用微涼毛巾敷在手腕內側 30 秒。
3. 晚上睡前 30 分鐘把客廳燈光調暗，換成柔和黃光並聽慢節奏自然聲。`,
      '軌道A_臨床評讀版': `【PICO速覽】
P：急性精神科住院病人 (n=142)｜I：個別化感覺飲食計畫搭配感覺調節室使用｜C：常規病房護理與藥物處置｜O：病人主觀痛苦指數 (SUDS) 平均下降 38%，緊急保護約束率降低 24%。

【治療師的犀利質疑】
本研究採前後測類實驗設計，未進行隨機分派，且病房護理人員對感覺室的推廣態度可能成為干擾變項（Hawthorne effect）。

【臨床轉化建議】
可於入院初期即運用「成人感覺處理剖面圖」篩檢高敏感或尋求型個案，與護理團隊共同建立「焦慮前兆—對應感覺工具」床邊小卡。`,
      '應用標籤': '感覺調節, 急性病房, 焦慮減緩, 去約束',
      '公開狀態': '公開',
    },
    {
      '日期': '2026-11-04',
      '季度主題': 'Q3 職業角色',
      '論文標題': 'IPS 個別化安置與支持模式結合數位同儕教練對青年首發精神病就業留任率之影響',
      '期刊與發表時間': 'Psychiatric Rehabilitation Journal, 2026 Aug',
      'PMID與原文連結': '38992014',
      '軌道B_史考特白話衛教版': `【一分鐘職能教室】
許多年輕病友生病後最怕「跟社會脫節」，但傳統等病完全好才找工作，反而讓人越來越沒自信。IPS 支持性就業的精神是「先上工、邊做邊學」，由職能治療師與同儕夥伴在工作現場當後盾，研究顯示這樣做能讓穩定上班的機會提高將近兩倍！

【給家屬與病友的3個居家微習慣】
1. 每天固定時間起床並換上「外出服」，維持上班族的生理時鐘。
2. 從家裡的小任務開始練習「準時與回報」，例如每天下午五點負責收信或倒垃圾。
3. 週末一起散步討論「我喜歡哪種工作環境」（安靜、人少或有固定流程），不急著一次到位。`,
      '軌道A_臨床評讀版': `【PICO速覽】
P：18–30 歲首發精神病且有就業意願者 (n=94)｜I：標準 IPS 模式 + 每週線上同儕教練督導｜C：僅標準 IPS 就業輔導｜O：6 個月競爭性就業留任率達 64% vs. 41% (OR = 2.55)。

【治療師的犀利質疑】
數位同儕教練的互動頻率未做劑量控制，且台灣健保給付與職場雇主對精神障礙者的合理調整 (reasonable accommodation) 文化差異需納入在地考量。

【臨床轉化建議】
建議將「工作耐力分級」與「職場微溝通腳本演練」納入職前準備團體，並積極連結勞動部職務再設計資源。`,
      '應用標籤': '支持性就業, IPS, 職業重建, 首發精神病',
      '公開狀態': '公開',
    },
    {
      '日期': '2026-10-20',
      '季度主題': 'Q4 社區高齡長照',
      '論文標題': '社區失智據點整合懷舊職能活動與照護者喘息支持對精神行為症狀 (BPSD) 之成效',
      '期刊與發表時間': 'International Journal of Geriatric Psychiatry, 2026 Jul',
      'PMID與原文連結': '38847710',
      '軌道B_史考特白話衛教版': `【一分鐘職能教室】
高齡長輩出現黃昏症候群、重複問問題或焦躁不安時，常讓照顧者身心俱疲。研究發現，把長輩過去最擅長的生活角色（例如摺衣服、挑菜、整理老照片）放進白天的社區活動裡，不只能穩定長輩情緒、減少夜間躁動，也能讓家屬真正喘一口氣。

【給家屬與病友的3個居家微習慣】
1. 把「幫忙做家事」變成尊嚴：請長輩幫忙摺毛巾、挑豆子，完成後真誠謝謝他的協助。
2. 下午 4 點黃昏躁動前，提前開燈拉上窗簾，並播放長輩年輕時熟悉的台語或老歌。
3. 照顧者每週至少替自己保留 2 小時「不談病情」的個人休息時間，善用長照喘息服務。`,
      '軌道A_臨床評讀版': `【PICO速覽】
P：社區輕中度失智症長者及其主要照顧者 (n=110 對)｜I：12 週以過去職業角色為核心之懷舊職能團體 + 照顧者賦能工作坊｜C：一般日照常規活動｜O：NPI-Q 精神行為症狀總分下降 4.2 分，照顧者負荷量表 (ZBI) 顯著改善。

【治療師的犀利質疑】
活動成效高度仰賴帶領者對長輩生命史的深度訪談，若據點人力流動率高，標準化複製恐有落差。

【臨床轉化建議】
可於長照據點導入一頁式「長輩生活角色與拿手絕活卡」，讓新進照服員也能快速提供有意義的職能參與。`,
      '應用標籤': '長照3.0, 社區據點, 失智照護, 照顧者支持',
      '公開狀態': '公開',
    },
  ],
  policies: [
    {
      '日期': '2026-12-03',
      '來源單位': '衛生福利部長期照顧司',
      '事件分類': '長照 3.0 政策',
      '150字核心摘要': '衛福部公布「長照 3.0」精神失能與失智整合試辦計畫修正草案，擴大將慢性精神病患納入居家及社區復能服務對象，並新增職能治療師跨專業聯合訪視之給付碼別，預計於明年第一季起在六都及重點縣市率先試辦，強化出院準備與社區據點無縫接軌。',
      '臨床與計畫申請影響評估': '【高影響】精神科出院準備小組可主動篩選符合失能或失智評估之慢性個案轉介長照復能；本院/據點亦可評估申請明年「社區精神復能整合試辦補助」，提前盤點 OT 居家訪視人力與評量表單。',
      '原文連結': 'https://1966.gov.tw/',
      '狀態': '已發布',
    },
    {
      '日期': '2026-11-22',
      '來源單位': '中央健康保險署',
      '事件分類': '健保給付修訂',
      '150字核心摘要': '健保署公告修訂精神科日間留院與社區復健中心「職能治療團體治療」申報規範，明確定義高強度認知復健與支持性就業準備之紀錄要件，強調須於病歷中呈現具體可量化之職能表現目標與家屬衛教追蹤紀錄，新制自下月一日起正式生效。',
      '臨床與計畫申請影響評估': '【實務提醒】請臨床治療師與實習生調整團體紀錄模板，務必補齊「個別化職能目標」與「家屬衛教回饋」欄位，避免核刪風險；亦可直接搭配本系統之衛教 QR Code 作為衛教佐證。',
      '原文連結': 'https://www.nhi.gov.tw/',
      '狀態': '已發布',
    },
    {
      '日期': '2026-11-10',
      '來源單位': '衛福部心理健康司',
      '事件分類': '社區心衛補助',
      '150字核心摘要': '心理健康司啟動「社區心理衛生中心職能復健與同儕支持擴充方案」，鼓勵醫療院所與地方心衛中心合作，針對社區中重複住院風險較高之個案，提供每週至少一次之到宅職能生活重建與家屬支持團體，單一計畫最高補助金額調升至兩百萬元。',
      '臨床與計畫申請影響評估': '【計畫申請機會】適合結合本團隊「居家微習慣」衛教包撰寫跨機構合作計畫書，申請重點在於呈現「降低再住院率」與「照顧者負荷減輕」之雙重指標。',
      '原文連結': 'https://dep.mohw.gov.tw/DOMHAOH/',
      '狀態': '已發布',
    },
  ],
};

/* ==========================================================================
4. DOM 元素參照
   ========================================================================== */
const dom = {
  html: document.documentElement,
  fontToggleBtn: document.getElementById('font-size-toggle'),
  refreshBtn: document.getElementById('refresh-data-btn'),
  tabEvidence: document.getElementById('tab-evidence'),
  tabPolicies: document.getElementById('tab-policies'),
  panelEvidence: document.getElementById('panel-evidence'),
  panelPolicies: document.getElementById('panel-policies'),
  countEvidence: document.getElementById('count-evidence'),
  countPolicies: document.getElementById('count-policies'),
  syncStatus: document.getElementById('sync-status'),
  syncStatusText: document.getElementById('sync-status-text'),
  statusBanner: document.getElementById('status-banner'),
  statusBannerTitle: document.getElementById('status-banner-title'),
  statusBannerMsg: document.getElementById('status-banner-msg'),
  bannerRetryBtn: document.getElementById('banner-retry-btn'),
  searchInput: document.getElementById('search-input'),
  clearSearchBtn: document.getElementById('clear-search-btn'),
  quarterFilterWrap: document.getElementById('quarter-filter-wrap'),
  quarterFilter: document.getElementById('quarter-filter'),
  toggleTagsBtn: document.getElementById('toggle-tags-btn'),
  tagFilterRow: document.getElementById('tag-filter-row'),
  tagFilterTitle: document.getElementById('tag-filter-title'),
  tagChips: document.getElementById('tag-chips'),
  evidenceGrid: document.getElementById('evidence-grid'),
  evidenceLoadMoreWrap: document.getElementById('evidence-load-more-wrap'),
  evidenceLoadMoreBtn: document.getElementById('evidence-load-more-btn'),
  policiesGrid: document.getElementById('policies-grid'),
  policiesLoadMoreWrap: document.getElementById('policies-load-more-wrap'),
  policiesLoadMoreBtn: document.getElementById('policies-load-more-btn'),
  emptyState: document.getElementById('empty-state'),
  resetFiltersBtn: document.getElementById('reset-filters-btn'),
  qrDialog: document.getElementById('qr-dialog'),
  qrDialogBadge: document.getElementById('qr-dialog-badge'),
  posterPreviewWrap: document.getElementById('poster-preview-wrap'),
  handoutPosterCard: document.getElementById('handout-poster-card'),
  posterQuarterPill: document.getElementById('poster-quarter-pill'),
  posterTitle: document.getElementById('poster-title'),
  posterClassroomText: document.getElementById('poster-classroom-text'),
  posterHabitsSection: document.getElementById('poster-habits-section'),
  posterHabitsList: document.getElementById('poster-habits-list'),
  posterMiniQr: document.getElementById('poster-mini-qr'),
  pureQrWrap: document.getElementById('pure-qr-wrap'),
  qrArticleTitle: document.getElementById('qr-article-title'),
  qrCodeContainer: document.getElementById('qr-code-container'),
  qrTargetHint: document.getElementById('qr-target-hint'),
  qrSummaryPreview: document.getElementById('qr-summary-preview'),
  qrSummaryText: document.getElementById('qr-summary-text'),
  qrDownloadBtn: document.getElementById('qr-download-btn'),
  qrDownloadLabel: document.getElementById('qr-download-label'),
  qrToggleTextBtn: document.getElementById('qr-toggle-text-btn'),
  qrToggleTextLabel: document.getElementById('qr-toggle-text-label'),
};

/* ==========================================================================
5. 初始化與事件綁定
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  initAccessibilityFontMode();
  initDialogLightDismissFallback();
  bindEvents();
  refreshIcons();
  loadData(false);
});

function bindEvents() {
  // 大字體模式切換
  dom.fontToggleBtn.addEventListener('click', toggleFontSizeMode);

  // 重新整理最新資料
  dom.refreshBtn.addEventListener('click', () => loadData(true));
  dom.bannerRetryBtn.addEventListener('click', () => loadData(true));

  // 雙分頁切換
  [dom.tabEvidence, dom.tabPolicies].forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      switchTab(tabBtn.dataset.tab);
    });
  });

  // 搜尋列即時篩選
  dom.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value.trim();
    state.evidenceLimit = PAGE_SIZE;
    state.policiesLimit = PAGE_SIZE;
    dom.clearSearchBtn.hidden = state.searchQuery.length === 0;
    renderCurrentTab();
  });

  dom.clearSearchBtn.addEventListener('click', () => {
    dom.searchInput.value = '';
    state.searchQuery = '';
    state.evidenceLimit = PAGE_SIZE;
    state.policiesLimit = PAGE_SIZE;
    dom.clearSearchBtn.hidden = true;
    dom.searchInput.focus();
    renderCurrentTab();
  });

  // 季度主題篩選
  dom.quarterFilter.addEventListener('change', (e) => {
    state.selectedQuarter = e.target.value;
    state.evidenceLimit = PAGE_SIZE;
    renderCurrentTab();
  });

  // 進階標籤篩選區摺疊切換
  dom.toggleTagsBtn.addEventListener('click', () => {
    const isExpanded = dom.toggleTagsBtn.getAttribute('aria-expanded') === 'true';
    const next = !isExpanded;
    dom.toggleTagsBtn.setAttribute('aria-expanded', String(next));
    dom.tagFilterRow.hidden = !next;
    dom.toggleTagsBtn.querySelector('span').textContent = next
      ? '🏷️ 收合標籤篩選 ▴'
      : '🏷️ 進階標籤篩選 ▾';
  });

  // 分頁載入更多按鈕
  dom.evidenceLoadMoreBtn.addEventListener('click', () => {
    state.evidenceLimit += PAGE_SIZE;
    renderCurrentTab();
  });

  dom.policiesLoadMoreBtn.addEventListener('click', () => {
    state.policiesLimit += PAGE_SIZE;
    renderCurrentTab();
  });

  // 重設所有篩選
  dom.resetFiltersBtn.addEventListener('click', resetFilters);

  // 圖文卡 / QR Code 彈窗操作
  dom.qrToggleTextBtn.addEventListener('click', togglePosterQrMode);
  dom.qrDownloadBtn.addEventListener('click', handleModalDownload);
}

/* ==========================================================================
6. 無障礙大字體模式 (20px+)
   ========================================================================== */
function initAccessibilityFontMode() {
  const saved = localStorage.getItem(FONT_PREF_KEY) === 'true';
  applyFontSizeMode(saved);
}

function toggleFontSizeMode() {
  const next = !dom.html.classList.contains('large-font');
  applyFontSizeMode(next);
  localStorage.setItem(FONT_PREF_KEY, String(next));
}

function applyFontSizeMode(enabled) {
  dom.html.classList.toggle('large-font', enabled);
  dom.fontToggleBtn.setAttribute('aria-pressed', String(enabled));
}

/* ==========================================================================
7. 資料讀取與 localStorage 10 分鐘快取
   ========================================================================== */
function isPlaceholderValue(val) {
  return !val || String(val).includes('【貼上你的');
}

function isPlaceholderUrl(url) {
  return isPlaceholderValue(url) || !/^https?:\/\//i.test(String(url).trim());
}

async function fetchFromSheetGviz(sheetId, sheetName, signal) {
  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId.trim())}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheetName)}`;
  const res = await fetch(url, { method: 'GET', cache: 'no-store', signal });
  if (!res.ok) throw new Error(`Google Sheets HTTP ${res.status}`);
  const text = await res.text();
  const match = text.match(/google\.visualization\.Query\.setResponse\(([\s\S]*?)\);\s*$/);
  if (!match) throw new Error('無法解析 Google Sheets GViz 回應');
  const json = JSON.parse(match[1]);
  const cols = (json.table?.cols || []).map((c, i) => (c.label || c.id || `col_${i}`).trim());
  const rows = (json.table?.rows || []).map((r) => {
    const obj = {};
    (r.c || []).forEach((cell, idx) => {
      const key = cols[idx] || `col_${idx}`;
      obj[key] = cell ? (cell.f ?? cell.v ?? '') : '';
    });
    return obj;
  });
  return normalizeSheetRows(rows);
}

function normalizeSheetRows(rows) {
  const evidence = [];
  const policies = [];
  rows.forEach((row) => {
    const cat = String(row['DSM-5/長照 3.0 分類標籤'] || row['應用標籤'] || row['事件分類'] || '').trim();
    const isPolicyRow = cat.includes('國內衛福部') || cat.includes('政策') || Boolean(row['150字核心摘要']);
    if (isPolicyRow && !row['臨床專業評讀版'] && !row['軌道A_臨床評讀版']) {
      policies.push({
        '日期': row['日期'] || '',
        '來源單位': row['來源單位'] || row['來源機構/期刊'] || '',
        '事件分類': row['事件分類'] || cat || '政策快訊',
        '150字核心摘要': row['150字核心摘要'] || row['家屬衛教白話版'] || row['標題'] || '',
        '臨床與計畫申請影響評估': row['臨床與計畫申請影響評估'] || row['臨床專業評讀版'] || '',
        '原文連結': row['原文連結'] || '',
        '狀態': row['狀態'] || '已發布',
      });
    } else {
      evidence.push({
        '日期': row['日期'] || '',
        '季度主題': row['季度主題'] || (cat.includes('長照') ? 'Q4 社區高齡長照' : ''),
        '論文標題': row['論文標題'] || row['標題'] || '',
        '期刊與發表時間': row['期刊與發表時間'] || row['來源機構/期刊'] || '',
        'PMID與原文連結': row['PMID與原文連結'] || row['原文連結'] || '',
        '軌道A_臨床評讀版': row['軌道A_臨床評讀版'] || row['臨床專業評讀版'] || '',
        '軌道B_史考特白話衛教版': row['軌道B_史考特白話衛教版'] || row['家屬衛教白話版'] || '',
        '應用標籤': row['應用標籤'] || row['DSM-5/長照 3.0 分類標籤'] || '',
        '公開狀態': row['公開狀態'] ?? '公開',
      });
    }
  });
  return { evidence, policies };
}

async function loadData(forceRefresh = false) {
  state.isLoading = true;
  setRefreshingUI(true);
  renderSkeletons();
  hideBanner();

  const hasSheetId = !isPlaceholderValue(SHEET_ID);
  const hasGasUrl = !isPlaceholderUrl(GAS_API_URL);

  // 若尚未貼上真實 SHEET_ID 與 GAS_API_URL，進入本地預覽示範模式
  if (!hasSheetId && !hasGasUrl) {
    setTimeout(() => {
      applyLoadedData(DEMO_DATA, '目前為預覽示範模式（尚未設定 SHEET_ID / GAS_API_URL）', false);
      showBanner(
        'is-info',
        '預覽示範模式：已載入精神科 OT 範例資料',
        '請於 app.js 頂端填入 OT_Knowledge_Base 的 SHEET_ID 或 GAS_API_URL，即可即時同步最新資料。',
        false
      );
      state.isLoading = false;
      setRefreshingUI(false);
    }, 350);
    return;
  }

  // 檢查 10 分鐘 localStorage 快取
  if (!forceRefresh) {
    const cached = readCache();
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      applyLoadedData(cached.payload, `已從快取載入（${formatTime(cached.timestamp)}）`, false);
      state.isLoading = false;
      setRefreshingUI(false);
      return;
    }
  }

  // 優先使用 SHEET_ID（Google Sheets 公開端點），否則使用 GAS_API_URL
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    let data;
    if (hasSheetId) {
      data = await fetchFromSheetGviz(SHEET_ID, SHEET_NAME, controller.signal);
    } else {
      const response = await fetch(GAS_API_URL, {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const rawJson = await response.json();
      if (Array.isArray(rawJson)) {
        data = normalizeSheetRows(rawJson);
      } else if (rawJson && (Array.isArray(rawJson.evidence) || Array.isArray(rawJson.policies))) {
        data = rawJson;
      } else if (rawJson && Array.isArray(rawJson.rows)) {
        data = normalizeSheetRows(rawJson.rows);
      } else {
        throw new Error('回傳 JSON 結構不符合預期格式');
      }
    }
    clearTimeout(timeoutId);

    writeCache(data);
    applyLoadedData(data, `已即時同步（${formatTime(Date.now())}）`, false);
  } catch (err) {
    console.warn('讀取 Google Sheets API 失敗：', err);
    const staleCache = readCache();
    if (staleCache) {
      applyLoadedData(
        staleCache.payload,
        `離線快取（${formatTime(staleCache.timestamp)}）`,
        true
      );
      showBanner(
        'is-warning',
        '無法連線至 Google Sheets API，已顯示上次暫存資料',
        '可能為網路不穩或 API 暫時忙碌，您可以點擊右側「重新連線」再試一次。',
        true
      );
    } else {
      state.isLoading = false;
      state.evidence = [];
      state.policies = [];
      updateTabCounts();
      renderCurrentTab();
      dom.syncStatus.classList.add('is-offline');
      dom.syncStatusText.textContent = '無法連線至資料庫';
      showBanner(
        'is-warning',
        '暫時無法讀取 Google Sheets 資料',
        '請確認網路連線或 Google Apps Script Web App 權限（需設為「所有人」皆可存取），並點擊「重新連線」。',
        true
      );
    }
  } finally {
    state.isLoading = false;
    setRefreshingUI(false);
  }
}

function isPinnedStatus(statusVal) {
  return String(statusVal || '').trim() === '精選置頂';
}

function applyLoadedData(rawData, statusLabel, isOffline) {
  const rawEvidence = Array.isArray(rawData.evidence) ? rawData.evidence : [];
  const rawPolicies = Array.isArray(rawData.policies) ? rawData.policies : [];

  // 實證庫：過濾公開狀態，並將「精選置頂」排在最前面
  const publishedEvidence = rawEvidence
    .filter((item) => isPublished(item['公開狀態']))
    .map((item, idx) => ({
      ...item,
      _isPinned: isPinnedStatus(item['公開狀態']),
      _origIdx: idx,
    }))
    .sort((a, b) => {
      if (a._isPinned !== b._isPinned) return a._isPinned ? -1 : 1;
      return a._origIdx - b._origIdx;
    });

  // 政策快訊：過濾掉「已封存」，並將「精選置頂」排在最前面（雙重保險）
  const activePolicies = rawPolicies
    .filter((item) => String(item['狀態'] || '').trim() !== '已封存')
    .map((item, idx) => ({
      ...item,
      _isPinned: isPinnedStatus(item['狀態']),
      _origIdx: idx,
    }))
    .sort((a, b) => {
      if (a._isPinned !== b._isPinned) return a._isPinned ? -1 : 1;
      return a._origIdx - b._origIdx;
    });

  state.evidence = publishedEvidence;
  state.policies = activePolicies;
  state.evidenceLimit = PAGE_SIZE;
  state.policiesLimit = PAGE_SIZE;

  // 確保在渲染前先解除 isLoading，避免骨架屏卡住
  state.isLoading = false;
  dom.syncStatus.classList.toggle('is-offline', Boolean(isOffline));
  dom.syncStatusText.textContent = statusLabel;

  updateTabCounts();
  buildTagChips();

  // 偵測是否為單篇衛教閱讀模式 (?article=...&mode=layperson)
  const urlParams = new URLSearchParams(window.location.search);
  const targetArticle = urlParams.get('article');
  const viewMode = urlParams.get('mode');
  if (targetArticle && viewMode === 'layperson') {
    renderLaypersonStandalone(targetArticle);
    return;
  }

  document.body.classList.remove('layperson-mode');
  renderCurrentTab();
}

function isPublished(statusVal) {
  if (statusVal === undefined || statusVal === null || statusVal === '') return true;
  if (typeof statusVal === 'boolean') return statusVal;
  const normalized = String(statusVal).trim().toLowerCase();
  return !['隱藏', '草稿', '下架', 'false', '0', 'no', 'private', 'draft'].includes(normalized);
}

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCache(payload) {
  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({
        timestamp: Date.now(),
        payload,
      })
    );
  } catch {
    // 忽略儲存空間不足錯誤
  }
}

function setRefreshingUI(loading) {
  dom.refreshBtn.disabled = loading;
  dom.refreshBtn.classList.toggle('is-spinning', loading);
}

function showBanner(typeClass, title, message, showRetry) {
  dom.statusBanner.className = `status-banner ${typeClass === 'is-info' ? 'is-info' : ''}`;
  dom.statusBannerTitle.textContent = title;
  dom.statusBannerMsg.textContent = message;
  dom.bannerRetryBtn.hidden = !showRetry;
  dom.statusBanner.hidden = false;
}

function hideBanner() {
  dom.statusBanner.hidden = true;
}

/* ==========================================================================
8. 分頁切換、標籤生成與篩選邏輯
   ========================================================================== */
function switchTab(tabName) {
  state.activeTab = tabName;
  state.selectedTag = 'all';

  const isEvidence = tabName === 'evidence';
  dom.tabEvidence.classList.toggle('active', isEvidence);
  dom.tabEvidence.setAttribute('aria-selected', String(isEvidence));
  dom.tabPolicies.classList.toggle('active', !isEvidence);
  dom.tabPolicies.setAttribute('aria-selected', String(!isEvidence));

  dom.panelEvidence.hidden = !isEvidence;
  dom.panelPolicies.hidden = isEvidence;
  dom.quarterFilterWrap.hidden = !isEvidence;

  dom.tagFilterTitle.textContent = isEvidence ? '應用標籤：' : '事件分類：';
  buildTagChips();
  renderCurrentTab();
}

function updateTabCounts() {
  dom.countEvidence.textContent = String(state.evidence.length);
  dom.countPolicies.textContent = String(state.policies.length);
}

function parseTags(rawTags) {
  if (!rawTags) return [];
  if (Array.isArray(rawTags)) {
    return rawTags.map((t) => String(t).trim()).filter(Boolean);
  }
  return String(rawTags)
    .split(/[,，、;；#\n]+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

function buildTagChips() {
  const tagSet = new Set();
  if (state.activeTab === 'evidence') {
    CORE_CATEGORY_FILTERS.forEach((cat) => tagSet.add(cat));
    state.evidence.forEach((item) => {
      parseTags(item['應用標籤']).forEach((tag) => tagSet.add(tag));
    });
  } else {
    state.policies.forEach((item) => {
      const cat = (item['事件分類'] || '').trim();
      if (cat) tagSet.add(cat);
    });
  }

  const tags = Array.from(tagSet);
  dom.tagChips.innerHTML = '';

  const allBtn = createTagChip('all', '全部', state.selectedTag === 'all');
  dom.tagChips.appendChild(allBtn);

  tags.forEach((tag) => {
    dom.tagChips.appendChild(createTagChip(tag, tag, state.selectedTag === tag));
  });
}

function createTagChip(value, label, isActive) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `tag-chip${isActive ? ' active' : ''}`;
  btn.textContent = label;
  btn.addEventListener('click', () => {
    state.selectedTag = value;
    state.evidenceLimit = PAGE_SIZE;
    state.policiesLimit = PAGE_SIZE;
    dom.tagChips.querySelectorAll('.tag-chip').forEach((el) => {
      el.classList.toggle('active', el === btn);
    });
    renderCurrentTab();
  });
  return btn;
}

function resetFilters() {
  state.searchQuery = '';
  state.selectedQuarter = 'all';
  state.selectedTag = 'all';
  state.evidenceLimit = PAGE_SIZE;
  state.policiesLimit = PAGE_SIZE;
  dom.searchInput.value = '';
  dom.clearSearchBtn.hidden = true;
  dom.quarterFilter.value = 'all';
  buildTagChips();
  renderCurrentTab();
}

/* ==========================================================================
9. 渲染骨架屏與卡片內容
   ========================================================================== */
function renderSkeletons() {
  const targetGrid = state.activeTab === 'evidence' ? dom.evidenceGrid : dom.policiesGrid;
  dom.emptyState.hidden = true;
  targetGrid.innerHTML = Array.from({ length: 4 })
    .map(
      () => `
      <article class="skeleton-card" aria-hidden="true">
        <div class="skeleton-line w-40"></div>
        <div class="skeleton-line w-85"></div>
        <div class="skeleton-line w-65"></div>
        <div class="skeleton-line skeleton-box w-100"></div>
        <div class="skeleton-line w-100"></div>
      </article>
    `
    )
    .join('');
}

function renderCurrentTab() {
  if (state.isLoading) return;
  if (state.activeTab === 'evidence') {
    renderEvidenceCards();
  } else {
    renderPolicyCards();
  }
  refreshIcons();
}

function matchesCoreCategory(item, tags, selectedTag) {
  if (selectedTag === 'all') return true;
  if (tags.includes(selectedTag)) return true;

  const fullText = [
    item['季度主題'],
    item['論文標題'],
    item['期刊與發表時間'],
    tags.join(' '),
  ]
    .join(' ')
    .toLowerCase();

  if (selectedTag === '思覺失調/精神復健') {
    return /思覺失調|精神復健|精神病|急性病房|日間留院|支持性就業|ips/.test(fullText);
  }
  if (selectedTag === '失智/高齡長照 3.0') {
    return /失智|高齡|長照|社區據點|q4/.test(fullText);
  }
  if (selectedTag === '國際指引/期刊') {
    return /journal|ajot|bjot|psychiatry|guideline|nice|who|指引|期刊/.test(fullText);
  }
  if (selectedTag === '國內衛福部/學會政策') {
    return /衛福部|健保|長照司|心衛|學會|政策|補助/.test(fullText);
  }
  return false;
}

function renderEvidenceCards() {
  const q = state.searchQuery.toLowerCase();
  const filtered = state.evidence.filter((item) => {
    const quarterMatch =
      state.selectedQuarter === 'all' ||
      (item['季度主題'] || '').includes(state.selectedQuarter);

    const tags = parseTags(item['應用標籤']);
    const tagMatch = matchesCoreCategory(item, tags, state.selectedTag);

    if (!quarterMatch || !tagMatch) return false;
    if (!q) return true;

    const haystack = [
      item['論文標題'],
      item['期刊與發表時間'],
      item['季度主題'],
      item['軌道B_史考特白話衛教版'],
      item['軌道A_臨床評讀版'],
      tags.join(' '),
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });

  dom.evidenceGrid.innerHTML = '';
  dom.emptyState.hidden = filtered.length > 0;

  const visibleItems = filtered.slice(0, state.evidenceLimit);
  visibleItems.forEach((item, idx) => {
    const cardId = `ev-${hashKey(item['論文標題'] || String(idx))}`;
    if (!state.cardViews.has(cardId)) {
      state.cardViews.set(cardId, 'B'); // 預設顯示軌道 B（白話衛教版）
    }
    const cardEl = buildEvidenceCard(item, cardId, idx);
    dom.evidenceGrid.appendChild(cardEl);
  });

  const remaining = filtered.length - visibleItems.length;
  dom.evidenceLoadMoreWrap.hidden = remaining <= 0;
  if (remaining > 0) {
    dom.evidenceLoadMoreBtn.textContent = `載入更多文章（剩餘 ${remaining} 篇）`;
  }
}

function getArticleSlug(item, fallbackIdx) {
  const pmidMatch = String(item['PMID與原文連結'] || '').match(/\b(\d{5,10})\b/);
  if (pmidMatch) return pmidMatch[1];
  return `ev-${hashKey(item['論文標題'] || String(fallbackIdx))}`;
}

function buildLaypersonShareUrl(articleSlug) {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?article=${encodeURIComponent(articleSlug)}&mode=layperson`;
}

function cleanQuarterLabel(rawQuarter) {
  return String(rawQuarter || '')
    .replace(/[（(][^）)]*[）)]/g, '')
    .trim();
}

function buildEvidenceCard(item, cardId, idx = 0) {
  const currentView = state.cardViews.get(cardId) || 'B';
  const isClinical = currentView === 'A';
  const tags = parseTags(item['應用標籤']);
  const pubmedUrl = resolvePubMedUrl(item['PMID與原文連結']);
  const articleSlug = getArticleSlug(item, idx);
  const laypersonUrl = buildLaypersonShareUrl(articleSlug);
  const cleanQuarter = cleanQuarterLabel(item['季度主題']);
  const isPinned = Boolean(item._isPinned || isPinnedStatus(item['公開狀態']));

  const article = document.createElement('article');
  article.className = 'bento-card';
  article.dataset.cardId = cardId;

  const trackBHtml = renderTrackB(item['軌道B_史考特白話衛教版'], cardId);
  const trackACleaned = cleanClinicalText((item['軌道A_臨床評讀版'] || '').trim());
  const clinicalSections = parseClinicalSections(trackACleaned);
  const trackAHtml = renderTrackA(item['軌道A_臨床評讀版'], clinicalSections);

  const specList = clinicalSections.specs
    ? clinicalSections.specs.split(/[｜|]+/).map((s) => s.trim()).filter(Boolean)
    : [];

  const titleBlockHtml = clinicalSections.hookQuestion
    ? `
      <h2 class="card-hook-title">${escapeHtml(clinicalSections.hookQuestion)}</h2>
      <p class="card-paper-subtitle">${escapeHtml(item['論文標題'] || '未命名實證文章')}</p>
      ${specList.length > 0
        ? `<div class="spec-badges">${specList.map((s) => `<span class="spec-badge">${escapeHtml(s)}</span>`).join('')}</div>`
        : ''
      }
    `
    : `
      <h2 class="card-title">${escapeHtml(item['論文標題'] || '未命名實證文章')}</h2>
      ${specList.length > 0
        ? `<div class="spec-badges">${specList.map((s) => `<span class="spec-badge">${escapeHtml(s)}</span>`).join('')}</div>`
        : ''
      }
    `;

  article.innerHTML = `
    <div class="card-top-bar">
      <div class="card-meta-badges">
        ${isPinned ? `<span class="badge badge-pinned">📌 精選衛教</span>` : ''}
        ${cleanQuarter ? `<span class="badge badge-quarter">${escapeHtml(cleanQuarter)}</span>` : ''}
      </div>

      <button
        type="button"
        class="perspective-toggle-btn ${isClinical ? 'is-clinical' : ''}"
        aria-pressed="${isClinical}"
      >
        <i data-lucide="arrow-left-right" aria-hidden="true"></i>
        <span>${isClinical ? '切換白話衛教版' : '切換臨床評讀版'}</span>
      </button>
    </div>

    <div class="card-title-block">
      ${titleBlockHtml}
      ${item['期刊與發表時間']
      ? `<p class="card-journal"><i data-lucide="book-marked" aria-hidden="true"></i><span>${escapeHtml(item['期刊與發表時間'])}</span></p>`
      : ''
    }
    </div>

    <div class="track-content">
      ${isClinical ? trackAHtml : trackBHtml}
    </div>

    ${tags.length > 0
      ? `<div class="card-tags">${tags.map((t) => `<span class="card-tag">#${escapeHtml(t)}</span>`).join('')}</div>`
      : ''
    }

    <div class="card-actions">
      ${pubmedUrl
      ? `<a href="${escapeHtml(pubmedUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline">
              <i data-lucide="external-link" aria-hidden="true"></i>
              <span>閱讀原文</span>
            </a>`
      : `<button type="button" class="btn btn-outline" disabled>尚未提供原文連結</button>`
    }
      <button type="button" class="btn btn-outline copy-handout-btn">
        <i data-lucide="copy" aria-hidden="true"></i>
        <span>📋 一鍵複製衛教文案</span>
      </button>
      ${pubmedUrl
      ? `<button type="button" class="btn btn-outline qr-pubmed-btn">
              <i data-lucide="qr-code" aria-hidden="true"></i>
              <span>原文 QR Code</span>
            </button>`
      : ''
    }
      <button type="button" class="btn btn-tiffany qr-layperson-btn">
        <i data-lucide="image" aria-hidden="true"></i>
        <span>產生衛教圖文卡</span>
      </button>
    </div>
  `;

  // 綁定卡片內「雙視角切換」按鈕
  const toggleBtn = article.querySelector('.perspective-toggle-btn');
  toggleBtn.addEventListener('click', () => {
    const nextView = state.cardViews.get(cardId) === 'A' ? 'B' : 'A';
    state.cardViews.set(cardId, nextView);
    const updatedCard = buildEvidenceCard(item, cardId, idx);
    article.replaceWith(updatedCard);
    refreshIcons();
  });

  // 綁定居家微習慣勾選狀態儲存
  article.querySelectorAll('.habit-checkbox').forEach((cb) => {
    cb.addEventListener('change', (e) => {
      const key = e.target.dataset.habitKey;
      state.habitChecks[key] = e.target.checked;
      saveHabitChecks();
    });
  });

  // 綁定「一鍵複製衛教文案」按鈕
  const copyBtn = article.querySelector('.copy-handout-btn');
  copyBtn.addEventListener('click', async () => {
    const labelEl = copyBtn.querySelector('span');
    const title = item['論文標題'] || '精神科職能治療衛教單張';
    const handout = (item['軌道B_史考特白話衛教版'] || '').trim();
    const copyPayload = `【${title}】\n\n${handout}\n\n衛教閱讀連結：${laypersonUrl}${pubmedUrl ? `\n原文參考：${pubmedUrl}` : ''}`;
    try {
      await navigator.clipboard.writeText(copyPayload);
      labelEl.textContent = '✅ 已複製衛教文案！';
      setTimeout(() => {
        labelEl.textContent = '📋 一鍵複製衛教文案';
      }, 2000);
    } catch {
      labelEl.textContent = '複製失敗，請手動選取';
    }
  });

  // 綁定「原文 QR Code」按鈕
  const qrPubmedBtn = article.querySelector('.qr-pubmed-btn');
  if (qrPubmedBtn) {
    qrPubmedBtn.addEventListener('click', () => {
      openShareModal(item, pubmedUrl, laypersonUrl, 'pubmed-qr');
    });
  }

  // 綁定「產生衛教圖文卡」按鈕
  const qrLaypersonBtn = article.querySelector('.qr-layperson-btn');
  qrLaypersonBtn.addEventListener('click', () => {
    openShareModal(item, pubmedUrl, laypersonUrl, 'poster');
  });

  return article;
}

function renderPolicyCards() {
  const q = state.searchQuery.toLowerCase();
  const filtered = state.policies.filter((item) => {
    const catMatch = state.selectedTag === 'all' || (item['事件分類'] || '').trim() === state.selectedTag;
    if (!catMatch) return false;
    if (!q) return true;

    const haystack = [
      item['來源單位'],
      item['事件分類'],
      item['日期'],
      item['150字核心摘要'],
      item['臨床與計畫申請影響評估'],
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });

  dom.policiesGrid.innerHTML = '';
  dom.emptyState.hidden = filtered.length > 0;

  const visiblePolicies = filtered.slice(0, state.policiesLimit);
  visiblePolicies.forEach((item) => {
    const article = document.createElement('article');
    article.className = 'bento-card';
    const sourceUrl = sanitizeUrl(item['原文連結']);
    const sourceName = String(item['來源單位'] || '').trim();
    const categoryName = String(item['事件分類'] || '').trim();
    const formattedDate = formatTaiwanDate(item['日期']);
    const isPinned = Boolean(item._isPinned || isPinnedStatus(item['狀態']));
    const originBtnLabel = sourceName ? `閱讀原文｜${sourceName} ↗` : '閱讀原文｜官方來源 ↗';

    article.innerHTML = `
      <div class="card-top-bar policy-top-bar">
        <div class="card-meta-badges">
          ${isPinned ? `<span class="badge badge-pinned">📌 精選置頂</span>` : ''}
          ${sourceName ? `<span class="badge badge-source">${escapeHtml(sourceName)}</span>` : ''}
          ${categoryName ? `<span class="badge badge-category">${escapeHtml(categoryName)}</span>` : ''}
        </div>
        ${formattedDate ? `<time class="policy-date-subtle">${escapeHtml(formattedDate)}</time>` : ''}
      </div>

      <div class="classroom-box">
        <h2 class="section-heading">
          <i data-lucide="file-text" aria-hidden="true"></i>
          <span>150 字核心摘要</span>
        </h2>
        <p class="policy-summary">${escapeHtml(item['150字核心摘要'] || '暫無摘要')}</p>
      </div>

      <div class="policy-impact-box">
        <h3 class="section-heading">
          <i data-lucide="megaphone" aria-hidden="true"></i>
          <span>臨床與計畫申請影響評估</span>
        </h3>
        <p>${escapeHtml(item['臨床與計畫申請影響評估'] || '暫無影響評估')}</p>
      </div>

      <div class="card-actions">
        ${sourceUrl
        ? `<a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-policy-origin">
                <span>${escapeHtml(originBtnLabel)}</span>
              </a>`
        : `<button type="button" class="btn btn-outline btn-policy-origin" disabled>尚未提供官方原文連結</button>`
      }
      </div>
    `;

    dom.policiesGrid.appendChild(article);
  });

  const remaining = filtered.length - visiblePolicies.length;
  dom.policiesLoadMoreWrap.hidden = remaining <= 0;
  if (remaining > 0) {
    dom.policiesLoadMoreBtn.textContent = `載入更多快訊（剩餘 ${remaining} 筆）`;
  }
}

/* ==========================================================================
10. 軌道 A / 軌道 B 內容結構化解析與懸掛縮排清單
   ========================================================================== */
function cleanClinicalText(text) {
  return String(text || '')
    .replace(/治療師的犀利質疑/g, '治療師點評')
    .replace(/臨床轉化建議/g, '臨床轉譯')
    .replace(/實習生與治療師/g, '治療師')
    .replace(/與實習生/g, '')
    .replace(/實習生/g, '治療師')
    .replace(/犀利/g, '');
}

/**
- 嚴格編號清單拆解：
- 只允許位於「行首」或「換行符號 \n 之後」、且點號後方接空白（或非數字）的 1. 2. 3. 才切分成清單項目，
- 徹底避免 MD = 4.63、P = 0.07、I² = 71.0% 或括號數字被誤切。
 */
function parseNumberedItems(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return [];

  const splitRegex = /(?:^|\n)\s*(\d{1,2})[.、](?=\s|[^\d.\s])\s*/g;
  const matches = [...text.matchAll(splitRegex)];

  if (matches.length >= 2 || (matches.length === 1 && matches[0].index === 0)) {
    const items = [];
    for (let i = 0; i < matches.length; i += 1) {
      const start = matches[i].index + matches[i][0].length;
      const end = i + 1 < matches.length ? matches[i + 1].index : text.length;
      const segment = text.slice(start, end).trim();
      if (segment) items.push(segment);
    }
    if (items.length > 0) return items;
  }

  if (text.includes('\n')) {
    const lines = text
      .split(/\n+/)
      .map((line) => line.replace(/^[-•□☐✓]\s*/, '').trim())
      .filter(Boolean);
    if (lines.length > 1) return lines;
  }

  return [text];
}

function renderNumberedListHtml(rawText) {
  const items = parseNumberedItems(rawText);
  if (items.length <= 1) {
    return `<p>${escapeHtml(items[0] || '')}</p>`;
  }
  return `
    <ol class="numbered-list">
      ${items
        .map(
          (item, i) => `
          <li class="numbered-item">
            <span class="numbered-idx">${i + 1}.</span>
            <span class="numbered-text">${escapeHtml(item)}</span>
          </li>
        `
        )
        .join('')}
    </ol>
  `;
}

function parseTrackBParts(rawText) {
  const text = (rawText || '').trim();
  if (!text) return { classroomRaw: '', habitLines: [] };
  const habitMarkerRegex = /【給家屬與病友的\s*3\s*個居家微習慣】|【居家微習慣】/;
  const parts = text.split(habitMarkerRegex);
  const classroomRaw = parts[0].replace(/【一分鐘職能教室】\s*/g, '').trim();
  const habitLines = parts.length > 1
    ? parseNumberedItems(parts[1].trim()).map((line) =>
        line.replace(/^[一二三]+[.、)\s]+|^[-•□☐✓]\s*/, '').trim()
      )
    : [];
  return { classroomRaw, habitLines };
}

function renderTrackB(rawText, cardId) {
  const text = (rawText || '').trim();
  if (!text) {
    return `<div class="classroom-box"><p class="classroom-text">暫無白話衛教內容。</p></div>`;
  }

  const { classroomRaw, habitLines } = parseTrackBParts(text);

  let html = `
    <div class="classroom-box">
      <h3 class="section-heading">
        <i data-lucide="sparkles" aria-hidden="true"></i>
        <span>一分鐘職能教室</span>
      </h3>
      <p class="classroom-text">${escapeHtml(classroomRaw)}</p>
    </div>
  `;

  if (habitLines.length > 0) {
    html += `
      <details class="accordion-block habits-box" open>
        <summary class="accordion-summary">
          <span class="accordion-summary-left">
            <i data-lucide="check-square" aria-hidden="true"></i>
            <span>給家屬與病友的 3 個居家微習慣</span>
          </span>
          <span class="accordion-summary-right">
            <span class="accordion-count">${habitLines.length} 項</span>
            <i data-lucide="chevron-down" class="accordion-chevron" aria-hidden="true"></i>
          </span>
        </summary>
        <div class="accordion-body">
          <ul class="habits-checklist">
            ${habitLines
              .map((habit, i) => {
                const habitKey = `${cardId}-h-${i}`;
                const checked = Boolean(state.habitChecks[habitKey]);
                const inputId = `chk-${habitKey}`;
                return `
                  <li class="habit-item">
                    <input
                      type="checkbox"
                      id="${inputId}"
                      class="habit-checkbox"
                      data-habit-key="${habitKey}"
                      ${checked ? 'checked' : ''}
                    >
                    <span class="habit-num">${i + 1}.</span>
                    <label for="${inputId}" class="habit-label">${escapeHtml(habit)}</label>
                  </li>
                `;
              })
              .join('')}
          </ul>
        </div>
      </details>
    `;
  }

  return html;
}

/**
- 強制將 P、I（介入組）、C（對照組）、O（主要成效）（相容舊版 P：/I：/C：/O：）
- 渲染為：P 佔滿一行、I 與 C 左右雙欄色塊對比、O 置於下方收尾。
 */
function renderPicoRows(picoRaw) {
  const text = String(picoRaw || '').trim();
  if (!text) return '<p>暫無 PICO 資料</p>';

  const markerLookahead = '(?=[PICO](?:\\s*[（(][^）)]*[）)])?\\s*[：:])';
  const normalized = text
    .replace(new RegExp(`[｜|]\\s*${markerLookahead}`, 'gi'), '\n')
    .replace(new RegExp(`\\s+${markerLookahead}`, 'gi'), '\n');

  const lines = normalized.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const picoMap = new Map();
  const extraLines = [];

  lines.forEach((line) => {
    const m = line.match(/^([PICO])(?:\s*[（(]([^）)]*)[）)])?\s*[：:]\s*(.+)$/i);
    if (m) {
      const key = m[1].toUpperCase();
      const subLabel = m[2] ? m[2].trim() : '';
      picoMap.set(key, { label: subLabel, value: m[3].trim() });
    } else {
      extraLines.push(line);
    }
  });

  if (picoMap.size === 0) {
    return `<p>${escapeHtml(text)}</p>`;
  }

  const pEntry = picoMap.get('P');
  const iEntry = picoMap.get('I');
  const cEntry = picoMap.get('C');
  const oEntry = picoMap.get('O');

  return `
    <div class="pico-structured">
      ${pEntry
        ? `<div class="pico-p-row">
            <div class="pico-row">
              <span class="pico-key">P</span>
              <span class="pico-val">${escapeHtml(pEntry.value)}</span>
            </div>
          </div>`
        : ''
      }
      ${(iEntry || cEntry)
        ? `<div class="pico-ic-grid">
            ${iEntry
              ? `<div class="pico-ic-card is-intervention">
                  <span class="pico-ic-label">I｜${escapeHtml(iEntry.label || '介入組')}</span>
                  <span class="pico-ic-text">${escapeHtml(iEntry.value)}</span>
                </div>`
              : ''
            }
            ${cEntry
              ? `<div class="pico-ic-card is-control">
                  <span class="pico-ic-label">C｜${escapeHtml(cEntry.label || '對照組')}</span>
                  <span class="pico-ic-text">${escapeHtml(cEntry.value)}</span>
                </div>`
              : ''
            }
          </div>`
        : ''
      }
      ${oEntry
        ? `<div class="pico-o-box">
            <div class="pico-row">
              <span class="pico-key">O</span>
              <span class="pico-val">${escapeHtml(oEntry.value)}</span>
            </div>
          </div>`
        : ''
      }
      ${extraLines.map((l) => `<p>${escapeHtml(l)}</p>`).join('')}
    </div>
  `;
}

function renderTrackA(rawText, preParsedSections = null) {
  const text = cleanClinicalText((rawText || '').trim());
  if (!text) {
    return `<div class="clinical-block"><p>暫無臨床評讀內容。</p></div>`;
  }

  const sections = preParsedSections || parseClinicalSections(text);
  const critiqueItems = sections.critique ? parseNumberedItems(sections.critique) : [];
  const translationItems = sections.translation ? parseNumberedItems(sections.translation) : [];

  return `
    <div class="clinical-grid">
      <div class="clinical-block is-pico">
        <h3 class="section-heading">
          <i data-lucide="microscope" aria-hidden="true"></i>
          <span>PICO 速覽</span>
        </h3>
        ${renderPicoRows(sections.pico || text)}
      </div>
      ${sections.critique
      ? `<details class="accordion-block clinical-block is-critique">
            <summary class="accordion-summary">
              <span class="accordion-summary-left">
                <i data-lucide="message-square-quote" aria-hidden="true"></i>
                <span>💬 治療師點評</span>
              </span>
              <span class="accordion-summary-right">
                <span class="accordion-count">${critiqueItems.length} 項</span>
                <i data-lucide="chevron-down" class="accordion-chevron" aria-hidden="true"></i>
              </span>
            </summary>
            <div class="accordion-body">
              ${renderNumberedListHtml(sections.critique)}
            </div>
          </details>`
      : ''
    }
      ${sections.translation
      ? `<details class="accordion-block clinical-block is-translation">
            <summary class="accordion-summary">
              <span class="accordion-summary-left">
                <i data-lucide="clipboard-check" aria-hidden="true"></i>
                <span>📋 臨床轉譯</span>
              </span>
              <span class="accordion-summary-right">
                <span class="accordion-count">${translationItems.length} 項</span>
                <i data-lucide="chevron-down" class="accordion-chevron" aria-hidden="true"></i>
              </span>
            </summary>
            <div class="accordion-body">
              ${renderNumberedListHtml(sections.translation)}
            </div>
          </details>`
      : ''
    }
    </div>
  `;
}

function parseClinicalSections(text) {
  const extract = (startPattern, nextPatterns) => {
    const startMatch = text.match(startPattern);
    if (!startMatch) return '';
    const startIdx = startMatch.index + startMatch[0].length;
    let endIdx = text.length;
    for (const np of nextPatterns) {
      const rest = text.slice(startIdx);
      const m = rest.match(np);
      if (m && startIdx + m.index < endIdx) {
        endIdx = startIdx + m.index;
      }
    }
    return text.slice(startIdx, endIdx).trim();
  };

  const pHook = /(?:【\s*一句話核心提問\s*】|一句話核心提問\s*[：:])/;
  const pSpecs = /(?:【\s*研究規格\s*】|研究規格\s*[：:])/;
  const pPico = /(?:【\s*PICO\s*速覽\s*】|PICO\s*速覽\s*[：:])/i;
  const pCritique = /(?:【\s*(?:治療師點評|治療師的犀利質疑)\s*】|(?:治療師點評|治療師的犀利質疑)\s*[：:])/;
  const pTranslation = /(?:【\s*(?:臨床轉譯|臨床轉化建議)\s*】|(?:臨床轉譯|臨床轉化建議)\s*[：:])/;

  return {
    hookQuestion: extract(pHook, [pSpecs, pPico, pCritique, pTranslation]),
    specs: extract(pSpecs, [pPico, pCritique, pTranslation]),
    pico: extract(pPico, [pCritique, pTranslation]),
    critique: extract(pCritique, [pTranslation]),
    translation: extract(pTranslation, []),
  };
}

/* ==========================================================================
11. 衛教圖文卡 (html2canvas) / 純文字 QR Code / PubMed 原文 QR Code
   ========================================================================== */
function openShareModal(item, pubmedUrl, laypersonUrl, initialMode = 'poster') {
  const title = item['論文標題'] || '精神科職能治療衛教單張';
  const quarter = cleanQuarterLabel(item['季度主題']);
  const { classroomRaw, habitLines } = parseTrackBParts(item['軌道B_史考特白話衛教版']);

  // 純文字 QR Code 內容（完全不含 https:// 網址，手機掃描直接看純文字）
  const plainHabits = habitLines.map((h, i) => `${i + 1}. ${h}`).join('\n');
  const plainText = `【${title}】\n\n[一分鐘職能教室]\n${classroomRaw}${plainHabits ? `\n\n[3個居家微習慣]\n${plainHabits}` : ''}`;

  state.qrContext = {
    title,
    quarter,
    classroomText: classroomRaw,
    habits: habitLines,
    pubmedUrl: pubmedUrl || '',
    laypersonUrl,
    plainText,
    mode: initialMode,
  };

  renderShareModalView();
  dom.qrDialog.showModal();
  refreshIcons();
}

function togglePosterQrMode() {
  state.qrContext.mode = state.qrContext.mode === 'text-qr' ? 'poster' : 'text-qr';
  renderShareModalView();
  refreshIcons();
}

function renderShareModalView() {
  const { title, quarter, classroomText, habits, pubmedUrl, laypersonUrl, plainText, mode } = state.qrContext;
  const isPoster = mode === 'poster';
  const isPubmed = mode === 'pubmed-qr';

  dom.posterPreviewWrap.hidden = !isPoster;
  dom.pureQrWrap.hidden = isPoster;

  if (isPoster) {
    dom.qrDialogBadge.textContent = '一分鐘職能教室・衛教圖文卡';
    dom.posterQuarterPill.textContent = quarter || 'OT 衛教精選';
    dom.posterQuarterPill.hidden = !quarter;
    dom.posterTitle.textContent = title;
    dom.posterClassroomText.textContent = classroomText || '暫無白話衛教重點';
    dom.posterHabitsSection.hidden = habits.length === 0;
    dom.posterHabitsList.innerHTML = habits
      .map((h, i) => `<li><span class="p-idx">${i + 1}.</span><span>${escapeHtml(h)}</span></li>`)
      .join('');

    renderQrInto(dom.posterMiniQr, laypersonUrl, 76);
    dom.qrDownloadLabel.textContent = '下載衛教圖卡 (PNG)';
    dom.qrToggleTextLabel.textContent = '顯示純文字 QR Code';
  } else if (isPubmed) {
    dom.qrDialogBadge.textContent = 'PubMed / 學術原文連結';
    dom.qrArticleTitle.textContent = title;
    dom.qrSummaryPreview.hidden = true;
    dom.qrTargetHint.textContent = `掃描後開啟原文網址：${pubmedUrl}`;
    renderQrInto(dom.qrCodeContainer, pubmedUrl, 200);
    dom.qrDownloadLabel.textContent = '下載原文 QR Code (PNG)';
    dom.qrToggleTextLabel.textContent = '切換衛教圖文卡';
  } else {
    // 純文字 QR Code 模式（不含任何 https:// 網址）
    dom.qrDialogBadge.textContent = '純文字衛教 QR Code（無網址、離線可讀）';
    dom.qrArticleTitle.textContent = title;
    dom.qrSummaryPreview.hidden = false;
    dom.qrSummaryText.textContent = plainText;
    dom.qrTargetHint.textContent = '手機相機掃描後將直接顯示上述白話衛教純文字';

    // 控制純文字長度在 QR Code 可穩定容納範圍內
    const qrPayload = plainText.length > 280 ? `${plainText.slice(0, 277)}…` : plainText;
    renderQrInto(dom.qrCodeContainer, qrPayload, 210);
    dom.qrDownloadLabel.textContent = '下載純文字 QR Code (PNG)';
    dom.qrToggleTextLabel.textContent = '返回衛教圖文卡';
  }
}

function renderLaypersonStandalone(articleSlug) {
  document.body.classList.add('layperson-mode');
  applyFontSizeMode(true); // 家屬手機一掃直接大字體顯示

  const matchedIndex = state.evidence.findIndex((item, idx) => {
    const slug = getArticleSlug(item, idx);
    const cardId = `ev-${hashKey(item['論文標題'] || String(idx))}`;
    return slug === articleSlug || cardId === articleSlug;
  });

  const item = matchedIndex >= 0 ? state.evidence[matchedIndex] : state.evidence[0];
  dom.evidenceGrid.innerHTML = '';
  dom.evidenceLoadMoreWrap.hidden = true;
  dom.emptyState.hidden = true;

  if (!item) {
    dom.emptyState.hidden = false;
    return;
  }

  const cardId = `ev-${hashKey(item['論文標題'] || String(matchedIndex))}`;
  const cleanQuarter = cleanQuarterLabel(item['季度主題']);
  const pubmedUrl = resolvePubMedUrl(item['PMID與原文連結']);
  const trackBHtml = renderTrackB(item['軌道B_史考特白話衛教版'], cardId);

  const toolbar = document.createElement('div');
  toolbar.className = 'layperson-toolbar';
  toolbar.innerHTML = `
    <span class="badge badge-category">🏡 單篇衛教單張閱讀模式</span>
    <a href="${escapeHtml(window.location.pathname)}" class="btn btn-outline btn-sm">
      <i data-lucide="layout-grid" aria-hidden="true"></i>
      <span>瀏覽完整實證資料庫</span>
    </a>
  `;

  const card = document.createElement('article');
  card.className = 'bento-card';
  card.innerHTML = `
    <div class="card-top-bar">
      <div class="card-meta-badges">
        ${cleanQuarter ? `<span class="badge badge-quarter">${escapeHtml(cleanQuarter)}</span>` : ''}
      </div>
    </div>
    <div class="card-title-block">
      <h2 class="card-title">${escapeHtml(item['論文標題'] || '衛教單張')}</h2>
      ${item['期刊與發表時間'] ? `<p class="card-journal"><i data-lucide="book-marked" aria-hidden="true"></i><span>${escapeHtml(item['期刊與發表時間'])}</span></p>` : ''}
    </div>
    <div class="track-content">${trackBHtml}</div>
    <div class="card-actions">
      <button type="button" class="btn btn-tiffany copy-handout-btn">
        <i data-lucide="copy" aria-hidden="true"></i>
        <span>📋 一鍵複製衛教文案</span>
      </button>
      ${pubmedUrl ? `<a href="${escapeHtml(pubmedUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline"><i data-lucide="external-link" aria-hidden="true"></i><span>閱讀原文</span></a>` : ''}
    </div>
  `;

  card.querySelectorAll('.habit-checkbox').forEach((cb) => {
    cb.addEventListener('change', (e) => {
      state.habitChecks[e.target.dataset.habitKey] = e.target.checked;
      saveHabitChecks();
    });
  });

  const copyBtn = card.querySelector('.copy-handout-btn');
  copyBtn.addEventListener('click', async () => {
    const labelEl = copyBtn.querySelector('span');
    const title = item['論文標題'] || '精神科職能治療衛教單張';
    const handout = (item['軌道B_史考特白話衛教版'] || '').trim();
    try {
      await navigator.clipboard.writeText(`【${title}】\n\n${handout}`);
      labelEl.textContent = '✅ 已複製衛教文案！';
      setTimeout(() => { labelEl.textContent = '📋 一鍵複製衛教文案'; }, 2000);
    } catch {
      labelEl.textContent = '複製失敗';
    }
  });

  dom.evidenceGrid.appendChild(toolbar);
  dom.evidenceGrid.appendChild(card);
  refreshIcons();
}

function renderQrInto(container, text, size = 200) {
  container.innerHTML = '';

  if (typeof window.QRCode !== 'function') {
    container.innerHTML =
      '<p style="color:#657772;font-size:0.8rem;padding:8px;">QR Code 元件載入中或離線。</p>';
    return;
  }

  try {
    new window.QRCode(container, {
      text,
      width: size,
      height: size,
      colorDark: '#1D2926',
      colorLight: '#FFFFFF',
      correctLevel: window.QRCode.CorrectLevel.M,
    });
  } catch (err) {
    console.warn('QR Code 產生失敗，改用精簡容量：', err);
    new window.QRCode(container, {
      text: text.slice(0, 120),
      width: size,
      height: size,
      colorDark: '#1D2926',
      colorLight: '#FFFFFF',
      correctLevel: window.QRCode.CorrectLevel.L,
    });
  }
}

async function handleModalDownload() {
  if (state.qrContext.mode === 'poster') {
    if (typeof window.html2canvas !== 'function') {
      alert('圖卡匯出元件載入中，請稍候再試。');
      return;
    }
    const originalText = dom.qrDownloadLabel.textContent;
    dom.qrDownloadLabel.textContent = '正在產生圖卡…';
    dom.qrDownloadBtn.disabled = true;
    try {
      const canvas = await window.html2canvas(dom.handoutPosterCard, {
        scale: 2,
        backgroundColor: null,
        useCORS: true,
      });
      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = `OT-一分鐘衛教圖卡-${Date.now()}.png`;
      link.click();
    } finally {
      dom.qrDownloadLabel.textContent = originalText;
      dom.qrDownloadBtn.disabled = false;
    }
    return;
  }

  const canvas = dom.qrCodeContainer.querySelector('canvas');
  const img = dom.qrCodeContainer.querySelector('img');
  let dataUrl = '';
  if (canvas) {
    dataUrl = canvas.toDataURL('image/png');
  } else if (img && img.src) {
    dataUrl = img.src;
  }
  if (!dataUrl) return;

  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `OT-QR-${Date.now()}.png`;
  link.click();
}

/**
- Safari 尚不支援 <dialog closedby="any"> 時的漸進增強 Light-Dismiss 備援
 */
function initDialogLightDismissFallback() {
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const isOutside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    document.querySelectorAll('dialog[closedby="any"]').forEach((dialog) => {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = isOutside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutside(e, dialog)) {
          dialog.close();
        }
      });
    });
  }
}

/* ==========================================================================
12. 工具函式
   ========================================================================== */
function resolvePubMedUrl(raw) {
  if (!raw) return '';
  const trimmed = String(raw).trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const pmidMatch = trimmed.match(/\b(\d{5,10})\b/);
  if (pmidMatch) {
    return `https://pubmed.ncbi.nlm.nih.gov/${pmidMatch[1]}/`;
  }
  return '';
}

function sanitizeUrl(raw) {
  if (!raw) return '';
  const trimmed = String(raw).trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : '';
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hashKey(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h).toString(36);
}

function formatTaiwanDate(dateStr) {
  if (!dateStr) return '';
  const raw = String(dateStr).trim();
  if (!raw) return '';

  // 若為 YYYY-MM-DD 格式直接回傳
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return raw.replace(/T.*$/, '');
  }

  // 轉換為台灣時區 (Asia/Taipei) YYYY-MM-DD
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(parsed);

  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return y && m && d ? `${y}-${m}-${d}` : raw.replace(/T.*$/, '');
}

function formatTime(ts) {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function loadHabitChecks() {
  try {
    return JSON.parse(localStorage.getItem(HABIT_STATE_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveHabitChecks() {
  try {
    localStorage.setItem(HABIT_STATE_KEY, JSON.stringify(state.habitChecks));
  } catch {
    // 忽略儲存錯誤
  }
}

function refreshIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}
