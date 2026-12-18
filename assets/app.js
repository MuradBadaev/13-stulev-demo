(() => {
  'use strict';

  const PHONE = '79389153055';
  const WA_DEFAULT_TEXT = 'Здравствуйте! Хочу сделать заказ в кафе «13 стульев».';
  const STORAGE_KEY = 'stulev13_cart_v1';
  const COMMENT_KEY = 'stulev13_comment_v1';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Ссылки WhatsApp ---------- */
  document.querySelectorAll('[data-wa]').forEach((link) => {
    link.href = `https://wa.me/${PHONE}?text=${encodeURIComponent(WA_DEFAULT_TEXT)}`;
    link.target = '_blank';
    link.rel = 'noopener';
  });

  /* ---------- Шапка при прокрутке ---------- */
  const header = document.getElementById('site-header');
  const onHeaderScroll = () => {
    header.classList.toggle('is-scrolled', window.scrollY > 24);
  };
  onHeaderScroll();
  window.addEventListener('scroll', onHeaderScroll, { passive: true });

  /* ---------- Данные меню из разметки ---------- */
  const menuItems = Array.from(document.querySelectorAll('.menu-item'));
  const MENU = new Map();
  menuItems.forEach((li) => {
    const { id, name, price } = li.dataset;
    if (id && name && price !== undefined) {
      MENU.set(id, { id, name, price: Number(price) });
    }
  });

  const rubFmt = new Intl.NumberFormat('ru-RU');
  const formatRub = (value) => `${rubFmt.format(value)} ₽`;

  /* ---------- Состояние корзины ---------- */
  let cart = loadCart();

  function loadCart() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      const clean = {};
      Object.keys(raw).forEach((id) => {
        const qty = Number(raw[id]);
        if (MENU.has(id) && Number.isFinite(qty) && qty > 0) {
          clean[id] = Math.min(99, Math.floor(qty));
        }
      });
      return clean;
    } catch (error) {
      return {};
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
      if (commentEl) localStorage.setItem(COMMENT_KEY, commentEl.value);
    } catch (error) {
      /* localStorage может быть недоступен — работаем без сохранения */
    }
  }

  const cartEntries = () => Object.keys(cart)
    .filter((id) => MENU.has(id))
    .map((id) => ({ ...MENU.get(id), qty: cart[id] }));

  const cartCount = () => Object.values(cart).reduce((sum, qty) => sum + qty, 0);
  const cartTotal = () => cartEntries().reduce((sum, item) => sum + item.price * item.qty, 0);

  /* ---------- Элементы интерфейса ---------- */
  const cartBar = document.getElementById('cart-bar');
  const cartBarCount = document.getElementById('cart-bar-count');
  const cartBarTotal = document.getElementById('cart-bar-total');
  const dialog = document.getElementById('cart-dialog');
  const cartList = document.getElementById('cart-list');
  const cartEmpty = document.getElementById('cart-empty');
  const cartTotalEl = document.getElementById('cart-total');
  const submitEl = document.getElementById('cart-submit');
  const commentEl = document.getElementById('cart-comment');
  const closeBtn = dialog ? dialog.querySelector('[data-cart-close]') : null;

  if (commentEl) {
    try {
      commentEl.value = localStorage.getItem(COMMENT_KEY) || '';
    } catch (error) {
      /* без сохранённого комментария */
    }
  }

  /* ---------- Текст заказа для WhatsApp ---------- */
  function buildOrderText() {
    const entries = cartEntries();
    if (entries.length === 0) return WA_DEFAULT_TEXT;

    const lines = ['Здравствуйте! Заказ с сайта-меню кафе «13 стульев»:', ''];
    entries.forEach((item) => {
      lines.push(`• ${item.name} — ${item.qty} × ${item.price} ₽ = ${item.price * item.qty} ₽`);
    });
    lines.push('', `Итого: ${cartTotal()} ₽`);

    const comment = commentEl ? commentEl.value.trim() : '';
    if (comment) lines.push('', `Комментарий: ${comment}`);
    return lines.join('\n');
  }

  const waOrderLink = () => `https://wa.me/${PHONE}?text=${encodeURIComponent(buildOrderText())}`;

  /* ---------- Отрисовка ---------- */
  function renderMenuControls() {
    menuItems.forEach((li) => {
      const qty = cart[li.dataset.id] || 0;
      const addBtn = li.querySelector('[data-add]');
      const stepper = li.querySelector('[data-stepper]');
      const count = li.querySelector('[data-count]');
      if (!addBtn || !stepper || !count) return;

      if (qty > 0) {
        addBtn.hidden = true;
        stepper.hidden = false;
        count.textContent = String(qty);
      } else {
        addBtn.hidden = false;
        stepper.hidden = true;
        count.textContent = '1';
      }
    });
  }

  let barHideTimer = null;
  function updateCartBar() {
    if (!cartBar) return;
    const count = cartCount();

    if (count > 0) {
      window.clearTimeout(barHideTimer);
      const wasHidden = cartBar.hidden;
      cartBar.hidden = false;
      cartBarCount.textContent = String(count);
      cartBarTotal.textContent = formatRub(cartTotal());
      document.body.classList.add('has-cart');
      if (wasHidden) {
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => cartBar.classList.add('is-visible'));
        });
      } else {
        cartBar.classList.add('is-visible');
      }
    } else {
      cartBar.classList.remove('is-visible');
      document.body.classList.remove('has-cart');
      window.clearTimeout(barHideTimer);
      barHideTimer = window.setTimeout(() => {
        if (cartCount() === 0) cartBar.hidden = true;
      }, 320);
    }
  }

  function createCartItem(item) {
    const li = document.createElement('li');
    li.className = 'cart-item';
    li.dataset.id = item.id;

    const info = document.createElement('div');
    info.className = 'cart-item__info';

    const name = document.createElement('span');
    name.className = 'cart-item__name';
    name.textContent = item.name;

    const price = document.createElement('span');
    price.className = 'cart-item__price';
    price.textContent = `${item.qty} × ${formatRub(item.price)} = ${formatRub(item.price * item.qty)}`;

    info.append(name, price);

    const stepper = document.createElement('div');
    stepper.className = 'stepper';

    const dec = document.createElement('button');
    dec.type = 'button';
    dec.className = 'stepper__btn';
    dec.dataset.dec = '';
    dec.setAttribute('aria-label', `Убрать одну порцию «${item.name}»`);
    dec.textContent = '−';

    const count = document.createElement('span');
    count.className = 'stepper__count';
    count.textContent = String(item.qty);

    const inc = document.createElement('button');
    inc.type = 'button';
    inc.className = 'stepper__btn';
    inc.dataset.inc = '';
    inc.setAttribute('aria-label', `Добавить ещё одну порцию «${item.name}»`);
    inc.textContent = '+';

    stepper.append(dec, count, inc);
    li.append(info, stepper);
    return li;
  }

  function renderCartDialog() {
    if (!cartList || !cartEmpty || !cartTotalEl || !submitEl) return;

    const active = document.activeElement;
    let focusInfo = null;
    if (active && cartList.contains(active)) {
      const activeItem = active.closest('.cart-item');
      if (activeItem) {
        focusInfo = {
          id: activeItem.dataset.id,
          action: active.hasAttribute('data-inc') ? 'inc' : active.hasAttribute('data-dec') ? 'dec' : null,
        };
      }
    }

    const entries = cartEntries();
    cartList.replaceChildren(...entries.map(createCartItem));
    cartEmpty.hidden = entries.length > 0;
    cartTotalEl.textContent = formatRub(cartTotal());

    if (entries.length === 0) {
      submitEl.setAttribute('aria-disabled', 'true');
      submitEl.setAttribute('tabindex', '-1');
      submitEl.setAttribute('href', '#');
    } else {
      submitEl.removeAttribute('aria-disabled');
      submitEl.removeAttribute('tabindex');
      submitEl.setAttribute('href', waOrderLink());
    }

    if (focusInfo) {
      const focusItem = cartList.querySelector(`.cart-item[data-id="${focusInfo.id}"]`);
      const selector = focusInfo.action === 'inc' ? '[data-inc]' : focusInfo.action === 'dec' ? '[data-dec]' : null;
      const nextBtn = focusItem && selector ? focusItem.querySelector(selector) : null;
      if (nextBtn) nextBtn.focus();
      else if (closeBtn) closeBtn.focus();
    }
  }

  function renderAll() {
    renderMenuControls();
    updateCartBar();
    renderCartDialog();
    saveCart();
  }

  /* ---------- Изменение количества ---------- */
  function changeQty(id, delta) {
    if (!MENU.has(id)) return;
    const current = cart[id] || 0;
    const next = Math.max(0, Math.min(99, current + delta));
    if (next === 0) delete cart[id];
    else cart[id] = next;
    renderAll();
  }

  document.addEventListener('click', (event) => {
    const addBtn = event.target.closest('[data-add]');
    if (addBtn) {
      const item = addBtn.closest('.menu-item');
      if (item) changeQty(item.dataset.id, 1);
      return;
    }

    const incBtn = event.target.closest('[data-inc]');
    if (incBtn) {
      const item = incBtn.closest('[data-id]');
      if (item) changeQty(item.dataset.id, 1);
      return;
    }

    const decBtn = event.target.closest('[data-dec]');
    if (decBtn) {
      const item = decBtn.closest('[data-id]');
      if (item) changeQty(item.dataset.id, -1);
    }
  });

  /* ---------- Корзина: открытие и закрытие ---------- */
  function openCart() {
    if (!dialog || dialog.open) return;
    renderCartDialog();
    dialog.showModal();
    document.body.classList.add('cart-open');
  }

  const openCartBtn = document.querySelector('[data-cart-open]');
  if (openCartBtn) openCartBtn.addEventListener('click', openCart);

  if (dialog) {
    if (closeBtn) closeBtn.addEventListener('click', () => dialog.close());

    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });

    dialog.addEventListener('close', () => {
      document.body.classList.remove('cart-open');
    });
  }

  if (commentEl && dialog) {
    commentEl.addEventListener('input', () => {
      if (cartCount() > 0 && submitEl) submitEl.setAttribute('href', waOrderLink());
      saveCart();
    });
  }

  /* ---------- Активная вкладка меню ---------- */
  const tabs = Array.from(document.querySelectorAll('.tab'));
  const groups = tabs
    .map((tab) => document.getElementById(tab.dataset.tab))
    .filter(Boolean);

  function setActiveTab(id) {
    tabs.forEach((tab) => {
      const isActive = tab.dataset.tab === id;
      tab.classList.toggle('is-active', isActive);
      if (isActive) tab.setAttribute('aria-current', 'true');
      else tab.removeAttribute('aria-current');
    });

    const activeTab = tabs.find((tab) => tab.dataset.tab === id);
    const scroller = activeTab ? activeTab.parentElement : null;
    if (activeTab && scroller && scroller.scrollWidth > scroller.clientWidth + 1) {
      const tabRect = activeTab.getBoundingClientRect();
      const scrollRect = scroller.getBoundingClientRect();
      if (tabRect.left < scrollRect.left || tabRect.right > scrollRect.right) {
        scroller.scrollTo({
          left: scroller.scrollLeft + (tabRect.left - scrollRect.left) - 24,
          behavior: reduceMotion ? 'auto' : 'smooth',
        });
      }
    }
  }

  let tabTicking = false;
  function updateActiveTab() {
    tabTicking = false;
    if (!groups.length) return;
    const offset = (header ? header.offsetHeight : 68) + 110;
    let current = groups[0];
    groups.forEach((group) => {
      if (group.getBoundingClientRect().top <= offset) current = group;
    });
    setActiveTab(current.id);
  }

  if (groups.length) {
    window.addEventListener('scroll', () => {
      if (tabTicking) return;
      tabTicking = true;
      window.requestAnimationFrame(updateActiveTab);
    }, { passive: true });

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => setActiveTab(tab.dataset.tab));
    });

    updateActiveTab();
  }

  /* ---------- Просмотр фото ---------- */
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxClose = document.querySelector('[data-lightbox-close]');

  if (lightbox && lightboxImg) {
    document.querySelectorAll('[data-lightbox]').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        const full = trigger.dataset.full;
        if (!full) return;
        if (typeof lightbox.showModal !== 'function') {
          window.open(full, '_blank', 'noopener');
          return;
        }
        lightboxImg.src = full;
        lightboxImg.alt = trigger.dataset.alt || '';
        lightbox.showModal();
      });
    });

    if (lightboxClose) lightboxClose.addEventListener('click', () => lightbox.close());

    lightbox.addEventListener('click', (event) => {
      if (event.target === lightbox) lightbox.close();
    });

    lightbox.addEventListener('close', () => {
      lightboxImg.removeAttribute('src');
      lightboxImg.alt = '';
    });
  }

  /* ---------- Старт ---------- */
  renderAll();
})();
