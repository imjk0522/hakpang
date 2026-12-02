/**
 * UI Rendering & Event Handling for Hakpang (학팡)
 */
(function () {
  'use strict';

  const Store = window.HakpangStore;
  const Seed = window.HakpangSeed;

  const ui = {
    authTab: 'login', // 'login' | 'signup' | 'teacher'
    authError: '',
    studentView: 'store', // 'store' | 'hof' | 'request' | 'mypage'
    teacherView: 'stickers', // 'stickers' | 'products' | 'events' | 'students' | 'orders' | 'export'
    teacherPreviewStore: false,
    searchQuery: '',
    selectedCategory: 'all',
    onlyAffordable: false,
    sortBy: 'popular',
    selectedStudentIds: new Set(),
    editingProductId: null,
    productFormEmoji: '🎁',
    productFormImageData: '',
    prefillRequestItem: null,
    modal: null, // null | { type: 'cart' | 'buyNow' | 'receipt' | 'bulkStudents' | 'resetPw' | 'salePrice', data?: any }
    selectedCartCouponId: '',
  };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 2800);
  }

  function formatTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(
      d.getMinutes()
    ).padStart(2, '0')}`;
  }

  function logoHtml() {
    return `
      <span class="hakpang-logo">
        <span class="hakpang-wordmark">
          <span class="c-hak">학</span><span class="c-pang">팡</span><span class="c-bang">!</span>
        </span>
        <span class="rocket-pill">🚀 로켓적립</span>
      </span>
    `;
  }

  // =========================================================================
  // Auth Screen
  // =========================================================================
  function renderAuthScreen() {
    const db = Store.getDb();
    return `
      <div class="auth-screen">
        <div class="auth-hero-top">
          ${logoHtml()}
          <p class="auth-subtitle">${esc(db.className)} · 칭찬 스티커로 쇼핑하는 우리 반 마켓!</p>
        </div>

        <div class="auth-card">
          <div class="auth-tabs">
            <button class="auth-tab-btn ${ui.authTab === 'login' ? 'active' : ''}" data-auth-tab="login">
              🎒 학생 로그인
            </button>
            <button class="auth-tab-btn ${ui.authTab === 'signup' ? 'active' : ''}" data-auth-tab="signup">
              ✨ 회원가입
            </button>
            <button class="auth-tab-btn teacher-tab ${ui.authTab === 'teacher' ? 'active' : ''}" data-auth-tab="teacher">
              👩‍🏫 선생님
            </button>
          </div>

          <div class="auth-body">
            ${ui.authError ? `<div class="auth-error">⚠️ ${esc(ui.authError)}</div>` : ''}

            ${
              ui.authTab === 'login'
                ? `
              <form id="login-form">
                <div class="field-group">
                  <label class="field-label" for="login-name">이름</label>
                  <input class="field-input" id="login-name" name="name" type="text" placeholder="예: 김민준 (또는 선생님)" autocomplete="username" required />
                </div>
                <div class="field-group">
                  <label class="field-label" for="login-pw">비밀번호</label>
                  <input class="field-input" id="login-pw" name="password" type="password" placeholder="비밀번호를 입력하세요" autocomplete="current-password" required />
                </div>
                <button class="btn btn-primary btn-lg" style="width:100%;" type="submit">
                  🚀 학팡 입장하기
                </button>
              </form>
              <div class="auth-helper-box">
                <strong>💡 체험용 계정으로 바로 둘러보기 (클릭 시 자동 입력)</strong>
                <div class="demo-chip-row">
                  <button type="button" class="demo-chip" data-demo-login="이서윤|1234">👧 이서윤 (스티커 46개)</button>
                  <button type="button" class="demo-chip" data-demo-login="김민준|1234">👦 김민준 (스티커 34개)</button>
                  <button type="button" class="demo-chip" data-demo-login="선생님|0000">👩‍🏫 선생님 (비번 0000)</button>
                </div>
              </div>
            `
                : ui.authTab === 'signup'
                ? `
              <form id="signup-form">
                <div class="field-group">
                  <label class="field-label" for="su-name">이름</label>
                  <input class="field-input" id="su-name" name="name" type="text" placeholder="내 진짜 이름을 적어요 (예: 홍길동)" required />
                </div>
                <div class="field-group">
                  <label class="field-label" for="su-num">학번</label>
                  <input class="field-input" id="su-num" name="studentNumber" type="text" placeholder="예: 40107 (4학년 1반 7번)" required />
                </div>
                <div class="field-group">
                  <label class="field-label" for="su-nick">별명 (명예의 전당에 나와요!)</label>
                  <input class="field-input" id="su-nick" name="nickname" type="text" placeholder="예: 날아라거북이" required />
                </div>
                <div class="field-group">
                  <label class="field-label" for="su-pw">비밀번호</label>
                  <input class="field-input" id="su-pw" name="password" type="password" placeholder="기억하기 쉬운 숫자나 글자" required />
                </div>
                <button class="btn btn-green btn-lg" style="width:100%;" type="submit">
                  ✨ 가입하고 학팡 시작하기
                </button>
              </form>
              <div class="auth-helper-box" style="text-align:center;">
                🎁 처음 회원가입하면 <strong>스티커 15개(15 포인트)</strong>를 환영 선물로 바로 드려요!
              </div>
            `
                : `
              <form id="teacher-login-form">
                <div class="field-group">
                  <label class="field-label" for="teacher-pw">선생님 비밀번호 (기본: 0000)</label>
                  <input class="field-input" id="teacher-pw" name="password" type="password" inputmode="numeric" placeholder="0000 입력" required />
                </div>
                <button class="btn btn-red btn-lg" style="width:100%;" type="submit">
                  👩‍🏫 선생님 관리실 들어가기
                </button>
              </form>
              <div class="auth-helper-box">
                선생님 모드에서는 학생 스티커 적립, 상품 입고(1~50개), 쿠폰·이벤트 일괄 지급, 엑셀 다운로드를 사용할 수 있어요!
              </div>
            `
            }
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // Header (Student & Teacher Preview)
  // =========================================================================
  function renderHeader() {
    const db = Store.getDb();
    const session = Store.getSession();
    const student = Store.getCurrentStudent();
    const isTeacherMode = Store.isTeacher();
    const cartCount = session && session.cart ? session.cart.reduce((s, c) => s + c.qty, 0) : 0;

    return `
      <div class="top-strip">
        <div class="top-strip-inner">
          <span>🏫 <strong>${esc(db.className)}</strong> · 초등학생을 위한 즐거운 학급 마켓</span>
          <span>
            ${
              isTeacherMode
                ? `👩‍🏫 <strong>선생님 접속 중</strong> ${
                    ui.teacherPreviewStore
                      ? `<button class="btn btn-sm btn-primary" style="margin-left:8px;" data-action="exit-preview">← 선생님 관리실로 돌아가기</button>`
                      : `<button class="btn btn-sm btn-outline" style="margin-left:8px;" data-action="enter-preview">👀 학생 상점 미리보기</button>`
                  }`
                : `🎒 <strong>${esc(student.name)}</strong> (${esc(student.nickname)} · 학번 ${esc(student.studentNumber)})`
            }
            <button class="btn btn-sm btn-outline" style="margin-left:8px;" data-action="logout">로그아웃</button>
          </span>
        </div>
      </div>

      <header class="main-header">
        <div class="header-inner">
          <button data-action="go-home" title="학팡 홈으로">${logoHtml()}</button>

          ${
            !isTeacherMode || ui.teacherPreviewStore
              ? `
            <form class="header-search-wrap" id="search-form">
              <input type="text" id="search-input" value="${esc(ui.searchQuery)}" placeholder="어떤 과자나 선물을 찾고 있나요?" />
              <button type="submit" class="header-search-btn">검색</button>
            </form>

            <div class="header-actions">
              ${
                student
                  ? `<div class="sticker-wallet-pill">⭐ 내 스티커 <span>${student.stickers}</span>개</div>`
                  : `<div class="sticker-wallet-pill">👀 선생님 미리보기</div>`
              }
              <button class="nav-action-btn ${ui.studentView === 'store' ? 'active' : ''}" data-student-view="store">
                🏪 상점
              </button>
              <button class="nav-action-btn ${ui.studentView === 'hof' ? 'active' : ''}" data-student-view="hof">
                🏆 명예의 전당
              </button>
              <button class="nav-action-btn ${ui.studentView === 'request' ? 'active' : ''}" data-student-view="request">
                🙋 상품 신청
              </button>
              ${
                student
                  ? `
                <button class="nav-action-btn ${ui.studentView === 'mypage' ? 'active' : ''}" data-student-view="mypage">
                  📦 내 정보
                </button>
                <button class="nav-action-btn" data-action="open-cart">
                  🛒 장바구니 <span class="cart-badge">${cartCount}</span>
                </button>
              `
                  : ''
              }
            </div>
          `
              : `
            <div style="flex:1; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px;">
              <span style="font-size:18px; font-weight:900; color:var(--cp-blue-dark);">👩‍🏫 선생님 학급 경영 센터</span>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button class="btn btn-green" data-action="export-all-xlsx">📥 전체 엑셀(.xlsx) 받기</button>
                <button class="btn btn-soft-blue" data-action="enter-preview">👀 학생 상점 미리보기</button>
              </div>
            </div>
          `
          }
        </div>
      </header>
    `;
  }

  // =========================================================================
  // Student Views
  // =========================================================================
  function renderStudentStore() {
    const db = Store.getDb();
    const student = Store.getCurrentStudent();
    const myStickers = student ? student.stickers : 999;

    const eventsHtml = db.events.length
      ? `<div class="event-banner-strip">
          ${db.events
            .slice(0, 3)
            .map(
              (ev) => `
            <div class="event-banner theme-${esc(ev.colorTheme || 'blue')}">
              <span class="event-badge">${esc(ev.badgeText || '공지')}</span>
              <h3>${esc(ev.title)}</h3>
              <p>${esc(ev.message)}</p>
            </div>
          `
            )
            .join('')}
        </div>`
      : '';

    const categoriesHtml = `
      <div class="category-strip">
        ${Seed.CATEGORIES.map(
          (cat) => `
          <button class="category-pill ${ui.selectedCategory === cat.id ? 'active' : ''}" data-cat="${cat.id}">
            <span>${cat.icon}</span>
            <span>${esc(cat.name)}</span>
          </button>
        `
        ).join('')}
      </div>
    `;

    // Filter & sort products
    const q = ui.searchQuery.trim().toLowerCase();
    let list = db.products.filter((p) => {
      if (ui.selectedCategory !== 'all' && p.category !== ui.selectedCategory) return false;
      if (q && !p.name.toLowerCase().includes(q) && !(p.description || '').toLowerCase().includes(q)) return false;
      if (ui.onlyAffordable && student && Store.getEffectivePrice(p) > myStickers) return false;
      return true;
    });

    list.sort((a, b) => {
      if (ui.sortBy === 'price-asc') return Store.getEffectivePrice(a) - Store.getEffectivePrice(b);
      if (ui.sortBy === 'price-desc') return Store.getEffectivePrice(b) - Store.getEffectivePrice(a);
      if (ui.sortBy === 'sale') {
        const aSale = a.salePrice ? 1 : 0;
        const bSale = b.salePrice ? 1 : 0;
        return bSale - aSale || (b.soldCount || 0) - (a.soldCount || 0);
      }
      return (b.soldCount || 0) - (a.soldCount || 0);
    });

    const catMap = Object.fromEntries(Seed.CATEGORIES.map((c) => [c.id, c.name]));

    const toolbarHtml = `
      <div class="filter-toolbar">
        <div style="display:flex; align-items:center; gap:14px; flex-wrap:wrap;">
          <strong>총 ${list.length}개의 물건</strong>
          ${
            student
              ? `
            <label class="affordable-toggle">
              <input type="checkbox" id="toggle-affordable" ${ui.onlyAffordable ? 'checked' : ''} />
              ✨ 지금 내 스티커(${myStickers}개)로 살 수 있는 것만 보기
            </label>
          `
              : ''
          }
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <label for="sort-select" style="font-weight:700; font-size:14px;">정렬:</label>
          <select id="sort-select" class="field-select" style="width:auto; padding:8px 12px; font-size:14px;">
            <option value="popular" ${ui.sortBy === 'popular' ? 'selected' : ''}>🔥 친구들이 많이 산 순</option>
            <option value="sale" ${ui.sortBy === 'sale' ? 'selected' : ''}>🏷️ 할인 상품 먼저</option>
            <option value="price-asc" ${ui.sortBy === 'price-asc' ? 'selected' : ''}>⭐ 스티커 적은 순</option>
            <option value="price-desc" ${ui.sortBy === 'price-desc' ? 'selected' : ''}>👑 스티커 많은 순</option>
          </select>
        </div>
      </div>
    `;

    const gridHtml = list.length
      ? `<div class="product-grid">
          ${list
            .map((p) => {
              const effPrice = Store.getEffectivePrice(p);
              const isSale = p.salePrice && p.salePrice < p.price;
              const discountPct = isSale ? Math.round(((p.price - effPrice) / p.price) * 100) : 0;
              const isOut = p.stock <= 0;
              const canAfford = student ? student.stickers >= effPrice : true;

              return `
                <article class="product-card ${isOut ? 'sold-out' : ''}">
                  <div>
                    <div class="product-badges">
                      <span class="badge-cat">${esc(catMap[p.category] || '기타')}</span>
                      ${
                        isSale
                          ? `<span class="badge-sale">🔥 ${discountPct}% 로켓특가</span>`
                          : p.isRocket
                          ? `<span class="rocket-pill" style="font-size:11px; padding:3px 8px;">🚀 교실로켓</span>`
                          : `<span></span>`
                      }
                    </div>
                    <div class="product-thumb">
                      ${
                        p.imageData
                          ? `<img src="${esc(p.imageData)}" alt="${esc(p.name)}" />`
                          : `<span>${esc(p.emoji || '🎁')}</span>`
                      }
                    </div>
                    <h3 class="product-title">${esc(p.name)}</h3>
                    <p class="product-desc">${esc(p.description || '선생님이 준비한 우리 반 특별 선물!')}</p>
                  </div>

                  <div>
                    <div class="product-price-row">
                      ${isSale ? `<span class="price-old">⭐ ${p.price}개</span>` : ''}
                      <span class="price-now">⭐ 스티커 ${effPrice}개</span>
                    </div>
                    <div class="product-meta-row">
                      <span class="stock-text ${isOut ? 'out' : p.stock <= 3 ? 'low' : ''}">
                        ${isOut ? '❌ 다 팔렸어요 (품절)' : `남은 개수: ${p.stock}개`}
                      </span>
                      ${
                        student && !isOut
                          ? canAfford
                            ? `<span class="can-buy-tag">바로 살 수 있어요!</span>`
                            : `<span class="cannot-buy-tag">${effPrice - student.stickers}개 더 필요</span>`
                          : ''
                      }
                    </div>

                    ${
                      student
                        ? `
                      <div class="product-card-actions">
                        <button class="btn btn-soft-blue" data-add-cart="${p.id}" ${isOut ? 'disabled' : ''}>
                          🛒 담기
                        </button>
                        <button class="btn btn-primary" data-buy-now="${p.id}" ${isOut ? 'disabled' : ''}>
                          ⚡ 바로 사기
                        </button>
                      </div>
                    `
                        : `<div style="text-align:center; font-size:13px; color:var(--text-muted); padding:8px; background:#f8fafc; border-radius:8px;">선생님 미리보기 화면입니다</div>`
                    }
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>`
      : `
        <div class="panel-card" style="text-align:center; padding:48px 20px;">
          <div style="font-size:52px; margin-bottom:10px;">🔍</div>
          <h3 style="margin:0 0 8px; font-size:22px;">찾는 물건이 아직 없어요!</h3>
          <p style="color:var(--text-sub); margin-bottom:16px;">다른 이름으로 검색하거나 선생님께 갖고 싶은 물건을 신청해 보세요.</p>
          <button class="btn btn-primary" data-student-view="request">🙋 갖고 싶은 물건 신청하러 가기</button>
        </div>
      `;

    return `
      ${eventsHtml}
      ${categoriesHtml}
      ${toolbarHtml}
      ${gridHtml}
    `;
  }

  function renderHallOfFame() {
    const hof = Store.getHallOfFame();
    const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];

    function renderBoard(title, subtitle, icon, colorClass, items, unitLabel) {
      return `
        <div class="hof-card">
          <div class="hof-card-head">
            <div class="hof-icon ${colorClass}">${icon}</div>
            <div>
              <h3 class="hof-title">${title}</h3>
              <p class="hof-subtitle">${subtitle}</p>
            </div>
          </div>
          <div class="hof-rank-list">
            ${
              items.length
                ? items
                    .map(
                      (stu, i) => `
                  <div class="hof-rank-item ${i === 0 ? 'rank-1' : ''}">
                    <div class="hof-rank-left">
                      <span class="hof-medal">${medals[i] || i + 1}</span>
                      <div>
                        <div class="hof-name">${esc(stu.name)}</div>
                        <div class="hof-nick">별명: ${esc(stu.nickname)} (${esc(stu.studentNumber)})</div>
                      </div>
                    </div>
                    <div class="hof-score">${stu.score}${unitLabel}</div>
                  </div>
                `
                    )
                    .join('')
                : `<p style="color:var(--text-muted); text-align:center;">아직 등록된 친구가 없어요.</p>`
            }
          </div>
        </div>
      `;
    }

    return `
      <div class="section-header-big">
        <h2>🏆 우리 반 학팡 명예의 전당</h2>
        <span class="rocket-pill" style="font-size:15px; padding:7px 14px;">기준 월: ${esc(hof.monthKey)}</span>
      </div>

      <div class="hof-grid">
        ${renderBoard(
          '이달의 스티커왕',
          '이번 달에 칭찬 스티커를 가장 많이 받은 친구!',
          '👑',
          'gold',
          hof.monthlyTop,
          '개'
        )}
        ${renderBoard(
          '누적 스티커왕',
          '지금까지 스티커를 제일 많이 모은 성실왕!',
          '🌟',
          'blue',
          hof.totalTop,
          '개'
        )}
        ${renderBoard(
          '학팡 소비왕',
          '학팡 상점에서 스티커를 알차게 가장 많이 쓴 친구!',
          '🛍️',
          'pink',
          hof.spendingTop,
          '개 사용'
        )}
      </div>

      <div class="panel-card" style="background:linear-gradient(135deg, #f0f7ff, #fffdf4);">
        <h3 class="panel-title">💡 나도 명예의 전당에 오르려면?</h3>
        <p style="margin:0; font-size:16px; color:var(--text-sub);">
          수업 시간에 열심히 발표하고, 친구를 도와주고, 과제를 성실히 해내면 선생님이 칭찬 스티커를 주셔요!
          모은 스티커를 쓰더라도 <strong>'누적 스티커왕'</strong>과 <strong>'이달의 스티커왕'</strong> 점수는 줄어들지 않으니 마음껏 쇼핑해도 괜찮아요! 🎉
        </p>
      </div>
    `;
  }

  function renderStudentRequestView() {
    const db = Store.getDb();
    const student = Store.getCurrentStudent();
    const statusLabel = {
      pending: '검토 중',
      planned: '입고 예정!',
      added: '입고 완료!',
      rejected: '다음 기회에',
    };

    return `
      <div class="section-header-big">
        <h2>🙋 갖고 싶은 물건 신청하기</h2>
      </div>

      <div class="two-col-grid">
        <div class="panel-card">
          <h3 class="panel-title">📝 선생님께 상품 신청서 쓰기</h3>
          ${
            student
              ? `
            <form id="product-request-form">
              <div class="field-group">
                <label class="field-label" for="req-name">어떤 물건이 들어왔으면 좋겠나요?</label>
                <input class="field-input" id="req-name" name="itemName" type="text" placeholder="예: 포켓몬 스티커, 1시간 자유시간권" required />
              </div>
              <div class="field-group">
                <label class="field-label" for="req-price">스티커 몇 개 정도면 적당할까요? (1~50개, 선택)</label>
                <input class="field-input" id="req-price" name="suggestedPrice" type="number" min="1" max="50" placeholder="예: 15" />
              </div>
              <div class="field-group">
                <label class="field-label" for="req-reason">왜 이 물건이 필요하거나 좋을까요? (이유)</label>
                <textarea class="field-textarea" id="req-reason" name="reason" placeholder="선생님이 고개 끄덕일 수 있도록 이유를 자세히 적어보세요!" required></textarea>
              </div>
              <button class="btn btn-primary btn-lg" style="width:100%;" type="submit">
                ✉️ 선생님께 신청 보내기
              </button>
            </form>
          `
              : `<p style="color:var(--text-sub);">학생으로 로그인하면 직접 신청서를 보낼 수 있어요.</p>`
          }
        </div>

        <div class="panel-card">
          <h3 class="panel-title">📋 우리 반 친구들의 신청 목록 (${db.requests.length}건)</h3>
          ${
            db.requests.length
              ? db.requests
                  .map(
                    (r) => `
                  <div style="padding:14px; border:1px solid var(--border); border-radius:12px; margin-bottom:10px; background:#fafcff;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
                      <strong style="font-size:17px;">${esc(r.itemName)}</strong>
                      <span class="status-pill ${esc(r.status)}">${statusLabel[r.status] || r.status}</span>
                    </div>
                    <div style="font-size:13px; color:var(--text-muted); margin-bottom:6px;">
                      신청자: ${esc(r.studentName)} (${esc(r.studentNumber)}) · ${formatTime(r.createdAt)}
                      ${r.suggestedPrice ? ` · 희망가격 ⭐${r.suggestedPrice}개` : ''}
                    </div>
                    <div style="font-size:15px; color:var(--text-main); margin-bottom:6px;">"${esc(r.reason)}"</div>
                    ${
                      r.teacherReply
                        ? `<div style="padding:8px 10px; border-radius:8px; background:var(--cp-blue-soft); color:var(--cp-blue-dark); font-size:14px; font-weight:700;">
                            👩‍🏫 선생님 답변: ${esc(r.teacherReply)}
                          </div>`
                        : ''
                    }
                  </div>
                `
                  )
                  .join('')
              : `<p style="color:var(--text-muted);">아직 신청된 물건이 없어요. 첫 번째로 신청해 보세요!</p>`
          }
        </div>
      </div>
    `;
  }

  function renderStudentMyPage() {
    const db = Store.getDb();
    const student = Store.getCurrentStudent();
    if (!student) return '';
    const monthKey = Seed.currentMonthKey();
    const myCoupons = Store.getAvailableCouponsForStudent(student.id);
    const myOrders = db.orders.filter((o) => o.studentId === student.id);
    const myLogs = db.stickerLogs.filter((l) => l.studentId === student.id);

    return `
      <div class="section-header-big">
        <h2>📦 ${esc(student.name)} (${esc(student.nickname)})의 내 학팡</h2>
      </div>

      <div class="stats-row">
        <div class="stat-box">
          <div class="stat-label">현재 쓸 수 있는 스티커</div>
          <div class="stat-value">⭐ ${student.stickers}개</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">이달(${monthKey}) 모은 스티커</div>
          <div class="stat-value" style="color:var(--cp-orange);">${(student.monthlyEarned && student.monthlyEarned[monthKey]) || 0}개</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">지금까지 모은 전체 스티커</div>
          <div class="stat-value" style="color:var(--cp-green);">${student.totalEarned}개</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">지금까지 쓴 스티커</div>
          <div class="stat-value" style="color:var(--cp-red);">${student.totalSpent}개</div>
        </div>
      </div>

      <div class="two-col-grid">
        <div class="panel-card">
          <h3 class="panel-title">🎫 내가 가진 할인 쿠폰 (${myCoupons.length}장)</h3>
          ${
            myCoupons.length
              ? myCoupons
                  .map(
                    (c) => `
                  <div class="coupon-card">
                    <div>
                      <div style="font-size:17px; font-weight:900;">${esc(c.name)}</div>
                      <div style="font-size:14px; color:var(--text-sub);">${esc(c.description)}</div>
                      <div style="font-size:12px; color:var(--text-muted); margin-top:4px;">적용 대상: ${esc(c.targetName)}</div>
                    </div>
                    <div class="coupon-value">
                      ${c.discountType === 'percent' ? `${c.discountValue}%` : `-${c.discountValue}⭐`}
                    </div>
                  </div>
                `
                  )
                  .join('')
              : `<p style="color:var(--text-muted);">지금 사용할 수 있는 쿠폰이 없어요.</p>`
          }
        </div>

        <div class="panel-card">
          <h3 class="panel-title">🛍️ 내가 산 물건 (${myOrders.length}건)</h3>
          ${
            myOrders.length
              ? myOrders
                  .map(
                    (o) => `
                  <div style="padding:12px; border:1px solid var(--border); border-radius:12px; margin-bottom:10px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                      <strong>${o.items.map((i) => `${esc(i.emoji)} ${esc(i.name)} (${i.qty}개)`).join(', ')}</strong>
                      <span class="status-pill ${o.delivered ? 'done' : 'pending'}">
                        ${o.delivered ? '✅ 선생님께 받음' : '📦 전달 기다리는 중'}
                      </span>
                    </div>
                    <div style="font-size:13px; color:var(--text-sub); margin-top:6px;">
                      낸 스티커: <strong>${o.totalPaid}개</strong>
                      ${o.discountAmount > 0 ? ` (쿠폰 ${o.discountAmount}개 할인!)` : ''}
                      · ${formatTime(o.createdAt)}
                    </div>
                  </div>
                `
                  )
                  .join('')
              : `<p style="color:var(--text-muted);">아직 구매한 물건이 없어요. 상점에서 골라보세요!</p>`
          }
        </div>
      </div>

      <div class="panel-card">
        <h3 class="panel-title">⭐ 내 스티커 적립 기록</h3>
        ${
          myLogs.length
            ? `<div class="table-wrap">
                <table class="data-table">
                  <thead><tr><th>날짜</th><th>받은 스티커</th><th>칭찬 이유</th></tr></thead>
                  <tbody>
                    ${myLogs
                      .slice(0, 20)
                      .map(
                        (l) => `
                      <tr>
                        <td>${formatTime(l.createdAt)}</td>
                        <td><strong style="color:${l.amount >= 0 ? 'var(--cp-blue)' : 'var(--cp-red)'};">${
                          l.amount >= 0 ? `+${l.amount}` : l.amount
                        }개</strong></td>
                        <td>${esc(l.reason)}</td>
                      </tr>
                    `
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>`
            : `<p style="color:var(--text-muted);">아직 스티커 기록이 없어요.</p>`
        }
      </div>
    `;
  }

  // =========================================================================
  // Teacher Views
  // =========================================================================
  function renderTeacherDashboard() {
    const db = Store.getDb();
    const pendingOrdersCount = db.orders.filter((o) => !o.delivered).length;
    const pendingRequestsCount = db.requests.filter((r) => r.status === 'pending').length;

    const tabsHtml = `
      <div class="teacher-tabs">
        <button class="teacher-tab-btn ${ui.teacherView === 'stickers' ? 'active' : ''}" data-teacher-view="stickers">
          ⭐ 스티커 적립
        </button>
        <button class="teacher-tab-btn ${ui.teacherView === 'products' ? 'active' : ''}" data-teacher-view="products">
          🎁 상품 입고·할인 (${db.products.length})
        </button>
        <button class="teacher-tab-btn ${ui.teacherView === 'events' ? 'active' : ''}" data-teacher-view="events">
          🎫 쿠폰·이벤트 (${db.coupons.length})
        </button>
        <button class="teacher-tab-btn ${ui.teacherView === 'students' ? 'active' : ''}" data-teacher-view="students">
          👩‍🎓 학생 관리 (${db.students.length})
        </button>
        <button class="teacher-tab-btn ${ui.teacherView === 'orders' ? 'active' : ''}" data-teacher-view="orders">
          📦 전달(${pendingOrdersCount}) · 신청(${pendingRequestsCount})
        </button>
        <button class="teacher-tab-btn ${ui.teacherView === 'export' ? 'active' : ''}" data-teacher-view="export">
          📊 엑셀 다운로드·설정
        </button>
      </div>
    `;

    let bodyHtml = '';
    if (ui.teacherView === 'stickers') bodyHtml = renderTeacherStickers();
    else if (ui.teacherView === 'products') bodyHtml = renderTeacherProducts();
    else if (ui.teacherView === 'events') bodyHtml = renderTeacherEvents();
    else if (ui.teacherView === 'students') bodyHtml = renderTeacherStudents();
    else if (ui.teacherView === 'orders') bodyHtml = renderTeacherOrdersAndRequests();
    else if (ui.teacherView === 'export') bodyHtml = renderTeacherExportAndSettings();

    return `
      ${tabsHtml}
      ${bodyHtml}
    `;
  }

  function renderTeacherStickers() {
    const db = Store.getDb();
    const students = db.students
      .slice()
      .sort((a, b) => String(a.studentNumber).localeCompare(String(b.studentNumber), 'ko'));

    return `
      <div class="two-col-grid">
        <div class="panel-card">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
            <h3 class="panel-title" style="margin:0;">1️⃣ 스티커 줄 학생 선택 (${ui.selectedStudentIds.size}명 선택됨)</h3>
            <div style="display:flex; gap:6px;">
              <button class="btn btn-sm btn-soft-blue" data-action="select-all-students">전체 선택</button>
              <button class="btn btn-sm btn-outline" data-action="clear-all-students">선택 해제</button>
            </div>
          </div>

          ${
            students.length
              ? `<div class="student-select-grid">
                  ${students
                    .map((s) => {
                      const selected = ui.selectedStudentIds.has(s.id);
                      return `
                        <button type="button" class="student-pick-card ${selected ? 'selected' : ''}" data-pick-student="${s.id}">
                          <div style="display:flex; justify-content:space-between; align-items:center;">
                            <strong style="font-size:16px;">${esc(s.name)}</strong>
                            <span style="font-weight:900; color:var(--cp-orange);">⭐ ${s.stickers}</span>
                          </div>
                          <div style="font-size:12px; color:var(--text-sub); margin-top:2px;">
                            ${esc(s.studentNumber)} · ${esc(s.nickname)}
                          </div>
                        </button>
                      `;
                    })
                    .join('')}
                </div>`
              : `<p style="color:var(--text-muted);">등록된 학생이 없어요. [학생 관리] 탭에서 학생을 먼저 추가해 주세요!</p>`
          }
        </div>

        <div class="panel-card">
          <h3 class="panel-title">2️⃣ 칭찬 이유 & 스티커 적립</h3>
          <div class="field-group">
            <label class="field-label" for="sticker-reason">칭찬 / 적립 이유</label>
            <input class="field-input" id="sticker-reason" type="text" placeholder="예: 발표를 아주 잘했어요!" value="수업 태도 칭찬" />
          </div>
          <div class="quick-chip-row">
            ${['수업 집중 최고', '발표 잘함', '숙제 성실 완료', '친구 도와줌', '교실 청소 모범', '아침 독서 열심히']
              .map((txt) => `<button type="button" class="quick-chip" data-reason-chip="${esc(txt)}">${esc(txt)}</button>`)
              .join('')}
          </div>

          <div class="field-label" style="margin-bottom:8px;">빠른 적립 버튼 (클릭 즉시 적립!)</div>
          <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-bottom:14px;">
            <button type="button" class="btn btn-primary" data-award-amount="1">+1개 ⭐</button>
            <button type="button" class="btn btn-primary" data-award-amount="2">+2개 ⭐</button>
            <button type="button" class="btn btn-primary" data-award-amount="3">+3개 ⭐</button>
            <button type="button" class="btn btn-green" data-award-amount="5">+5개 🌟</button>
            <button type="button" class="btn btn-orange" data-award-amount="10">+10개 👑</button>
            <button type="button" class="btn btn-danger-soft" data-award-amount="-1">-1개 (차감)</button>
          </div>

          <form id="custom-award-form" style="display:flex; gap:8px;">
            <input class="field-input" name="amount" type="number" placeholder="직접 입력 (예: 7)" required />
            <button class="btn btn-outline" type="submit" style="white-space:nowrap;">적립하기</button>
          </form>
        </div>
      </div>

      <div class="panel-card">
        <h3 class="panel-title">📜 최근 스티커 적립 내역</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>시간</th><th>학번</th><th>이름</th><th>개수</th><th>사유</th></tr></thead>
            <tbody>
              ${
                db.stickerLogs.length
                  ? db.stickerLogs
                      .slice(0, 15)
                      .map(
                        (l) => `
                    <tr>
                      <td>${formatTime(l.createdAt)}</td>
                      <td>${esc(l.studentNumber)}</td>
                      <td><strong>${esc(l.studentName)}</strong></td>
                      <td><strong style="color:${l.amount >= 0 ? 'var(--cp-blue)' : 'var(--cp-red)'};">${
                          l.amount >= 0 ? `+${l.amount}` : l.amount
                        }개</strong></td>
                      <td>${esc(l.reason)}</td>
                    </tr>
                  `
                      )
                      .join('')
                  : `<tr><td colspan="5" style="text-align:center; color:var(--text-muted);">아직 기록이 없어요.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderTeacherProducts() {
    const db = Store.getDb();
    const editing = ui.editingProductId ? db.products.find((p) => p.id === ui.editingProductId) : null;
    const prefill = ui.prefillRequestItem;

    const formTitle = editing ? `✏️ 상품 수정: ${editing.name}` : '➕ 새 상품 입고하기 (가격: 스티커 1~50개)';
    const initName = editing ? editing.name : prefill ? prefill.itemName : '';
    const initCat = editing ? editing.category : 'snack';
    const initPrice = editing ? editing.price : prefill && prefill.suggestedPrice ? prefill.suggestedPrice : 10;
    const initSale = editing && editing.salePrice ? editing.salePrice : '';
    const initStock = editing ? editing.stock : 10;
    const initDesc = editing ? editing.description : prefill ? `학생 신청 상품! (${prefill.reason})` : '';
    const initRocket = editing ? editing.isRocket : true;
    const activeEmoji = editing ? editing.emoji : ui.productFormEmoji || '🎁';
    const activeImg = editing ? editing.imageData || '' : ui.productFormImageData || '';

    const catMap = Object.fromEntries(Seed.CATEGORIES.map((c) => [c.id, c.name]));

    return `
      <div class="two-col-grid">
        <div class="panel-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <h3 class="panel-title" style="margin:0;">${esc(formTitle)}</h3>
            ${
              editing || prefill
                ? `<button type="button" class="btn btn-sm btn-outline" data-action="cancel-product-edit">새로 입력</button>`
                : ''
            }
          </div>
          <form id="product-form" novalidate>
            <input type="hidden" name="id" value="${editing ? esc(editing.id) : ''}" />
            <div class="field-group">
              <label class="field-label" for="prod-name">상품 이름</label>
              <input class="field-input" id="prod-name" name="name" type="text" value="${esc(initName)}" placeholder="예: 초코파이 2개 / 미니 선풍기" required />
            </div>

            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
              <div class="field-group">
                <label class="field-label" for="prod-cat">종류 (카테고리)</label>
                <select class="field-select" id="prod-cat" name="category">
                  ${Seed.CATEGORIES.filter((c) => c.id !== 'all')
                    .map((c) => `<option value="${c.id}" ${initCat === c.id ? 'selected' : ''}>${c.icon} ${esc(c.name)}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="field-group">
                <label class="field-label" for="prod-stock">입고 수량 (재고)</label>
                <input class="field-input" id="prod-stock" name="stock" type="number" min="0" value="${initStock}" required />
              </div>
            </div>

            <div class="field-group">
              <label class="field-label" for="prod-price">
                가격 (스티커 1~50개): <span id="prod-price-readout" style="color:var(--cp-red); font-weight:900;">${initPrice}개</span>
              </label>
              <div style="display:flex; align-items:center; gap:10px;">
                <input type="range" id="prod-price-range" min="1" max="50" value="${initPrice}" style="flex:1; accent-color:var(--cp-blue);" />
                <input class="field-input" id="prod-price" name="price" type="number" min="1" max="50" value="${initPrice}" style="width:90px;" required />
              </div>
            </div>

            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
              <div class="field-group">
                <label class="field-label" for="prod-sale">할인 특가 (선택, 1~49)</label>
                <input class="field-input" id="prod-sale" name="salePrice" type="number" min="1" max="49" value="${esc(initSale)}" placeholder="할인 시 입력" />
              </div>
              <div class="field-group" style="justify-content:flex-end;">
                <label class="affordable-toggle" style="padding:12px 0;">
                  <input type="checkbox" name="isRocket" ${initRocket ? 'checked' : ''} />
                  🚀 로켓교실 배지 표시
                </label>
              </div>
            </div>

            <div class="field-group">
              <label class="field-label">대표 아이콘 고르기 (또는 사진 업로드)</label>
              <div class="emoji-picker-grid">
                ${Seed.EMOJI_PRESETS.map(
                  (em) => `<button type="button" class="emoji-btn ${activeEmoji === em ? 'active' : ''}" data-pick-emoji="${em}">${em}</button>`
                ).join('')}
              </div>
              <input type="hidden" name="emoji" id="prod-emoji-input" value="${esc(activeEmoji)}" />
              <div style="display:flex; align-items:center; gap:10px; margin-top:8px;">
                <input type="file" id="prod-image-file" accept="image/*" style="font-size:13px;" />
                ${
                  activeImg
                    ? `<button type="button" class="btn btn-sm btn-danger-soft" data-action="clear-prod-img">사진 지우기</button>`
                    : ''
                }
              </div>
              ${
                activeImg
                  ? `<img src="${esc(activeImg)}" alt="미리보기" style="width:80px; height:80px; object-fit:cover; border-radius:10px; margin-top:6px;" />`
                  : ''
              }
            </div>

            <div class="field-group">
              <label class="field-label" for="prod-desc">상품 설명</label>
              <input class="field-input" id="prod-desc" name="description" type="text" value="${esc(initDesc)}" placeholder="학생들이 이해하기 쉽게 한 줄 설명!" />
            </div>

            <button class="btn btn-primary btn-lg" style="width:100%;" type="submit">
              ${editing ? '💾 수정 내용 저장하기' : '🎁 상점에 입고하기'}
            </button>
          </form>
        </div>

        <div class="panel-card">
          <h3 class="panel-title">📦 현재 입고된 상품 목록 (${db.products.length}종)</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>상품</th>
                  <th>가격</th>
                  <th>재고</th>
                  <th>관리</th>
                </tr>
              </thead>
              <tbody>
                ${db.products
                  .map(
                    (p) => `
                  <tr>
                    <td>
                      <div style="display:flex; align-items:center; gap:8px;">
                        <span style="font-size:24px;">${esc(p.emoji)}</span>
                        <div>
                          <strong>${esc(p.name)}</strong>
                          <div style="font-size:12px; color:var(--text-muted);">${esc(catMap[p.category] || '')} · 판매 ${p.soldCount || 0}개</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      ${
                        p.salePrice
                          ? `<span style="text-decoration:line-through; color:var(--text-muted);">${p.price}</span> → <strong style="color:var(--cp-red);">${p.salePrice}개</strong>`
                          : `<strong>${p.price}개</strong>`
                      }
                    </td>
                    <td>
                      <strong>${p.stock}개</strong>
                      <button class="btn btn-sm btn-soft-blue" data-restock-prod="${p.id}" title="재고 5개 추가">+5</button>
                    </td>
                    <td>
                      <div style="display:flex; gap:4px; flex-wrap:wrap;">
                        <button class="btn btn-sm btn-outline" data-quick-sale="${p.id}">할인</button>
                        <button class="btn btn-sm btn-outline" data-edit-prod="${p.id}">수정</button>
                        <button class="btn btn-sm btn-danger-soft" data-delete-prod="${p.id}">삭제</button>
                      </div>
                    </td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderTeacherEvents() {
    const db = Store.getDb();
    return `
      <div class="two-col-grid">
        <div class="panel-card">
          <h3 class="panel-title">🎉 쿠폰 및 이벤트 생성 (일괄 지급 & 공지)</h3>
          <form id="event-coupon-form">
            <div class="field-group">
              <label class="field-label" for="evt-title">이벤트 / 공지 제목</label>
              <input class="field-input" id="evt-title" name="title" type="text" placeholder="예: 단원평가 수고했어요! 간식 할인 데이" required />
            </div>
            <div class="field-group">
              <label class="field-label" for="evt-msg">학생들에게 보일 공지 내용</label>
              <textarea class="field-textarea" id="evt-msg" name="message" placeholder="예: 열심히 공부한 우리 반 전원에게 간식 2개 할인 쿠폰을 쏩니다!" required></textarea>
            </div>

            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
              <div class="field-group">
                <label class="field-label" for="evt-bonus">전원 보너스 스티커 (선택)</label>
                <input class="field-input" id="evt-bonus" name="bonusStickers" type="number" min="0" max="50" value="0" />
              </div>
              <div class="field-group">
                <label class="field-label" for="evt-theme">배너 색상</label>
                <select class="field-select" id="evt-theme" name="colorTheme">
                  <option value="blue">💙 학팡 블루</option>
                  <option value="orange">🧡 로켓 오렌지</option>
                  <option value="green">💚 행운 그린</option>
                </select>
              </div>
            </div>

            <div style="padding:14px; border-radius:12px; background:#f8fafd; border:1px solid var(--border); margin-bottom:14px;">
              <label class="affordable-toggle" style="margin-bottom:10px;">
                <input type="checkbox" id="toggle-create-coupon" name="createCoupon" checked />
                🎫 전체 학생에게 할인 쿠폰도 함께 일괄 지급하기
              </label>
              <div id="coupon-fields-box">
                <div class="field-group">
                  <label class="field-label" for="cpn-name">쿠폰 이름</label>
                  <input class="field-input" id="cpn-name" name="couponName" type="text" placeholder="예: 전품목 20% 할인 쿠폰" />
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                  <div class="field-group">
                    <label class="field-label" for="cpn-type">할인 방식</label>
                    <select class="field-select" id="cpn-type" name="discountType">
                      <option value="fixed">스티커 개수 할인 (예: 2개)</option>
                      <option value="percent">퍼센트 할인 (예: 20%)</option>
                    </select>
                  </div>
                  <div class="field-group">
                    <label class="field-label" for="cpn-val">할인 수치</label>
                    <input class="field-input" id="cpn-val" name="discountValue" type="number" min="1" max="90" value="2" />
                  </div>
                </div>
                <div class="field-group">
                  <label class="field-label" for="cpn-scope">어디에 쓸 수 있나요?</label>
                  <select class="field-select" id="cpn-scope" name="scope">
                    <option value="all">🏪 전체 상품 모두</option>
                    <option value="category">📂 특정 카테고리만</option>
                    <option value="product">🎁 특정 상품 1개만</option>
                  </select>
                </div>
                <div class="field-group hidden" id="cpn-target-cat-wrap">
                  <label class="field-label" for="cpn-target-cat">대상 카테고리 선택</label>
                  <select class="field-select" id="cpn-target-cat" name="targetCat">
                    ${Seed.CATEGORIES.filter((c) => c.id !== 'all')
                      .map((c) => `<option value="${c.id}">${c.icon} ${esc(c.name)}</option>`)
                      .join('')}
                  </select>
                </div>
                <div class="field-group hidden" id="cpn-target-prod-wrap">
                  <label class="field-label" for="cpn-target-prod">대상 상품 선택</label>
                  <select class="field-select" id="cpn-target-prod" name="targetProd">
                    ${db.products.map((p) => `<option value="${p.id}">${esc(p.emoji)} ${esc(p.name)} (${p.price}개)</option>`).join('')}
                  </select>
                </div>
              </div>
            </div>

            <div style="padding:14px; border-radius:12px; background:#fff7f7; border:1px solid #fecaca; margin-bottom:14px;">
              <strong style="display:block; margin-bottom:8px;">🏷️ (선택) 특정 상품 가격 바로 할인 적용</strong>
              <div style="display:grid; grid-template-columns:2fr 1fr; gap:8px;">
                <select class="field-select" name="directProductDiscountId">
                  <option value="">할인할 상품 선택 안 함</option>
                  ${db.products.map((p) => `<option value="${p.id}">${esc(p.name)} (현재 ${p.price}개)</option>`).join('')}
                </select>
                <input class="field-input" name="directProductSalePrice" type="number" min="1" max="49" placeholder="할인가" />
              </div>
            </div>

            <button class="btn btn-orange btn-lg" style="width:100%;" type="submit">
              📣 공지 등록 & 전원 지급 실행!
            </button>
          </form>
        </div>

        <div>
          <div class="panel-card">
            <h3 class="panel-title">📣 게시 중인 이벤트 공지 (${db.events.length})</h3>
            ${
              db.events.length
                ? db.events
                    .map(
                      (ev) => `
                  <div style="padding:12px; border:1px solid var(--border); border-radius:12px; margin-bottom:10px; display:flex; justify-content:space-between; gap:10px;">
                    <div>
                      <span class="status-pill planned">${esc(ev.badgeText || '공지')}</span>
                      <strong style="display:block; margin-top:4px;">${esc(ev.title)}</strong>
                      <div style="font-size:13px; color:var(--text-sub);">${esc(ev.message)}</div>
                    </div>
                    <button class="btn btn-sm btn-danger-soft" data-delete-event="${ev.id}" style="height:fit-content;">삭제</button>
                  </div>
                `
                    )
                    .join('')
                : `<p style="color:var(--text-muted);">등록된 이벤트가 없어요.</p>`
            }
          </div>

          <div class="panel-card">
            <h3 class="panel-title">🎫 발급된 쿠폰 목록 (${db.coupons.length})</h3>
            ${
              db.coupons.length
                ? db.coupons
                    .map(
                      (c) => `
                  <div class="coupon-card">
                    <div>
                      <strong>${esc(c.name)}</strong>
                      <div style="font-size:13px; color:var(--text-sub);">${esc(c.description)}</div>
                      <div style="font-size:12px; color:var(--text-muted);">사용 완료: ${(c.usedBy || []).length}명</div>
                    </div>
                    <div style="display:flex; align-items:center; gap:8px;">
                      <span class="coupon-value">${c.discountType === 'percent' ? `${c.discountValue}%` : `-${c.discountValue}⭐`}</span>
                      <button class="btn btn-sm btn-danger-soft" data-delete-coupon="${c.id}">삭제</button>
                    </div>
                  </div>
                `
                    )
                    .join('')
                : `<p style="color:var(--text-muted);">발급된 쿠폰이 없어요.</p>`
            }
          </div>
        </div>
      </div>
    `;
  }

  function renderTeacherStudents() {
    const db = Store.getDb();
    const students = db.students
      .slice()
      .sort((a, b) => String(a.studentNumber).localeCompare(String(b.studentNumber), 'ko'));

    return `
      <div class="two-col-grid">
        <div class="panel-card">
          <h3 class="panel-title">➕ 학생 1명 추가하기 (이름, 학번)</h3>
          <form id="add-student-form">
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
              <div class="field-group">
                <label class="field-label" for="stu-add-name">학생 이름</label>
                <input class="field-input" id="stu-add-name" name="name" type="text" placeholder="예: 홍길동" required />
              </div>
              <div class="field-group">
                <label class="field-label" for="stu-add-num">학번</label>
                <input class="field-input" id="stu-add-num" name="studentNumber" type="text" placeholder="예: 40107" required />
              </div>
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
              <div class="field-group">
                <label class="field-label" for="stu-add-stickers">기본 스티커 (선택)</label>
                <input class="field-input" id="stu-add-stickers" name="initialStickers" type="number" min="0" value="0" />
              </div>
              <div class="field-group">
                <label class="field-label" for="stu-add-pw">초기 비밀번호 (비우면 학생이 가입)</label>
                <input class="field-input" id="stu-add-pw" name="defaultPassword" type="text" placeholder="예: 1234" />
              </div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button class="btn btn-primary" type="submit">👩‍🎓 학생 추가하기</button>
              <button class="btn btn-soft-blue" type="button" data-action="open-bulk-students">📋 명단 한꺼번에 붙여넣기</button>
            </div>
          </form>
        </div>

        <div class="panel-card" style="background:#f8fbff;">
          <h3 class="panel-title">💡 학급 학생 등록 꿀팁</h3>
          <ul style="margin:0; padding-left:20px; color:var(--text-sub); line-height:1.8;">
            <li>선생님이 <strong>이름·학번</strong>만 미리 등록해도, 학생이 <strong>회원가입</strong> 시 같은 이름과 학번을 넣으면 선생님이 준 스티커를 그대로 이어받아요!</li>
            <li>초기 비밀번호(예: <code>1234</code>)를 함께 넣어두면 학생들이 회원가입 없이 바로 로그인할 수도 있어요.</li>
            <li>학생이 비밀번호를 잊어버리면 아래 표에서 <strong>비번 변경</strong> 버튼으로 바로 초기화해 주세요!</li>
          </ul>
        </div>
      </div>

      <div class="panel-card">
        <h3 class="panel-title">📋 우리 반 학생 명부 (${students.length}명)</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>학번</th>
                <th>이름</th>
                <th>별명</th>
                <th>가입상태</th>
                <th>보유 스티커</th>
                <th>누적 적립</th>
                <th>사용</th>
                <th>관리</th>
              </tr>
            </thead>
            <tbody>
              ${
                students.length
                  ? students
                      .map(
                        (s) => `
                    <tr>
                      <td><strong>${esc(s.studentNumber)}</strong></td>
                      <td><strong>${esc(s.name)}</strong></td>
                      <td>${esc(s.nickname)}</td>
                      <td>
                        <span class="status-pill ${s.registered ? 'done' : 'pending'}">
                          ${s.registered ? '가입완료' : '미가입'}
                        </span>
                      </td>
                      <td><strong style="color:var(--cp-orange);">⭐ ${s.stickers}개</strong></td>
                      <td>${s.totalEarned}개</td>
                      <td>${s.totalSpent}개</td>
                      <td>
                        <div style="display:flex; gap:6px;">
                          <button class="btn btn-sm btn-outline" data-reset-pw="${s.id}">비번 변경</button>
                          <button class="btn btn-sm btn-danger-soft" data-delete-stu="${s.id}">삭제</button>
                        </div>
                      </td>
                    </tr>
                  `
                      )
                      .join('')
                  : `<tr><td colspan="8" style="text-align:center; color:var(--text-muted);">아직 등록된 학생이 없어요.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderTeacherOrdersAndRequests() {
    const db = Store.getDb();
    const statusLabel = {
      pending: '검토 중',
      planned: '입고 예정',
      added: '입고 완료',
      rejected: '보류',
    };

    return `
      <div class="two-col-grid">
        <div class="panel-card">
          <h3 class="panel-title">📦 학생 구매 전달 목록 (${db.orders.length}건)</h3>
          ${
            db.orders.length
              ? db.orders
                  .map(
                    (o) => `
                  <div style="padding:14px; border:1px solid var(--border); border-radius:12px; margin-bottom:10px; background:${
                    o.delivered ? '#f8fafc' : '#fffdf5'
                  };">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                      <div>
                        <strong>${esc(o.studentName)} (${esc(o.studentNumber)})</strong>
                        <div style="font-size:15px; margin-top:4px;">
                          ${o.items.map((i) => `${esc(i.emoji)} <strong>${esc(i.name)}</strong> x${i.qty}`).join(', ')}
                        </div>
                        <div style="font-size:13px; color:var(--text-sub); margin-top:4px;">
                          결제: ⭐${o.totalPaid}개 ${o.couponName ? `(${esc(o.couponName)})` : ''} · ${formatTime(o.createdAt)}
                        </div>
                      </div>
                      <button class="btn btn-sm ${o.delivered ? 'btn-outline' : 'btn-green'}" data-toggle-order="${o.id}">
                        ${o.delivered ? '✅ 전달됨' : '물건 주기 완료'}
                      </button>
                    </div>
                  </div>
                `
                  )
                  .join('')
              : `<p style="color:var(--text-muted);">아직 구매 내역이 없어요.</p>`
          }
        </div>

        <div class="panel-card">
          <h3 class="panel-title">🙋 학생 상품 신청함 (${db.requests.length}건)</h3>
          ${
            db.requests.length
              ? db.requests
                  .map(
                    (r) => `
                  <div style="padding:14px; border:1px solid var(--border); border-radius:12px; margin-bottom:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                      <strong style="font-size:17px;">${esc(r.itemName)}</strong>
                      <span class="status-pill ${esc(r.status)}">${statusLabel[r.status] || r.status}</span>
                    </div>
                    <div style="font-size:13px; color:var(--text-muted); margin:4px 0;">
                      ${esc(r.studentName)} (${esc(r.studentNumber)}) · 희망가격: ${r.suggestedPrice ? `⭐${r.suggestedPrice}개` : '미정'}
                    </div>
                    <div style="font-size:14px; margin-bottom:10px;">이유: "${esc(r.reason)}"</div>

                    <form class="req-review-form" data-req-id="${r.id}">
                      <div style="display:flex; gap:6px; margin-bottom:8px;">
                        <select class="field-select" name="status" style="width:auto; padding:6px 10px; font-size:13px;">
                          <option value="pending" ${r.status === 'pending' ? 'selected' : ''}>검토 중</option>
                          <option value="planned" ${r.status === 'planned' ? 'selected' : ''}>입고 예정</option>
                          <option value="added" ${r.status === 'added' ? 'selected' : ''}>입고 완료</option>
                          <option value="rejected" ${r.status === 'rejected' ? 'selected' : ''}>다음 기회에</option>
                        </select>
                        <input class="field-input" name="reply" type="text" value="${esc(r.teacherReply)}" placeholder="학생에게 남길 답변" style="padding:6px 10px; font-size:13px;" />
                        <button class="btn btn-sm btn-primary" type="submit">저장</button>
                      </div>
                    </form>
                    <button class="btn btn-sm btn-soft-blue" data-convert-req="${r.id}">🎁 이 물건 바로 상품으로 입고하기</button>
                  </div>
                `
                  )
                  .join('')
              : `<p style="color:var(--text-muted);">아직 들어온 상품 신청이 없어요.</p>`
          }
        </div>
      </div>
    `;
  }

  function renderTeacherExportAndSettings() {
    const db = Store.getDb();
    return `
      <div class="two-col-grid">
        <div class="panel-card">
          <h3 class="panel-title">📊 엑셀 & 스프레드시트 다운로드</h3>
          <p style="color:var(--text-sub); margin-top:0;">
            학생 포인트 현황, 상품 목록, 구매 내역, 상품 신청 내역을 한 번에 엑셀(.xlsx)이나 구글 스프레드시트용 CSV로 내려받을 수 있어요!
          </p>
          <div style="display:flex; flex-direction:column; gap:10px;">
            <button class="btn btn-green btn-lg" data-action="export-all-xlsx">
              📥 전체 통합 엑셀 (.xlsx) 다운로드 (4개 시트 포함)
            </button>
            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px;">
              <button class="btn btn-outline" data-export-csv="students">학생 포인트 CSV</button>
              <button class="btn btn-outline" data-export-csv="products">상품 목록 CSV</button>
              <button class="btn btn-outline" data-export-csv="orders">구매 내역 CSV</button>
            </div>
          </div>
        </div>

        <div class="panel-card">
          <h3 class="panel-title">⚙️ 학급 설정 & 데이터 백업</h3>
          <form id="settings-form">
            <div class="field-group">
              <label class="field-label" for="set-class-name">우리 반 이름</label>
              <input class="field-input" id="set-class-name" name="className" type="text" value="${esc(db.className)}" required />
            </div>
            <div class="field-group">
              <label class="field-label" for="set-pin">선생님 비밀번호 (기본: 0000)</label>
              <input class="field-input" id="set-pin" name="teacherPin" type="text" value="${esc(db.teacherPin || '0000')}" required />
            </div>
            <button class="btn btn-primary" type="submit">💾 설정 저장하기</button>
          </form>

          <hr style="border:none; border-top:1px solid var(--border); margin:18px 0;" />

          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            <button class="btn btn-soft-blue" data-action="export-json">💾 전체 백업 저장 (.json)</button>
            <label class="btn btn-outline" style="cursor:pointer;">
              📂 백업 불러오기
              <input type="file" id="import-json-file" accept=".json" style="display:none;" />
            </label>
          </div>

          <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:14px;">
            <button class="btn btn-danger-soft" data-action="reset-blank">🧹 새 학기 빈 반으로 초기화</button>
            <button class="btn btn-outline" data-action="reset-demo">🔄 체험용 샘플 데이터 복원</button>
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // Modals (Cart, Instant Buy, Receipt, Bulk Student Paste, Password Reset, Quick Sale)
  // =========================================================================
  function renderModal() {
    if (!ui.modal) return '';
    const db = Store.getDb();
    const session = Store.getSession();
    const student = Store.getCurrentStudent();

    if (ui.modal.type === 'cart' && student) {
      const cart = session.cart || [];
      const lineItems = cart
        .map((c) => {
          const product = db.products.find((p) => p.id === c.productId);
          if (!product) return null;
          return { product, qty: c.qty, unitPrice: Store.getEffectivePrice(product) };
        })
        .filter(Boolean);

      const subtotal = lineItems.reduce((s, li) => s + li.unitPrice * li.qty, 0);
      const coupons = Store.getAvailableCouponsForStudent(student.id);
      const selectedCoupon = coupons.find((c) => c.id === ui.selectedCartCouponId) || null;
      const calc = selectedCoupon ? Store.calculateCouponDiscount(selectedCoupon, lineItems) : { discount: 0 };
      const finalPrice = Math.max(0, subtotal - calc.discount);

      return `
        <div class="modal-backdrop" data-close-modal="backdrop">
          <div class="modal-box">
            <div class="modal-head">
              <h3>🛒 내 장바구니</h3>
              <button class="modal-close" data-close-modal="btn">✕</button>
            </div>

            ${
              lineItems.length
                ? `
              <div>
                ${lineItems
                  .map(
                    ({ product, qty, unitPrice }) => `
                  <div class="cart-item-row">
                    <div style="display:flex; align-items:center; gap:10px;">
                      <span style="font-size:32px;">${esc(product.emoji)}</span>
                      <div>
                        <strong style="font-size:16px;">${esc(product.name)}</strong>
                        <div style="font-size:13px; color:var(--text-sub);">개당 ⭐${unitPrice}개</div>
                      </div>
                    </div>
                    <div style="display:flex; align-items:center; gap:10px;">
                      <div class="qty-stepper">
                        <button type="button" data-cart-qty="${product.id}|${qty - 1}">-</button>
                        <span>${qty}</span>
                        <button type="button" data-cart-qty="${product.id}|${qty + 1}">+</button>
                      </div>
                      <strong style="min-width:54px; text-align:right;">⭐${unitPrice * qty}</strong>
                      <button type="button" class="btn btn-sm btn-danger-soft" data-cart-remove="${product.id}">삭제</button>
                    </div>
                  </div>
                `
                  )
                  .join('')}
              </div>

              <div class="field-group" style="margin-top:16px;">
                <label class="field-label" for="cart-coupon-select">🎫 할인 쿠폰 쓰기</label>
                <select class="field-select" id="cart-coupon-select">
                  <option value="">쿠폰 선택 안 함</option>
                  ${coupons
                    .map((c) => {
                      const preview = Store.calculateCouponDiscount(c, lineItems);
                      const label =
                        preview.discount > 0
                          ? `${c.name} (-${preview.discount}개 할인!)`
                          : `${c.name} (조건 미충족: ${c.targetName})`;
                      return `<option value="${c.id}" ${ui.selectedCartCouponId === c.id ? 'selected' : ''}>${esc(label)}</option>`;
                    })
                    .join('')}
                </select>
              </div>

              <div style="background:#f8fafd; padding:14px; border-radius:12px; margin-bottom:16px;">
                <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                  <span>상품 합계</span><strong>⭐ ${subtotal}개</strong>
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom:4px; color:var(--cp-red);">
                  <span>쿠폰 할인</span><strong>- ⭐ ${calc.discount}개</strong>
                </div>
                <div style="display:flex; justify-content:space-between; font-size:20px; border-top:1px solid var(--border); padding-top:8px; margin-top:6px;">
                  <strong>최종 낼 스티커</strong><strong style="color:var(--cp-blue);">⭐ ${finalPrice}개</strong>
                </div>
                <div style="font-size:13px; color:var(--text-sub); margin-top:4px; text-align:right;">
                  내 보유 스티커: ${student.stickers}개 → 구매 후 ${student.stickers - finalPrice}개 남음
                </div>
              </div>

              <button class="btn btn-primary btn-lg" style="width:100%;" data-action="checkout-cart">
                ✨ 스티커 ${finalPrice}개로 모두 사기!
              </button>
            `
                : `
              <div style="text-align:center; padding:34px 10px;">
                <div style="font-size:48px; margin-bottom:8px;">🛒</div>
                <p style="font-size:17px; color:var(--text-sub);">장바구니가 텅 비어 있어요! 원하는 간식이나 선물을 담아보세요.</p>
                <button class="btn btn-primary" data-close-modal="btn">물건 구경하기</button>
              </div>
            `
            }
          </div>
        </div>
      `;
    }

    if (ui.modal.type === 'buyNow' && student) {
      const product = db.products.find((p) => p.id === ui.modal.data.productId);
      if (!product) return '';
      const unitPrice = Store.getEffectivePrice(product);
      const coupons = Store.getAvailableCouponsForStudent(student.id).filter(
        (c) => Store.calculateCouponDiscount(c, [{ product, qty: 1, unitPrice }]).discount > 0
      );

      return `
        <div class="modal-backdrop" data-close-modal="backdrop">
          <div class="modal-box">
            <div class="modal-head">
              <h3>⚡ 바로 사기 확인</h3>
              <button class="modal-close" data-close-modal="btn">✕</button>
            </div>
            <div style="display:flex; align-items:center; gap:14px; padding:14px; background:#f8fbff; border-radius:14px; margin-bottom:16px;">
              <span style="font-size:48px;">${esc(product.emoji)}</span>
              <div>
                <h4 style="margin:0 0 4px; font-size:20px;">${esc(product.name)}</h4>
                <div style="font-size:18px; font-weight:900; color:var(--cp-red);">⭐ 스티커 ${unitPrice}개</div>
              </div>
            </div>
            <form id="buy-now-form" data-prod-id="${product.id}">
              ${
                coupons.length
                  ? `
                <div class="field-group">
                  <label class="field-label" for="bn-coupon">🎫 쓸 수 있는 쿠폰이 있어요!</label>
                  <select class="field-select" id="bn-coupon" name="couponId">
                    <option value="">쿠폰 안 쓰고 바로 사기</option>
                    ${coupons
                      .map((c) => {
                        const d = Store.calculateCouponDiscount(c, [{ product, qty: 1, unitPrice }]).discount;
                        return `<option value="${c.id}">${esc(c.name)} (-${d}개 할인)</option>`;
                      })
                      .join('')}
                  </select>
                </div>
              `
                  : ''
              }
              <div style="font-size:15px; color:var(--text-sub); margin-bottom:16px;">
                내 보유 스티커: <strong>${student.stickers}개</strong>
              </div>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                <button type="button" class="btn btn-outline" data-close-modal="btn">취소</button>
                <button type="submit" class="btn btn-primary btn-lg">🚀 구매 확정!</button>
              </div>
            </form>
          </div>
        </div>
      `;
    }

    if (ui.modal.type === 'welcome') {
      const { student: stu, bonus, linked } = ui.modal.data;
      return `
        <div class="modal-backdrop" data-close-modal="backdrop">
          <div class="modal-box">
            <div class="receipt-box">
              <div style="font-size:58px;">🎉</div>
              <h2 style="margin:8px 0 6px; font-family:var(--font-display); font-size:32px; color:var(--cp-blue);">
                일 년간 잘 지내보자!
              </h2>
              <p style="margin:0 0 16px; font-size:17px; font-weight:700; color:var(--text-main);">
                ${esc(stu.name)} (${esc(stu.nickname)}) 친구, 학팡에 온 걸 정말 환영해요!
              </p>
              <div style="background:#fff; border-radius:14px; padding:16px; border:2px solid #fde68a; margin-bottom:18px;">
                <div style="font-size:20px; font-weight:900; color:#b45309; margin-bottom:4px;">
                  🎁 회원가입 기념 ${bonus} 포인트(스티커 ${bonus}개) 지급 완료!
                </div>
                <div style="font-size:15px; color:var(--text-sub);">
                  현재 내 보유 스티커: <strong style="color:var(--cp-blue);">⭐ ${stu.stickers}개</strong>
                  ${linked ? ' (선생님이 미리 주신 스티커와 합쳐졌어요!)' : ''}
                </div>
              </div>
              <button class="btn btn-primary btn-lg" style="width:100%;" data-close-modal="btn">
                🚀 학팡 쇼핑 시작하기!
              </button>
            </div>
          </div>
        </div>
      `;
    }

    if (ui.modal.type === 'receipt') {
      const order = ui.modal.data.order;
      return `
        <div class="modal-backdrop" data-close-modal="backdrop">
          <div class="modal-box">
            <div class="receipt-box">
              <div style="font-size:54px;">🎉</div>
              <h2 style="margin:8px 0; font-family:var(--font-display); font-size:28px; color:var(--cp-blue);">로켓 교실배송 주문 완료!</h2>
              <p style="margin:0 0 14px; color:var(--text-sub);">선생님께 물건을 받을 때 이 내역을 보여주세요!</p>
              <div style="background:#fff; border-radius:12px; padding:14px; text-align:left; border:1px solid var(--border); margin-bottom:16px;">
                <div><strong>주문자:</strong> ${esc(order.studentName)} (${esc(order.studentNumber)})</div>
                <div style="margin:6px 0;"><strong>구매 물건:</strong> ${order.items.map((i) => `${esc(i.emoji)} ${esc(i.name)} x${i.qty}`).join(', ')}</div>
                <div><strong>사용 스티커:</strong> ⭐ ${order.totalPaid}개 ${order.discountAmount > 0 ? `(쿠폰 ${order.discountAmount}개 할인!)` : ''}</div>
              </div>
              <button class="btn btn-primary btn-lg" style="width:100%;" data-close-modal="btn">확인 (쇼핑 계속하기)</button>
            </div>
          </div>
        </div>
      `;
    }

    if (ui.modal.type === 'bulkStudents') {
      return `
        <div class="modal-backdrop" data-close-modal="backdrop">
          <div class="modal-box">
            <div class="modal-head">
              <h3>📋 학생 명단 한꺼번에 추가</h3>
              <button class="modal-close" data-close-modal="btn">✕</button>
            </div>
            <p style="font-size:14px; color:var(--text-sub); margin-top:0;">
              엑셀이나 메모장에서 <strong>학번 이름</strong> 순으로 복사해서 붙여넣으세요! (한 줄에 한 명씩)
            </p>
            <form id="bulk-students-form">
              <div class="field-group">
                <textarea class="field-textarea" name="lines" rows="8" placeholder="40107 홍길동&#10;40108 김영희&#10;40109 이철수" required></textarea>
              </div>
              <div class="field-group">
                <label class="field-label" for="bulk-pw">공통 초기 비밀번호 (선택 - 비우면 학생이 직접 회원가입)</label>
                <input class="field-input" id="bulk-pw" name="defaultPassword" type="text" placeholder="예: 1234" />
              </div>
              <button class="btn btn-primary btn-lg" style="width:100%;" type="submit">일괄 등록하기</button>
            </form>
          </div>
        </div>
      `;
    }

    if (ui.modal.type === 'resetPw') {
      const stu = db.students.find((s) => s.id === ui.modal.data.studentId);
      if (!stu) return '';
      return `
        <div class="modal-backdrop" data-close-modal="backdrop">
          <div class="modal-box">
            <div class="modal-head">
              <h3>🔑 ${esc(stu.name)} 비밀번호 변경</h3>
              <button class="modal-close" data-close-modal="btn">✕</button>
            </div>
            <form id="reset-pw-form" data-stu-id="${stu.id}">
              <div class="field-group">
                <label class="field-label" for="new-stu-pw">새 비밀번호</label>
                <input class="field-input" id="new-stu-pw" name="password" type="text" value="1234" required />
              </div>
              <button class="btn btn-primary btn-lg" style="width:100%;" type="submit">변경 저장</button>
            </form>
          </div>
        </div>
      `;
    }

    if (ui.modal.type === 'salePrice') {
      const prod = db.products.find((p) => p.id === ui.modal.data.productId);
      if (!prod) return '';
      return `
        <div class="modal-backdrop" data-close-modal="backdrop">
          <div class="modal-box">
            <div class="modal-head">
              <h3>🏷️ 특가 할인 설정: ${esc(prod.name)}</h3>
              <button class="modal-close" data-close-modal="btn">✕</button>
            </div>
            <p style="color:var(--text-sub); margin-top:0;">원래 가격: ⭐ <strong>${prod.price}개</strong> (할인을 없애려면 0 입력)</p>
            <form id="quick-sale-form" data-prod-id="${prod.id}">
              <div class="field-group">
                <label class="field-label" for="qs-price">할인 가격 (1 ~ ${Math.max(1, prod.price - 1)}개, 0=할인해제)</label>
                <input class="field-input" id="qs-price" name="salePrice" type="number" min="0" max="${Math.max(0, prod.price - 1)}" value="${prod.salePrice || ''}" required />
              </div>
              <button class="btn btn-red btn-lg" style="width:100%;" type="submit">할인 적용하기</button>
            </form>
          </div>
        </div>
      `;
    }

    return '';
  }

  // =========================================================================
  // Master Render
  // =========================================================================
  function render() {
    const app = document.getElementById('app');
    const modalRoot = document.getElementById('modal-root');
    const session = Store.getSession();

    if (!session) {
      app.innerHTML = renderAuthScreen();
      modalRoot.innerHTML = '';
      return;
    }

    let contentHtml = '';
    if (Store.isTeacher() && !ui.teacherPreviewStore) {
      contentHtml = renderTeacherDashboard();
    } else {
      if (ui.studentView === 'hof') contentHtml = renderHallOfFame();
      else if (ui.studentView === 'request') contentHtml = renderStudentRequestView();
      else if (ui.studentView === 'mypage') contentHtml = renderStudentMyPage();
      else contentHtml = renderStudentStore();
    }

    app.innerHTML = `
      ${renderHeader()}
      <main class="page-container">
        ${contentHtml}
      </main>
    `;

    modalRoot.innerHTML = renderModal();
  }

  // =========================================================================
  // Event Delegation
  // =========================================================================
  document.addEventListener('click', (e) => {
    const target = e.target.closest('button, [data-close-modal]');
    if (!target) return;

    // Close modal
    if (target.dataset.closeModal === 'btn' || (target.dataset.closeModal === 'backdrop' && e.target === target)) {
      ui.modal = null;
      render();
      return;
    }

    // Auth tabs
    if (target.dataset.authTab) {
      ui.authTab = target.dataset.authTab;
      ui.authError = '';
      render();
      return;
    }

    // Demo fill
    if (target.dataset.demoLogin) {
      const [name, pw] = target.dataset.demoLogin.split('|');
      const nameInput = document.getElementById('login-name');
      const pwInput = document.getElementById('login-pw');
      if (nameInput && pwInput) {
        nameInput.value = name;
        pwInput.value = pw;
      }
      return;
    }

    // Header & navigation actions
    const action = target.dataset.action;
    if (action === 'logout') {
      Store.logout();
      ui.teacherPreviewStore = false;
      ui.studentView = 'store';
      ui.modal = null;
      showToast('로그아웃 되었어요!', 'info');
      return;
    }
    if (action === 'go-home') {
      if (Store.isTeacher() && !ui.teacherPreviewStore) {
        ui.teacherView = 'stickers';
      } else {
        ui.studentView = 'store';
        ui.selectedCategory = 'all';
        ui.searchQuery = '';
      }
      render();
      return;
    }
    if (action === 'enter-preview') {
      ui.teacherPreviewStore = true;
      ui.studentView = 'store';
      render();
      return;
    }
    if (action === 'exit-preview') {
      ui.teacherPreviewStore = false;
      render();
      return;
    }
    if (action === 'open-cart') {
      ui.modal = { type: 'cart' };
      render();
      return;
    }
    if (action === 'checkout-cart') {
      const res = Store.checkoutCart(ui.selectedCartCouponId);
      if (!res.ok) {
        showToast(res.error, 'error');
      } else {
        ui.selectedCartCouponId = '';
        ui.modal = { type: 'receipt', data: { order: res.order } };
        showToast('구매 성공! 🎉', 'success');
        render();
      }
      return;
    }
    if (action === 'export-all-xlsx') {
      Store.exportAllExcel();
      showToast('전체 통합 엑셀(.xlsx) 파일을 내려받았어요!', 'success');
      return;
    }
    if (action === 'export-json') {
      Store.exportBackupJson();
      showToast('백업 JSON 파일을 내려받았어요!', 'success');
      return;
    }
    if (action === 'reset-blank') {
      if (confirm('모든 기존 학생, 기록, 상품을 지우고 새 학기 빈 반으로 시작할까요?')) {
        Store.resetDatabase('blank');
        ui.selectedStudentIds.clear();
        showToast('새 학기 빈 반으로 초기화했어요!', 'info');
      }
      return;
    }
    if (action === 'reset-demo') {
      if (confirm('체험용 샘플 학생/상품 데이터를 다시 불러올까요?')) {
        Store.resetDatabase('demo');
        ui.selectedStudentIds.clear();
        showToast('체험용 데이터를 복원했어요!', 'info');
      }
      return;
    }
    if (action === 'select-all-students') {
      Store.getDb().students.forEach((s) => ui.selectedStudentIds.add(s.id));
      render();
      return;
    }
    if (action === 'clear-all-students') {
      ui.selectedStudentIds.clear();
      render();
      return;
    }
    if (action === 'cancel-product-edit') {
      ui.editingProductId = null;
      ui.prefillRequestItem = null;
      ui.productFormEmoji = '🎁';
      ui.productFormImageData = '';
      render();
      return;
    }
    if (action === 'clear-prod-img') {
      ui.productFormImageData = '';
      if (ui.editingProductId) {
        const p = Store.getDb().products.find((x) => x.id === ui.editingProductId);
        if (p) p.imageData = '';
      }
      render();
      return;
    }
    if (action === 'open-bulk-students') {
      ui.modal = { type: 'bulkStudents' };
      render();
      return;
    }

    // Views
    if (target.dataset.studentView) {
      ui.studentView = target.dataset.studentView;
      render();
      return;
    }
    if (target.dataset.teacherView) {
      ui.teacherView = target.dataset.teacherView;
      render();
      return;
    }
    if (target.dataset.cat) {
      ui.selectedCategory = target.dataset.cat;
      render();
      return;
    }

    // Store product actions
    if (target.dataset.addCart) {
      const res = Store.addToCart(target.dataset.addCart, 1);
      if (res.ok) showToast('장바구니에 쏙 담았어요! 🛒', 'success');
      else showToast(res.error, 'error');
      return;
    }
    if (target.dataset.buyNow) {
      ui.modal = { type: 'buyNow', data: { productId: target.dataset.buyNow } };
      render();
      return;
    }
    if (target.dataset.cartQty) {
      const [pid, qtyStr] = target.dataset.cartQty.split('|');
      Store.updateCartQty(pid, Number(qtyStr));
      return;
    }
    if (target.dataset.cartRemove) {
      Store.removeFromCart(target.dataset.cartRemove);
      return;
    }

    // Teacher sticker actions
    if (target.dataset.pickStudent) {
      const sid = target.dataset.pickStudent;
      if (ui.selectedStudentIds.has(sid)) ui.selectedStudentIds.delete(sid);
      else ui.selectedStudentIds.add(sid);
      render();
      return;
    }
    if (target.dataset.reasonChip) {
      const input = document.getElementById('sticker-reason');
      if (input) input.value = target.dataset.reasonChip;
      return;
    }
    if (target.dataset.awardAmount) {
      const reasonInput = document.getElementById('sticker-reason');
      const reason = reasonInput ? reasonInput.value : '';
      const amount = Number(target.dataset.awardAmount);
      const res = Store.awardStickers({
        studentIds: Array.from(ui.selectedStudentIds),
        amount,
        reason,
      });
      if (!res.ok) showToast(res.error, 'error');
      else showToast(`${res.count}명의 학생에게 스티커 ${amount > 0 ? `+${amount}` : amount}개 반영! ⭐`, 'success');
      return;
    }

    // Teacher product actions
    if (target.dataset.pickEmoji) {
      ui.productFormEmoji = target.dataset.pickEmoji;
      const emojiInput = document.getElementById('prod-emoji-input');
      if (emojiInput) emojiInput.value = target.dataset.pickEmoji;
      document.querySelectorAll('.emoji-btn').forEach((b) => b.classList.remove('active'));
      target.classList.add('active');
      return;
    }
    if (target.dataset.restockProd) {
      const prod = Store.getDb().products.find((p) => p.id === target.dataset.restockProd);
      if (prod) {
        Store.saveProduct({ ...prod, stock: prod.stock + 5 });
        showToast(`${prod.name} 재고를 5개 추가했어요!`, 'success');
      }
      return;
    }
    if (target.dataset.editProd) {
      const prod = Store.getDb().products.find((p) => p.id === target.dataset.editProd);
      if (prod) {
        ui.editingProductId = prod.id;
        ui.productFormEmoji = prod.emoji;
        ui.productFormImageData = prod.imageData || '';
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }
    if (target.dataset.quickSale) {
      ui.modal = { type: 'salePrice', data: { productId: target.dataset.quickSale } };
      render();
      return;
    }
    if (target.dataset.deleteProd) {
      if (confirm('이 상품을 상점에서 삭제할까요?')) {
        Store.deleteProduct(target.dataset.deleteProd);
        showToast('상품을 삭제했어요.', 'info');
      }
      return;
    }

    // Teacher event / coupon / student / order / request / export
    if (target.dataset.deleteEvent) {
      Store.deleteEvent(target.dataset.deleteEvent);
      showToast('공지를 삭제했어요.', 'info');
      return;
    }
    if (target.dataset.deleteCoupon) {
      Store.deleteCoupon(target.dataset.deleteCoupon);
      showToast('쿠폰을 삭제했어요.', 'info');
      return;
    }
    if (target.dataset.resetPw) {
      ui.modal = { type: 'resetPw', data: { studentId: target.dataset.resetPw } };
      render();
      return;
    }
    if (target.dataset.deleteStu) {
      if (confirm('이 학생을 명부에서 삭제할까요?')) {
        ui.selectedStudentIds.delete(target.dataset.deleteStu);
        Store.deleteStudent(target.dataset.deleteStu);
        showToast('학생을 삭제했어요.', 'info');
      }
      return;
    }
    if (target.dataset.toggleOrder) {
      Store.toggleOrderDelivered(target.dataset.toggleOrder);
      showToast('전달 상태를 변경했어요!', 'success');
      return;
    }
    if (target.dataset.convertReq) {
      const req = Store.getDb().requests.find((r) => r.id === target.dataset.convertReq);
      if (req) {
        Store.updateRequestStatus(req.id, 'added', req.teacherReply || '요청해 준 물건을 상점에 입고했어요!');
        ui.editingProductId = null;
        ui.prefillRequestItem = req;
        ui.teacherView = 'products';
        render();
        showToast('상품 입고 화면으로 가져왔어요! 확인 후 저장하세요.', 'info');
      }
      return;
    }
    if (target.dataset.exportCsv) {
      Store.exportCsv(target.dataset.exportCsv);
      showToast('CSV 파일을 내려받았어요!', 'success');
    }
  });

  document.addEventListener('submit', (e) => {
    const form = e.target;
    e.preventDefault();

    if (form.id === 'login-form') {
      const fd = new FormData(form);
      const res = Store.login({ name: fd.get('name'), password: fd.get('password') });
      if (!res.ok) {
        ui.authError = res.error;
        render();
      } else {
        ui.authError = '';
        showToast(res.role === 'teacher' ? '선생님 환영합니다! 👩‍🏫' : `${res.student.name} 반가워요! 🎉`, 'success');
      }
      return;
    }

    if (form.id === 'signup-form') {
      const fd = new FormData(form);
      const res = Store.registerStudent({
        name: fd.get('name'),
        studentNumber: fd.get('studentNumber'),
        nickname: fd.get('nickname'),
        password: fd.get('password'),
      });
      if (!res.ok) {
        ui.authError = res.error;
        render();
      } else {
        ui.authError = '';
        ui.modal = {
          type: 'welcome',
          data: { student: res.student, bonus: res.bonusStickers || 15, linked: res.linked },
        };
        render();
        showToast(`일 년간 잘 지내보자! 🎉 가입 기념 ${res.bonusStickers || 15} 포인트 지급!`, 'success');
      }
      return;
    }

    if (form.id === 'teacher-login-form') {
      const fd = new FormData(form);
      const res = Store.login({ password: fd.get('password'), forceTeacher: true });
      if (!res.ok) {
        ui.authError = res.error;
        render();
      } else {
        ui.authError = '';
        showToast('선생님 관리실에 입장했어요! 👩‍🏫', 'success');
      }
      return;
    }

    if (form.id === 'search-form') {
      const input = document.getElementById('search-input');
      ui.searchQuery = input ? input.value : '';
      ui.studentView = 'store';
      render();
      return;
    }

    if (form.id === 'buy-now-form') {
      const pid = form.dataset.prodId;
      const fd = new FormData(form);
      const res = Store.buySingleNow(pid, fd.get('couponId') || '');
      if (!res.ok) {
        showToast(res.error, 'error');
      } else {
        ui.modal = { type: 'receipt', data: { order: res.order } };
        showToast('구매 완료! 🎉', 'success');
        render();
      }
      return;
    }

    if (form.id === 'product-request-form') {
      const fd = new FormData(form);
      const res = Store.submitProductRequest({
        itemName: fd.get('itemName'),
        suggestedPrice: fd.get('suggestedPrice'),
        reason: fd.get('reason'),
      });
      if (!res.ok) showToast(res.error, 'error');
      else showToast('선생님께 상품 신청서를 보냈어요! ✉️', 'success');
      return;
    }

    if (form.id === 'custom-award-form') {
      const fd = new FormData(form);
      const reasonInput = document.getElementById('sticker-reason');
      const res = Store.awardStickers({
        studentIds: Array.from(ui.selectedStudentIds),
        amount: fd.get('amount'),
        reason: reasonInput ? reasonInput.value : '',
      });
      if (!res.ok) showToast(res.error, 'error');
      else showToast(`${res.count}명의 학생에게 스티커 반영 완료! ⭐`, 'success');
      return;
    }

    if (form.id === 'product-form') {
      const fd = new FormData(form);
      const res = Store.saveProduct({
        id: fd.get('id') || null,
        name: fd.get('name'),
        category: fd.get('category'),
        price: fd.get('price'),
        salePrice: fd.get('salePrice'),
        stock: fd.get('stock'),
        emoji: fd.get('emoji'),
        imageData: ui.productFormImageData,
        description: fd.get('description'),
        isRocket: form.querySelector('[name="isRocket"]').checked,
      });
      if (!res.ok) {
        showToast(res.error, 'error');
      } else {
        ui.editingProductId = null;
        ui.prefillRequestItem = null;
        ui.productFormEmoji = '🎁';
        ui.productFormImageData = '';
        showToast('상품을 저장했어요! 🎁', 'success');
      }
      return;
    }

    if (form.id === 'event-coupon-form') {
      const fd = new FormData(form);
      const scope = fd.get('scope');
      const targetId = scope === 'category' ? fd.get('targetCat') : scope === 'product' ? fd.get('targetProd') : '';
      const res = Store.createEventAndCoupon({
        title: fd.get('title'),
        message: fd.get('message'),
        bonusStickers: fd.get('bonusStickers'),
        colorTheme: fd.get('colorTheme'),
        createCoupon: form.querySelector('[name="createCoupon"]').checked,
        couponName: fd.get('couponName'),
        discountType: fd.get('discountType'),
        discountValue: fd.get('discountValue'),
        scope,
        targetId,
        directProductDiscountId: fd.get('directProductDiscountId'),
        directProductSalePrice: fd.get('directProductSalePrice'),
      });
      if (!res.ok) showToast(res.error, 'error');
      else showToast('이벤트 공지 및 일괄 지급을 완료했어요! 🎉', 'success');
      return;
    }

    if (form.id === 'add-student-form') {
      const fd = new FormData(form);
      const res = Store.addStudent({
        name: fd.get('name'),
        studentNumber: fd.get('studentNumber'),
        initialStickers: fd.get('initialStickers'),
        defaultPassword: fd.get('defaultPassword'),
      });
      if (!res.ok) showToast(res.error, 'error');
      else showToast(`${res.student.name} 학생을 추가했어요!`, 'success');
      return;
    }

    if (form.id === 'bulk-students-form') {
      const fd = new FormData(form);
      const res = Store.bulkAddStudents(fd.get('lines'), fd.get('defaultPassword'));
      if (!res.ok) {
        showToast(res.error, 'error');
      } else {
        ui.modal = null;
        render();
        showToast(`${res.added}명 등록 완료! (중복/오류 건너뜀: ${res.skipped}명)`, 'success');
      }
      return;
    }

    if (form.id === 'reset-pw-form') {
      const fd = new FormData(form);
      const res = Store.resetStudentPassword(form.dataset.stuId, fd.get('password'));
      if (!res.ok) showToast(res.error, 'error');
      else {
        ui.modal = null;
        render();
        showToast('학생 비밀번호를 변경했어요!', 'success');
      }
      return;
    }

    if (form.id === 'quick-sale-form') {
      const fd = new FormData(form);
      const res = Store.setProductDiscount(form.dataset.prodId, fd.get('salePrice'));
      if (!res.ok) showToast(res.error, 'error');
      else {
        ui.modal = null;
        render();
        showToast('할인 가격을 적용했어요! 🏷️', 'success');
      }
      return;
    }

    if (form.classList.contains('req-review-form')) {
      const fd = new FormData(form);
      Store.updateRequestStatus(form.dataset.reqId, fd.get('status'), fd.get('reply'));
      showToast('신청 답변을 저장했어요!', 'success');
      return;
    }

    if (form.id === 'settings-form') {
      const fd = new FormData(form);
      const res = Store.updateSettings({
        className: fd.get('className'),
        teacherPin: fd.get('teacherPin'),
      });
      if (res.ok) showToast('학급 설정을 저장했어요!', 'success');
    }
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'toggle-affordable') {
      ui.onlyAffordable = t.checked;
      render();
      return;
    }
    if (t.id === 'sort-select') {
      ui.sortBy = t.value;
      render();
      return;
    }
    if (t.id === 'cart-coupon-select') {
      ui.selectedCartCouponId = t.value;
      render();
      return;
    }
    if (t.id === 'toggle-create-coupon') {
      const box = document.getElementById('coupon-fields-box');
      if (box) box.classList.toggle('hidden', !t.checked);
      return;
    }
    if (t.id === 'cpn-scope') {
      const catWrap = document.getElementById('cpn-target-cat-wrap');
      const prodWrap = document.getElementById('cpn-target-prod-wrap');
      if (catWrap) catWrap.classList.toggle('hidden', t.value !== 'category');
      if (prodWrap) prodWrap.classList.toggle('hidden', t.value !== 'product');
      return;
    }
    if (t.id === 'prod-image-file' && t.files && t.files[0]) {
      const file = t.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          // Resize to lightweight 320px thumbnail so localStorage stays small
          const canvas = document.createElement('canvas');
          const maxDim = 320;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          ui.productFormImageData = canvas.toDataURL('image/jpeg', 0.8);
          render();
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
      return;
    }
    if (t.id === 'import-json-file' && t.files && t.files[0]) {
      const file = t.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        const res = Store.importBackupJson(reader.result);
        if (!res.ok) showToast(res.error, 'error');
        else showToast('백업 데이터를 성공적으로 불러왔어요!', 'success');
      };
      reader.readAsText(file, 'utf-8');
    }
  });

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'prod-price-range') {
      const num = document.getElementById('prod-price');
      const readout = document.getElementById('prod-price-readout');
      if (num) num.value = t.value;
      if (readout) readout.textContent = `${t.value}개`;
    } else if (t.id === 'prod-price') {
      const range = document.getElementById('prod-price-range');
      const readout = document.getElementById('prod-price-readout');
      const clamped = Math.min(50, Math.max(1, Number(t.value) || 1));
      if (range) range.value = clamped;
      if (readout) readout.textContent = `${clamped}개`;
    }
  });

  Store.subscribe(render);
  render();
})();
