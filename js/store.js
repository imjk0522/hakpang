/**
 * State management & business logic for Hakpang (학팡)
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'hakpang_db_v1';
  const SESSION_KEY = 'hakpang_session_v1';

  let db = null;
  let session = null; // { role: 'teacher' | 'student', studentId?: string, cart: Array<{ productId, qty }> }
  const listeners = new Set();

  function uid(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        db = JSON.parse(raw);
      }
    } catch (e) {
      console.error('DB load error:', e);
    }
    if (!db || !Array.isArray(db.students) || !Array.isArray(db.products)) {
      db = global.HakpangSeed.createDemoData();
      save();
    }

    try {
      const rawSession = localStorage.getItem(SESSION_KEY);
      if (rawSession) {
        session = JSON.parse(rawSession);
      }
    } catch (e) {
      session = null;
    }

    // Validate session student still exists
    if (session && session.role === 'student') {
      const exists = db.students.some((s) => s.id === session.studentId);
      if (!exists) session = null;
    }
    if (session && !Array.isArray(session.cart)) {
      session.cart = [];
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (e) {
      console.error('DB save error (storage quota?):', e);
      alert('저장 공간이 부족해요! 백업을 내려받거나 불필요한 큰 이미지를 줄여주세요.');
    }
  }

  function saveSession() {
    try {
      if (session) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch (e) {
      console.error('Session save error:', e);
    }
  }

  function notify() {
    listeners.forEach((fn) => {
      try {
        fn();
      } catch (e) {
        console.error(e);
      }
    });
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getDb() {
    return db;
  }

  function getSession() {
    return session;
  }

  function getCurrentStudent() {
    if (!session || session.role !== 'student') return null;
    return db.students.find((s) => s.id === session.studentId) || null;
  }

  function isTeacher() {
    return Boolean(session && session.role === 'teacher');
  }

  // --- Auth ---
  function registerStudent({ name, studentNumber, nickname, password }) {
    const cleanName = String(name || '').trim();
    const cleanNum = String(studentNumber || '').trim();
    const cleanNick = String(nickname || '').trim();
    const cleanPw = String(password || '').trim();

    if (!cleanName || !cleanNum || !cleanNick || !cleanPw) {
      return { ok: false, error: '이름, 학번, 별명, 비밀번호를 모두 입력해 주세요!' };
    }
    if (cleanPw === (db.teacherPin || '0000') && cleanName === '선생님') {
      return { ok: false, error: '학생 계정에는 다른 이름과 비밀번호를 사용해 주세요.' };
    }

    const WELCOME_BONUS = 15;
    const monthKey = global.HakpangSeed.currentMonthKey();
    const nowIso = new Date().toISOString();

    // Check if teacher pre-registered this student (same name + studentNumber, unregistered)
    const preAdded = db.students.find(
      (s) => s.studentNumber === cleanNum && s.name === cleanName && !s.registered
    );
    if (preAdded) {
      preAdded.nickname = cleanNick;
      preAdded.password = cleanPw;
      preAdded.registered = true;
      preAdded.stickers = (preAdded.stickers || 0) + WELCOME_BONUS;
      preAdded.totalEarned = (preAdded.totalEarned || 0) + WELCOME_BONUS;
      if (!preAdded.monthlyEarned) preAdded.monthlyEarned = {};
      preAdded.monthlyEarned[monthKey] = (preAdded.monthlyEarned[monthKey] || 0) + WELCOME_BONUS;
      db.stickerLogs.unshift({
        id: uid('slog'),
        studentId: preAdded.id,
        studentName: preAdded.name,
        studentNumber: preAdded.studentNumber,
        amount: WELCOME_BONUS,
        reason: '회원가입 기념 선물 (일 년간 잘 지내보자!)',
        createdAt: nowIso,
      });
      save();
      session = { role: 'student', studentId: preAdded.id, cart: [] };
      saveSession();
      notify();
      return { ok: true, student: preAdded, linked: true, bonusStickers: WELCOME_BONUS };
    }

    if (db.students.some((s) => s.studentNumber === cleanNum)) {
      return { ok: false, error: '이미 가입된 학번이에요! 로그인하거나 선생님께 확인해 주세요.' };
    }
    if (db.students.some((s) => s.name === cleanName && s.password === cleanPw)) {
      return { ok: false, error: '같은 이름과 비밀번호를 쓰는 친구가 있어요. 다른 비밀번호를 써 주세요!' };
    }

    const newStudent = {
      id: uid('stu'),
      studentNumber: cleanNum,
      name: cleanName,
      nickname: cleanNick,
      password: cleanPw,
      stickers: WELCOME_BONUS,
      totalEarned: WELCOME_BONUS,
      totalSpent: 0,
      monthlyEarned: { [monthKey]: WELCOME_BONUS },
      purchaseCount: 0,
      registered: true,
      createdAt: nowIso,
    };
    db.students.push(newStudent);
    db.stickerLogs.unshift({
      id: uid('slog'),
      studentId: newStudent.id,
      studentName: newStudent.name,
      studentNumber: newStudent.studentNumber,
      amount: WELCOME_BONUS,
      reason: '회원가입 기념 선물 (일 년간 잘 지내보자!)',
      createdAt: nowIso,
    });
    save();
    session = { role: 'student', studentId: newStudent.id, cart: [] };
    saveSession();
    notify();
    return { ok: true, student: newStudent, linked: false, bonusStickers: WELCOME_BONUS };
  }

  function login({ name, password, forceTeacher = false }) {
    const cleanName = String(name || '').trim();
    const cleanPw = String(password || '').trim();
    const teacherPin = db.teacherPin || '0000';

    if (forceTeacher) {
      if (cleanPw !== teacherPin) {
        return { ok: false, error: `선생님 비밀번호가 틀렸어요! (기본 비밀번호: ${teacherPin})` };
      }
      session = { role: 'teacher', cart: [] };
      saveSession();
      notify();
      return { ok: true, role: 'teacher' };
    }

    if (!cleanName || !cleanPw) {
      return { ok: false, error: '이름과 비밀번호를 모두 입력해 주세요!' };
    }

    // Allow entering teacher mode from main login if name is 선생님/교사 and password is teacherPin
    if ((cleanName === '선생님' || cleanName === '교사' || cleanName === 'teacher') && cleanPw === teacherPin) {
      session = { role: 'teacher', cart: [] };
      saveSession();
      notify();
      return { ok: true, role: 'teacher' };
    }

    const student = db.students.find((s) => s.name === cleanName && s.password === cleanPw);
    if (!student) {
      const nameExists = db.students.find((s) => s.name === cleanName);
      if (nameExists && !nameExists.registered) {
        return {
          ok: false,
          error: '선생님이 등록한 학생이에요! 먼저 [회원가입]에서 별명과 비밀번호를 만들어 주세요.',
        };
      }
      return { ok: false, error: '이름 또는 비밀번호가 맞지 않아요. 다시 확인해 주세요!' };
    }

    session = { role: 'student', studentId: student.id, cart: [] };
    saveSession();
    notify();
    return { ok: true, role: 'student', student };
  }

  function logout() {
    session = null;
    saveSession();
    notify();
  }

  // --- Cart & Purchasing ---
  function getEffectivePrice(product) {
    if (!product) return 0;
    const base = Number(product.price) || 1;
    if (product.salePrice != null && product.salePrice > 0 && product.salePrice < base) {
      return Number(product.salePrice);
    }
    return base;
  }

  function addToCart(productId, qty = 1) {
    if (!session || session.role !== 'student') {
      return { ok: false, error: '학생으로 로그인하면 장바구니에 담을 수 있어요!' };
    }
    const product = db.products.find((p) => p.id === productId);
    if (!product) return { ok: false, error: '상품을 찾을 수 없어요.' };
    if (product.stock <= 0) return { ok: false, error: '아쉽지만 다 팔렸어요! (품절)' };

    const existing = session.cart.find((c) => c.productId === productId);
    const nextQty = (existing ? existing.qty : 0) + qty;
    if (nextQty > product.stock) {
      return { ok: false, error: `남은 개수가 ${product.stock}개뿐이에요!` };
    }
    if (existing) {
      existing.qty = nextQty;
    } else {
      session.cart.push({ productId, qty });
    }
    saveSession();
    notify();
    return { ok: true };
  }

  function updateCartQty(productId, qty) {
    if (!session || session.role !== 'student') return;
    const product = db.products.find((p) => p.id === productId);
    if (qty <= 0) {
      session.cart = session.cart.filter((c) => c.productId !== productId);
    } else {
      const item = session.cart.find((c) => c.productId === productId);
      if (item && product) {
        item.qty = Math.min(qty, Math.max(1, product.stock));
      }
    }
    saveSession();
    notify();
  }

  function removeFromCart(productId) {
    if (!session) return;
    session.cart = session.cart.filter((c) => c.productId !== productId);
    saveSession();
    notify();
  }

  function clearCart() {
    if (!session) return;
    session.cart = [];
    saveSession();
    notify();
  }

  function getAvailableCouponsForStudent(studentId) {
    return db.coupons.filter((c) => !Array.isArray(c.usedBy) || !c.usedBy.includes(studentId));
  }

  function calculateCouponDiscount(coupon, lineItems) {
    // lineItems: Array<{ product, qty, unitPrice }>
    if (!coupon) return { eligibleSubtotal: 0, discount: 0 };
    let eligibleSubtotal = 0;
    lineItems.forEach(({ product, qty, unitPrice }) => {
      const matches =
        coupon.scope === 'all' ||
        (coupon.scope === 'category' && product.category === coupon.targetId) ||
        (coupon.scope === 'product' && product.id === coupon.targetId);
      if (matches) {
        eligibleSubtotal += unitPrice * qty;
      }
    });
    if (eligibleSubtotal <= 0) return { eligibleSubtotal: 0, discount: 0 };

    let discount = 0;
    if (coupon.discountType === 'percent') {
      discount = Math.max(1, Math.round((eligibleSubtotal * coupon.discountValue) / 100));
    } else {
      discount = Number(coupon.discountValue) || 0;
    }
    discount = Math.min(eligibleSubtotal, discount);
    return { eligibleSubtotal, discount };
  }

  function checkoutCart(couponId = '') {
    const student = getCurrentStudent();
    if (!student) return { ok: false, error: '학생 로그인 후 구매할 수 있어요.' };
    if (!session.cart.length) return { ok: false, error: '장바구니가 비어 있어요!' };

    const lineItems = [];
    for (const cartItem of session.cart) {
      const product = db.products.find((p) => p.id === cartItem.productId);
      if (!product) return { ok: false, error: '존재하지 않는 상품이 포함되어 있어요.' };
      if (product.stock < cartItem.qty) {
        return { ok: false, error: `'${product.name}'의 남은 개수가 부족해요! (남은 개수: ${product.stock}개)` };
      }
      lineItems.push({
        product,
        qty: cartItem.qty,
        unitPrice: getEffectivePrice(product),
      });
    }

    const subtotal = lineItems.reduce((sum, li) => sum + li.unitPrice * li.qty, 0);
    let coupon = null;
    let discountAmount = 0;

    if (couponId) {
      coupon = db.coupons.find((c) => c.id === couponId);
      if (!coupon) return { ok: false, error: '선택한 쿠폰을 찾을 수 없어요.' };
      if (coupon.usedBy && coupon.usedBy.includes(student.id)) {
        return { ok: false, error: '이미 사용한 쿠폰이에요!' };
      }
      const calc = calculateCouponDiscount(coupon, lineItems);
      if (calc.eligibleSubtotal <= 0) {
        return { ok: false, error: `이 쿠폰은 [${coupon.targetName}] 상품에만 쓸 수 있어요!` };
      }
      discountAmount = calc.discount;
    }

    const totalPaid = Math.max(0, subtotal - discountAmount);
    if (student.stickers < totalPaid) {
      const short = totalPaid - student.stickers;
      return {
        ok: false,
        error: `스티커가 ${short}개 부족해요! (보유: ${student.stickers}개 / 필요: ${totalPaid}개)`,
      };
    }

    // Commit transaction
    student.stickers -= totalPaid;
    student.totalSpent += totalPaid;
    student.purchaseCount += lineItems.reduce((sum, li) => sum + li.qty, 0);

    lineItems.forEach(({ product, qty }) => {
      product.stock -= qty;
      product.soldCount = (product.soldCount || 0) + qty;
    });

    if (coupon && discountAmount > 0) {
      if (!Array.isArray(coupon.usedBy)) coupon.usedBy = [];
      coupon.usedBy.push(student.id);
    }

    const order = {
      id: uid('ord'),
      studentId: student.id,
      studentName: student.name,
      studentNumber: student.studentNumber,
      items: lineItems.map(({ product, qty, unitPrice }) => ({
        productId: product.id,
        name: product.name,
        emoji: product.emoji,
        qty,
        unitPrice,
      })),
      subtotal,
      discountAmount,
      totalPaid,
      couponName: coupon && discountAmount > 0 ? coupon.name : '',
      delivered: false,
      createdAt: new Date().toISOString(),
    };
    db.orders.unshift(order);

    session.cart = [];
    save();
    saveSession();
    notify();
    return { ok: true, order };
  }

  function buySingleNow(productId, couponId = '') {
    const student = getCurrentStudent();
    if (!student) return { ok: false, error: '학생 로그인 후 구매할 수 있어요.' };
    const product = db.products.find((p) => p.id === productId);
    if (!product) return { ok: false, error: '상품을 찾을 수 없어요.' };
    if (product.stock < 1) return { ok: false, error: '품절된 상품이에요!' };

    const unitPrice = getEffectivePrice(product);
    const lineItems = [{ product, qty: 1, unitPrice }];
    let coupon = null;
    let discountAmount = 0;

    if (couponId) {
      coupon = db.coupons.find((c) => c.id === couponId);
      if (coupon && (!coupon.usedBy || !coupon.usedBy.includes(student.id))) {
        const calc = calculateCouponDiscount(coupon, lineItems);
        if (calc.eligibleSubtotal <= 0) {
          return { ok: false, error: `이 쿠폰은 [${coupon.targetName}] 상품에만 쓸 수 있어요!` };
        }
        discountAmount = calc.discount;
      }
    }

    const totalPaid = Math.max(0, unitPrice - discountAmount);
    if (student.stickers < totalPaid) {
      return {
        ok: false,
        error: `스티커가 ${totalPaid - student.stickers}개 더 필요해요!`,
      };
    }

    student.stickers -= totalPaid;
    student.totalSpent += totalPaid;
    student.purchaseCount += 1;
    product.stock -= 1;
    product.soldCount = (product.soldCount || 0) + 1;

    if (coupon && discountAmount > 0) {
      if (!Array.isArray(coupon.usedBy)) coupon.usedBy = [];
      coupon.usedBy.push(student.id);
    }

    const order = {
      id: uid('ord'),
      studentId: student.id,
      studentName: student.name,
      studentNumber: student.studentNumber,
      items: [{ productId: product.id, name: product.name, emoji: product.emoji, qty: 1, unitPrice }],
      subtotal: unitPrice,
      discountAmount,
      totalPaid,
      couponName: coupon && discountAmount > 0 ? coupon.name : '',
      delivered: false,
      createdAt: new Date().toISOString(),
    };
    db.orders.unshift(order);
    save();
    notify();
    return { ok: true, order };
  }

  // --- Student Requests ---
  function submitProductRequest({ itemName, suggestedPrice, reason }) {
    const student = getCurrentStudent();
    if (!student) return { ok: false, error: '학생 로그인 후 신청할 수 있어요.' };
    const cleanName = String(itemName || '').trim();
    const cleanReason = String(reason || '').trim();
    if (!cleanName || !cleanReason) {
      return { ok: false, error: '신청할 물건 이름과 이유를 모두 적어 주세요!' };
    }
    const price = suggestedPrice ? Math.min(50, Math.max(1, Number(suggestedPrice) || 10)) : null;

    const req = {
      id: uid('req'),
      studentId: student.id,
      studentName: student.name,
      studentNumber: student.studentNumber,
      itemName: cleanName,
      suggestedPrice: price,
      reason: cleanReason,
      status: 'pending',
      teacherReply: '',
      createdAt: new Date().toISOString(),
    };
    db.requests.unshift(req);
    save();
    notify();
    return { ok: true, request: req };
  }

  // --- Teacher Actions ---
  function addStudent({ name, studentNumber, initialStickers = 0, defaultPassword = '' }) {
    if (!isTeacher()) return { ok: false, error: '선생님만 사용할 수 있어요.' };
    const cleanName = String(name || '').trim();
    const cleanNum = String(studentNumber || '').trim();
    if (!cleanName || !cleanNum) {
      return { ok: false, error: '학생 이름과 학번을 모두 입력해 주세요.' };
    }
    if (db.students.some((s) => s.studentNumber === cleanNum)) {
      return { ok: false, error: `학번 '${cleanNum}' 학생이 이미 있어요.` };
    }

    const monthKey = global.HakpangSeed.currentMonthKey();
    const initCount = Math.max(0, Number(initialStickers) || 0);
    const hasPw = String(defaultPassword || '').trim().length > 0;

    const student = {
      id: uid('stu'),
      studentNumber: cleanNum,
      name: cleanName,
      nickname: cleanName,
      password: hasPw ? String(defaultPassword).trim() : '',
      stickers: initCount,
      totalEarned: initCount,
      totalSpent: 0,
      monthlyEarned: { [monthKey]: initCount },
      purchaseCount: 0,
      registered: hasPw,
      createdAt: new Date().toISOString(),
    };
    db.students.push(student);

    if (initCount > 0) {
      db.stickerLogs.unshift({
        id: uid('slog'),
        studentId: student.id,
        studentName: student.name,
        studentNumber: student.studentNumber,
        amount: initCount,
        reason: '신규 등록 기본 스티커',
        createdAt: new Date().toISOString(),
      });
    }

    save();
    notify();
    return { ok: true, student };
  }

  function bulkAddStudents(text, defaultPassword = '') {
    if (!isTeacher()) return { ok: false, error: '선생님만 사용할 수 있어요.' };
    const lines = String(text || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) return { ok: false, error: '추가할 학생 명단을 입력해 주세요.' };

    let added = 0;
    let skipped = 0;
    const monthKey = global.HakpangSeed.currentMonthKey();
    const hasPw = String(defaultPassword || '').trim().length > 0;

    lines.forEach((line) => {
      // Supports "40101 김민준" or "40101, 김민준" or "김민준 40101" or tab-separated from Excel
      const parts = line.split(/[\t,]+|\s+/).map((p) => p.trim()).filter(Boolean);
      if (parts.length < 2) {
        skipped++;
        return;
      }
      let num = parts[0];
      let name = parts[1];
      // If first column is Hangul name and second is digits
      if (!/^\d+$/.test(num) && /^\d+$/.test(name)) {
        [num, name] = [name, num];
      }
      if (!num || !name || db.students.some((s) => s.studentNumber === num)) {
        skipped++;
        return;
      }
      db.students.push({
        id: uid('stu'),
        studentNumber: num,
        name,
        nickname: name,
        password: hasPw ? String(defaultPassword).trim() : '',
        stickers: 0,
        totalEarned: 0,
        totalSpent: 0,
        monthlyEarned: { [monthKey]: 0 },
        purchaseCount: 0,
        registered: hasPw,
        createdAt: new Date().toISOString(),
      });
      added++;
    });

    save();
    notify();
    return { ok: true, added, skipped };
  }

  function deleteStudent(studentId) {
    if (!isTeacher()) return;
    db.students = db.students.filter((s) => s.id !== studentId);
    save();
    notify();
  }

  function resetStudentPassword(studentId, newPassword) {
    if (!isTeacher()) return { ok: false, error: '권한이 없습니다.' };
    const stu = db.students.find((s) => s.id === studentId);
    if (!stu) return { ok: false, error: '학생을 찾지 못했어요.' };
    const pw = String(newPassword || '').trim();
    if (!pw) return { ok: false, error: '새 비밀번호를 입력해 주세요.' };
    stu.password = pw;
    stu.registered = true;
    save();
    notify();
    return { ok: true };
  }

  function awardStickers({ studentIds, amount, reason }) {
    if (!isTeacher()) return { ok: false, error: '선생님만 적립할 수 있어요.' };
    const num = Math.trunc(Number(amount));
    if (!num || !Number.isFinite(num)) {
      return { ok: false, error: '적립할 스티커 개수를 입력해 주세요.' };
    }
    if (!Array.isArray(studentIds) || !studentIds.length) {
      return { ok: false, error: '스티커를 줄 학생을 1명 이상 선택해 주세요!' };
    }
    const cleanReason = String(reason || '').trim() || (num > 0 ? '선생님 칭찬 스티커' : '스티커 조정');
    const monthKey = global.HakpangSeed.currentMonthKey();
    const nowIso = new Date().toISOString();

    let count = 0;
    studentIds.forEach((id) => {
      const stu = db.students.find((s) => s.id === id);
      if (!stu) return;
      const nextBalance = Math.max(0, stu.stickers + num);
      const actualDelta = nextBalance - stu.stickers;
      stu.stickers = nextBalance;
      if (num > 0) {
        stu.totalEarned += num;
        if (!stu.monthlyEarned) stu.monthlyEarned = {};
        stu.monthlyEarned[monthKey] = (stu.monthlyEarned[monthKey] || 0) + num;
      }
      db.stickerLogs.unshift({
        id: uid('slog'),
        studentId: stu.id,
        studentName: stu.name,
        studentNumber: stu.studentNumber,
        amount: num > 0 ? num : actualDelta,
        reason: cleanReason,
        createdAt: nowIso,
      });
      count++;
    });

    save();
    notify();
    return { ok: true, count };
  }

  function saveProduct(payload) {
    if (!isTeacher()) return { ok: false, error: '선생님만 상품을 관리할 수 있어요.' };
    const name = String(payload.name || '').trim();
    const price = Math.trunc(Number(payload.price));
    const stock = Math.max(0, Math.trunc(Number(payload.stock) || 0));
    const salePriceRaw = payload.salePrice !== '' && payload.salePrice != null ? Math.trunc(Number(payload.salePrice)) : null;

    if (!name) return { ok: false, error: '상품 이름을 입력해 주세요!' };
    if (!Number.isFinite(price) || price < 1 || price > 50) {
      return { ok: false, error: '물건 가격은 스티커 1~50개 사이로 정해야 해요!' };
    }
    let salePrice = null;
    if (salePriceRaw !== null && Number.isFinite(salePriceRaw) && salePriceRaw > 0) {
      if (salePriceRaw < 1 || salePriceRaw >= price) {
        return { ok: false, error: '할인 가격은 원래 가격보다 작고 1개 이상이어야 해요!' };
      }
      salePrice = salePriceRaw;
    }

    if (payload.id) {
      const prod = db.products.find((p) => p.id === payload.id);
      if (!prod) return { ok: false, error: '수정할 상품을 찾을 수 없어요.' };
      prod.name = name;
      prod.category = payload.category || 'snack';
      prod.price = price;
      prod.salePrice = salePrice;
      prod.stock = stock;
      prod.emoji = payload.emoji || '🎁';
      prod.imageData = payload.imageData || '';
      prod.description = String(payload.description || '').trim();
      prod.isRocket = Boolean(payload.isRocket);
    } else {
      db.products.unshift({
        id: uid('prod'),
        name,
        category: payload.category || 'snack',
        price,
        salePrice,
        stock,
        emoji: payload.emoji || '🎁',
        imageData: payload.imageData || '',
        description: String(payload.description || '').trim(),
        isRocket: Boolean(payload.isRocket),
        soldCount: 0,
        createdAt: new Date().toISOString(),
      });
    }

    save();
    notify();
    return { ok: true };
  }

  function deleteProduct(productId) {
    if (!isTeacher()) return;
    db.products = db.products.filter((p) => p.id !== productId);
    save();
    notify();
  }

  function setProductDiscount(productId, salePrice) {
    if (!isTeacher()) return { ok: false, error: '권한이 없습니다.' };
    const prod = db.products.find((p) => p.id === productId);
    if (!prod) return { ok: false, error: '상품을 찾을 수 없어요.' };
    if (salePrice === null || salePrice === '' || Number(salePrice) === 0) {
      prod.salePrice = null;
    } else {
      const sp = Math.trunc(Number(salePrice));
      if (sp < 1 || sp >= prod.price) {
        return { ok: false, error: `할인 가격은 1 ~ ${prod.price - 1}개 사이여야 해요!` };
      }
      prod.salePrice = sp;
    }
    save();
    notify();
    return { ok: true };
  }

  function createEventAndCoupon({
    title,
    message,
    bonusStickers = 0,
    colorTheme = 'blue',
    createCoupon = false,
    couponName = '',
    discountType = 'fixed',
    discountValue = 2,
    scope = 'all',
    targetId = '',
    directProductDiscountId = '',
    directProductSalePrice = '',
  }) {
    if (!isTeacher()) return { ok: false, error: '선생님만 생성할 수 있어요.' };
    const cleanTitle = String(title || '').trim();
    const cleanMsg = String(message || '').trim();
    if (!cleanTitle || !cleanMsg) {
      return { ok: false, error: '이벤트 제목과 공지 내용을 입력해 주세요!' };
    }

    const bonus = Math.max(0, Math.trunc(Number(bonusStickers) || 0));
    const nowIso = new Date().toISOString();
    const monthKey = global.HakpangSeed.currentMonthKey();

    // 1. Optional direct product sale
    if (directProductDiscountId && directProductSalePrice !== '') {
      const res = setProductDiscount(directProductDiscountId, directProductSalePrice);
      if (!res.ok) return res;
    }

    // 2. Create Event Notice
    const evt = {
      id: uid('evt'),
      title: cleanTitle,
      message: cleanMsg,
      bonusStickers: bonus,
      badgeText: createCoupon ? '쿠폰 일괄지급' : bonus > 0 ? `전원 +${bonus}스티커` : '학급 공지',
      colorTheme,
      createdAt: nowIso,
    };
    db.events.unshift(evt);

    // 3. Award bonus stickers to all students if > 0
    if (bonus > 0) {
      db.students.forEach((stu) => {
        stu.stickers += bonus;
        stu.totalEarned += bonus;
        if (!stu.monthlyEarned) stu.monthlyEarned = {};
        stu.monthlyEarned[monthKey] = (stu.monthlyEarned[monthKey] || 0) + bonus;
        db.stickerLogs.unshift({
          id: uid('slog'),
          studentId: stu.id,
          studentName: stu.name,
          studentNumber: stu.studentNumber,
          amount: bonus,
          reason: `[이벤트] ${cleanTitle}`,
          createdAt: nowIso,
        });
      });
    }

    // 4. Create & distribute coupon to all students
    let createdCoupon = null;
    if (createCoupon) {
      const cName = String(couponName || '').trim() || cleanTitle;
      const dVal = Math.max(1, Math.trunc(Number(discountValue) || 1));
      let targetName = '모든 상품';
      if (scope === 'category') {
        const cat = global.HakpangSeed.CATEGORIES.find((c) => c.id === targetId);
        targetName = cat ? cat.name : '선택 카테고리';
      } else if (scope === 'product') {
        const prod = db.products.find((p) => p.id === targetId);
        targetName = prod ? prod.name : '선택 상품';
      }

      createdCoupon = {
        id: uid('cpn'),
        name: cName,
        discountType,
        discountValue: discountType === 'percent' ? Math.min(90, dVal) : Math.min(50, dVal),
        scope,
        targetId,
        targetName,
        description: `${targetName} 구매 시 ${discountType === 'percent' ? `${Math.min(90, dVal)}%` : `스티커 ${Math.min(50, dVal)}개`} 할인!`,
        usedBy: [],
        createdAt: nowIso,
      };
      db.coupons.unshift(createdCoupon);
    }

    save();
    notify();
    return { ok: true, event: evt, coupon: createdCoupon, bonusCount: bonus > 0 ? db.students.length : 0 };
  }

  function deleteEvent(eventId) {
    if (!isTeacher()) return;
    db.events = db.events.filter((e) => e.id !== eventId);
    save();
    notify();
  }

  function deleteCoupon(couponId) {
    if (!isTeacher()) return;
    db.coupons = db.coupons.filter((c) => c.id !== couponId);
    save();
    notify();
  }

  function toggleOrderDelivered(orderId) {
    if (!isTeacher()) return;
    const ord = db.orders.find((o) => o.id === orderId);
    if (!ord) return;
    ord.delivered = !ord.delivered;
    save();
    notify();
  }

  function updateRequestStatus(requestId, status, teacherReply) {
    if (!isTeacher()) return;
    const req = db.requests.find((r) => r.id === requestId);
    if (!req) return;
    req.status = status;
    req.teacherReply = String(teacherReply || '').trim();
    save();
    notify();
  }

  function updateSettings({ className, teacherPin }) {
    if (!isTeacher()) return { ok: false, error: '권한이 없습니다.' };
    if (className !== undefined && String(className).trim()) {
      db.className = String(className).trim();
    }
    if (teacherPin !== undefined && String(teacherPin).trim()) {
      db.teacherPin = String(teacherPin).trim();
    }
    save();
    notify();
    return { ok: true };
  }

  // --- Hall of Fame ---
  function getHallOfFame() {
    const monthKey = global.HakpangSeed.currentMonthKey();
    const list = db.students.slice();

    const monthlyTop = list
      .map((s) => ({
        ...s,
        score: (s.monthlyEarned && s.monthlyEarned[monthKey]) || 0,
      }))
      .sort((a, b) => b.score - a.score || b.totalEarned - a.totalEarned)
      .slice(0, 5);

    const totalTop = list
      .map((s) => ({ ...s, score: s.totalEarned || 0 }))
      .sort((a, b) => b.score - a.score || b.stickers - a.stickers)
      .slice(0, 5);

    const spendingTop = list
      .map((s) => ({ ...s, score: s.totalSpent || 0 }))
      .sort((a, b) => b.score - a.score || b.purchaseCount - a.purchaseCount)
      .slice(0, 5);

    return { monthKey, monthlyTop, totalTop, spendingTop };
  }

  // --- Backup & Exports ---
  function exportBackupJson() {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `학팡_백업_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 200);
  }

  function importBackupJson(jsonText) {
    try {
      const parsed = JSON.parse(jsonText);
      if (!parsed || !Array.isArray(parsed.students) || !Array.isArray(parsed.products)) {
        return { ok: false, error: '올바른 학팡 백업 파일이 아니에요.' };
      }
      db = parsed;
      save();
      notify();
      return { ok: true };
    } catch (e) {
      return { ok: false, error: '백업 파일을 읽는 중 오류가 발생했어요.' };
    }
  }

  function resetDatabase(mode = 'demo', className = '') {
    if (mode === 'blank') {
      db = global.HakpangSeed.createBlankData(className);
    } else {
      db = global.HakpangSeed.createDemoData();
    }
    save();
    notify();
  }

  function buildStudentRows() {
    const monthKey = global.HakpangSeed.currentMonthKey();
    const header = [
      '학번',
      '이름',
      '별명',
      '가입여부',
      '현재 보유 스티커',
      `이달(${monthKey}) 적립 스티커`,
      '누적 적립 스티커',
      '누적 사용 스티커',
      '총 구매 횟수',
    ];
    const rows = db.students
      .slice()
      .sort((a, b) => String(a.studentNumber).localeCompare(String(b.studentNumber), 'ko'))
      .map((s) => [
        s.studentNumber,
        s.name,
        s.nickname,
        s.registered ? '가입완료' : '미가입(선생님등록)',
        s.stickers,
        (s.monthlyEarned && s.monthlyEarned[monthKey]) || 0,
        s.totalEarned,
        s.totalSpent,
        s.purchaseCount,
      ]);
    return [header, ...rows];
  }

  function buildProductRows() {
    const catMap = Object.fromEntries(global.HakpangSeed.CATEGORIES.map((c) => [c.id, c.name]));
    const header = ['상품명', '카테고리', '원래 가격(스티커)', '할인 가격(스티커)', '현재 판매가', '남은 재고', '누적 판매량', '설명'];
    const rows = db.products.map((p) => [
      p.name,
      catMap[p.category] || p.category,
      p.price,
      p.salePrice ? p.salePrice : '-',
      getEffectivePrice(p),
      p.stock,
      p.soldCount || 0,
      p.description || '',
    ]);
    return [header, ...rows];
  }

  function buildOrderRows() {
    const header = ['구매일시', '학번', '이름', '구매 상품', '원래 금액', '쿠폰 할인', '결제 스티커', '사용 쿠폰', '전달 상태'];
    const rows = db.orders.map((o) => [
      new Date(o.createdAt).toLocaleString('ko-KR'),
      o.studentNumber,
      o.studentName,
      o.items.map((i) => `${i.name} x${i.qty}`).join(', '),
      o.subtotal,
      o.discountAmount,
      o.totalPaid,
      o.couponName || '-',
      o.delivered ? '전달완료' : '전달대기',
    ]);
    return [header, ...rows];
  }

  function buildRequestRows() {
    const statusMap = {
      pending: '검토중',
      planned: '입고예정',
      added: '입고완료',
      rejected: '입고보류',
    };
    const header = ['신청일시', '학번', '이름', '신청 상품명', '희망 가격', '신청 이유', '상태', '선생님 답변'];
    const rows = db.requests.map((r) => [
      new Date(r.createdAt).toLocaleString('ko-KR'),
      r.studentNumber,
      r.studentName,
      r.itemName,
      r.suggestedPrice || '-',
      r.reason,
      statusMap[r.status] || r.status,
      r.teacherReply || '-',
    ]);
    return [header, ...rows];
  }

  function exportAllExcel() {
    const dateStr = new Date().toISOString().slice(0, 10);
    global.HakpangExport.downloadXlsx(`학팡_학급경영_리포트_${dateStr}.xlsx`, [
      { name: '학생 스티커 현황', rows: buildStudentRows() },
      { name: '상품 목록', rows: buildProductRows() },
      { name: '구매 내역', rows: buildOrderRows() },
      { name: '상품 신청 목록', rows: buildRequestRows() },
    ]);
  }

  function exportCsv(type) {
    const dateStr = new Date().toISOString().slice(0, 10);
    if (type === 'students') {
      global.HakpangExport.downloadCsv(`학팡_학생포인트_${dateStr}.csv`, buildStudentRows());
    } else if (type === 'products') {
      global.HakpangExport.downloadCsv(`학팡_상품목록_${dateStr}.csv`, buildProductRows());
    } else if (type === 'orders') {
      global.HakpangExport.downloadCsv(`학팡_구매내역_${dateStr}.csv`, buildOrderRows());
    }
  }

  load();

  global.HakpangStore = {
    subscribe,
    getDb,
    getSession,
    getCurrentStudent,
    isTeacher,
    registerStudent,
    login,
    logout,
    getEffectivePrice,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    getAvailableCouponsForStudent,
    calculateCouponDiscount,
    checkoutCart,
    buySingleNow,
    submitProductRequest,
    addStudent,
    bulkAddStudents,
    deleteStudent,
    resetStudentPassword,
    awardStickers,
    saveProduct,
    deleteProduct,
    setProductDiscount,
    createEventAndCoupon,
    deleteEvent,
    deleteCoupon,
    toggleOrderDelivered,
    updateRequestStatus,
    updateSettings,
    getHallOfFame,
    exportBackupJson,
    importBackupJson,
    resetDatabase,
    exportAllExcel,
    exportCsv,
  };
})(window);
