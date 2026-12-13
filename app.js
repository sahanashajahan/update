// ============================================================================
// STITCHORA V1 — CORE BOUTIQUE OPERATIONS (DASHBOARD, CUSTOMERS, ORDERS, PAYMENTS)
// ============================================================================

const ORDER_STATUSES = [
  'Pending',
  'Stitching',
  'Trial',
  'Ready for Delivery',
  'Completed',
  'Cancelled'
];

const App = {
  currentRoute: 'dashboard',
  orderStatusFilter: 'ALL',
  orderSearchQuery: '',
  cache: {
    customers: [],
    measurements: [],
    orders: [],
    orderItems: [],
    payments: [],
    members: []
  },

  async init() {
    const contentArea = document.getElementById('content-area');
    this.responsiveTableObserver = new MutationObserver(() => this.applyResponsiveTableLabels(contentArea));
    this.responsiveTableObserver.observe(contentArea, { childList: true, subtree: true });

    const state = await Auth.init();
    if (!state.user) {
      this.showAuthScreen();
    } else {
      this.routeAfterAuth();
    }
  },

  showAuthScreen() {
    document.getElementById('auth-view').classList.remove('hidden');
    document.getElementById('onboarding-view').classList.add('hidden');
    document.getElementById('app-shell').classList.add('hidden');
  },

  showOnboardingScreen() {
    document.getElementById('auth-view').classList.add('hidden');
    document.getElementById('onboarding-view').classList.remove('hidden');
    document.getElementById('app-shell').classList.add('hidden');
  },

  routeAfterAuth() {
    if (!Auth.state.boutique) {
      this.showOnboardingScreen();
      return;
    }
    document.getElementById('auth-view').classList.add('hidden');
    document.getElementById('onboarding-view').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');

    this.renderShellChrome();
    this.navigate(this.currentRoute || 'dashboard');
  },

  renderShellChrome() {
    const b = Auth.state.boutique;
    const p = Auth.state.profile;
    const sub = Auth.getSubscriptionSummary();

    document.getElementById('boutique-subtitle').textContent =
      `${b.name}${b.city ? ' • ' + b.city : ''} • ${sub.label}`;

    document.getElementById('sidebar-user-info').innerHTML = `
      <div style="font-weight:700; color:#fff;">${this.esc(p?.full_name || 'User')}</div>
      <div>Role: ${this.esc(Auth.state.member?.role || (p?.is_super_admin ? 'super_admin' : 'member'))}</div>
    `;

    const superAdminNav = document.getElementById('nav-super-admin');
    if (p?.is_super_admin) {
      superAdminNav.classList.remove('hidden');
    } else {
      superAdminNav.classList.add('hidden');
    }

    const banner = document.getElementById('subscription-banner');
    const bannerText = document.getElementById('subscription-banner-text');
    if (!sub.active) {
      banner.classList.remove('hidden');
      bannerText.innerHTML = `⚠️ <strong>Trial or Plan Expired:</strong> Renew your subscription in <em>Subscription Plans &amp; Boutique Profile</em> to continue adding lookbook items or sending WhatsApp reminders.`;
    } else if (sub.plan === 'trial' && sub.daysLeft <= 4) {
      banner.classList.remove('hidden');
      bannerText.innerHTML = `⏳ <strong>14-Day Free Trial ending in ${sub.daysLeft} day(s).</strong> Activate Starter (₹149/mo) or Growth (₹299/mo) anytime.`;
    } else {
      banner.classList.add('hidden');
    }
  },

  switchAuthTab(tab) {
    const isLogin = tab === 'login';
    document.getElementById('login-form').classList.toggle('hidden', !isLogin);
    document.getElementById('signup-form').classList.toggle('hidden', isLogin);
    document.getElementById('tab-login').className = `btn btn-sm ${isLogin ? 'btn-primary' : 'btn-secondary'}`;
    document.getElementById('tab-signup').className = `btn btn-sm ${!isLogin ? 'btn-primary' : 'btn-secondary'}`;
  },

  async handleLogin(e) {
    e.preventDefault();
    const btn = document.getElementById('login-btn');
    Utils.setButtonLoading(btn, true, 'Signing in...');
    try {
      const email = document.getElementById('login-email').value.trim();
      const password = document.getElementById('login-password').value;
      await Auth.signIn(email, password);
      Utils.toast('Welcome back to Stitchora!', 'success');
    } catch (err) {
      Utils.toast(err.message || 'Sign in failed', 'error');
    } finally {
      Utils.setButtonLoading(btn, false);
    }
  },

  async handleSignUp(e) {
    e.preventDefault();
    const btn = document.getElementById('signup-btn');
    Utils.setButtonLoading(btn, true, 'Creating account...');
    try {
      const name = document.getElementById('signup-name').value.trim();
      const phone = document.getElementById('signup-phone').value.trim();
      const email = document.getElementById('signup-email').value.trim();
      const password = document.getElementById('signup-password').value;

      const res = await Auth.signUp(name, email, password, phone);
      if (res.session) {
        Utils.toast('Account created! Set up your boutique next.', 'success');
      } else {
        Utils.toast('Check your email to confirm your account, then sign in.', 'info');
        this.switchAuthTab('login');
      }
    } catch (err) {
      Utils.toast(err.message || 'Sign up failed', 'error');
    } finally {
      Utils.setButtonLoading(btn, false);
    }
  },

  async handleCreateBoutique(e) {
    e.preventDefault();
    const btn = document.getElementById('ob-submit-btn');
    Utils.setButtonLoading(btn, true, 'Setting up boutique...');
    try {
      await Auth.createBoutique({
        name: document.getElementById('ob-name').value.trim(),
        phone: document.getElementById('ob-phone').value.trim(),
        whatsapp_number: document.getElementById('ob-whatsapp').value.trim(),
        city: document.getElementById('ob-city').value.trim(),
        address: document.getElementById('ob-address').value.trim()
      });
      Utils.toast('Boutique created! Your 14-day free trial is active.', 'success');
      this.routeAfterAuth();
    } catch (err) {
      const details = err?.message || 'An unexpected error occurred.';
      Utils.toast(`Could not create boutique: ${details}`, 'error');
    } finally {
      Utils.setButtonLoading(btn, false);
    }
  },

  toggleSidebar() {
    const isOpen = !document.getElementById('sidebar').classList.contains('open');
    document.getElementById('sidebar').classList.toggle('open', isOpen);
    document.getElementById('app-shell').classList.toggle('nav-open', isOpen);
    const menuButton = document.getElementById('mobile-menu-btn');
    menuButton.setAttribute('aria-expanded', String(isOpen));
    menuButton.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
  },

  closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('app-shell').classList.remove('nav-open');
    const menuButton = document.getElementById('mobile-menu-btn');
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Open navigation menu');
  },

  applyResponsiveTableLabels(root) {
    root.querySelectorAll('.table-wrap table').forEach(table => {
      const labels = Array.from(table.querySelectorAll('thead th'))
        .map(cell => cell.textContent.trim().replace(/\s+/g, ' '));

      table.querySelectorAll('tbody tr').forEach(row => {
        Array.from(row.cells).forEach((cell, index) => {
          if (cell.colSpan > 1 || !labels[index]) {
            cell.removeAttribute('data-label');
          } else {
            cell.dataset.label = labels[index];
          }
        });
      });
    });
  },

  async navigate(route) {
    this.currentRoute = route;
    this.closeSidebar();

    document.querySelectorAll('.nav-item[data-nav]').forEach(btn => {
      const isCurrent = btn.dataset.nav === route;
      btn.classList.toggle('active', isCurrent);
      if (isCurrent) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    const titles = {
      dashboard: 'Dashboard',
      customers: 'Customers & Measurements',
      orders: 'Orders & Stitching',
      payments: 'Payments & Balances',
      lookbooks: 'Digital Lookbooks',
      subscription: 'Subscription Plans & Boutique Profile',
      admin: 'Super Admin Panel'
    };

    document.getElementById('page-title').textContent = titles[route] || 'Stitchora';
    document.getElementById('topbar-actions').innerHTML = '';

    await this.loadBoutiqueData();

    if (route === 'dashboard') return this.renderDashboard();
    if (route === 'customers') return this.renderCustomersView();
    if (route === 'orders') return this.renderOrdersView();
    if (route === 'payments') return this.renderPaymentsView();
    if (route === 'lookbooks') return LookbookAdmin.renderLookbooksView();
    if (route === 'subscription') return LookbookAdmin.renderSubscriptionView();
    if (route === 'admin') return LookbookAdmin.renderSuperAdminView();
  },

  async loadBoutiqueData() {
    const bId = Auth.state.boutique?.id;
    if (!bId) return;

    const [custRes, measRes, ordRes, itemRes, payRes, memRes] = await Promise.all([
      sb.from('customers').select('*').eq('boutique_id', bId).order('created_at', { ascending: false }),
      sb.from('customer_measurements').select('*').eq('boutique_id', bId).order('created_at', { ascending: false }),
      sb.from('orders').select('*, customers(full_name, phone, whatsapp_number)').eq('boutique_id', bId).order('created_at', { ascending: false }),
      sb.from('order_items').select('*, orders(order_number, customer_id, customers(full_name, phone, whatsapp_number))').eq('boutique_id', bId).order('delivery_date', { ascending: true }),
      Auth.can('can_view_payments')
        ? sb.from('order_payments').select('*, orders(order_number, customers(full_name, phone, whatsapp_number))').eq('boutique_id', bId).order('payment_date', { ascending: false })
        : Promise.resolve({ data: [] }),
      sb.from('boutique_members').select('*, profiles(full_name, email)').eq('boutique_id', bId).eq('is_active', true)
    ]);

    this.cache.customers = custRes.data || [];
    this.cache.measurements = measRes.data || [];
    this.cache.orders = ordRes.data || [];
    this.cache.orderItems = itemRes.data || [];
    this.cache.payments = payRes.data || [];
    this.cache.members = memRes.data || [];
  },

  // ==========================================================================
  // 1. DASHBOARD VIEW
  // ==========================================================================
  renderDashboard() {
    const sym = Auth.state.boutique?.currency_symbol || '₹';
    const activeCustomers = this.cache.customers.filter(c => !c.is_archived).length;
    const totalOrders = this.cache.orders.length;
    const items = this.cache.orderItems;

    const countBy = (st) => items.filter(i => i.status === st).length;
    const pendingCount = countBy('Pending');
    const stitchingCount = countBy('Stitching');
    const trialCount = countBy('Trial');
    const readyCount = countBy('Ready for Delivery');

    const actionItems = items.filter(i =>
      !['Completed', 'Cancelled'].includes(i.status) &&
      (Utils.isOverdue(i.delivery_date, i.status) || Utils.isUpcoming(i.delivery_date, i.status) || i.status === 'Ready for Delivery')
    );

    const sub = Auth.getSubscriptionSummary();
    const waUsed = Auth.state.usage?.whatsapp_reminders_sent || 0;

    document.getElementById('topbar-actions').innerHTML = `
      <button class="btn btn-secondary btn-sm" onclick="App.openCustomerModal()">+ New Customer</button>
      <button class="btn btn-primary btn-sm" onclick="App.openOrderModal()">+ New Order</button>
    `;

    document.getElementById('content-area').innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label">Active Customers</div><div class="kpi-value">${activeCustomers}</div></div>
        <div class="kpi-card"><div class="kpi-label">Total Orders</div><div class="kpi-value">${totalOrders}</div></div>
        <div class="kpi-card"><div class="kpi-label">Pending</div><div class="kpi-value">${pendingCount}</div></div>
        <div class="kpi-card"><div class="kpi-label">Stitching</div><div class="kpi-value">${stitchingCount}</div></div>
        <div class="kpi-card"><div class="kpi-label">Trial</div><div class="kpi-value">${trialCount}</div></div>
        <div class="kpi-card"><div class="kpi-label">Ready for Delivery</div><div class="kpi-value">${readyCount}</div></div>
      </div>

      <div class="card" style="margin-bottom: 22px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
          <div>
            <h3>Upcoming, Overdue &amp; Ready Deliveries</h3>
            <p class="text-muted text-sm">Quick status updates &amp; one-click WhatsApp reminders (${waUsed}/${sub.waLimit} used this month)</p>
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order / Dress</th>
                <th>Customer</th>
                <th>Delivery Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${actionItems.length === 0 ? `
                <tr><td colspan="5" class="text-muted" style="text-align:center; padding:24px;">No urgent or ready deliveries right now.</td></tr>
              ` : actionItems.map(item => {
                const overdue = Utils.isOverdue(item.delivery_date, item.status);
                const cust = item.orders?.customers;
                const parentOrder = this.cache.orders.find(o => o.id === item.order_id);
                return `
                  <tr>
                    <td>
                      <div class="font-mono text-xs" style="font-weight:700; color:var(--purple-800);">${this.esc(item.orders?.order_number || '')}</div>
                      <div><strong>${this.esc(item.design_name)}</strong> <span class="text-muted text-sm">(${this.esc(item.dress_type)} × ${item.quantity})</span></div>
                    </td>
                    <td>
                      <div>${this.esc(cust?.full_name || 'Customer')}</div>
                      <div class="text-xs text-muted">${this.esc(cust?.whatsapp_number || cust?.phone || '')}</div>
                    </td>
                    <td>
                      <div>${Utils.formatDate(item.delivery_date)}</div>
                      ${overdue ? '<span class="badge badge-cancelled" style="margin-top:4px;">Overdue</span>' : '<span class="badge badge-pending" style="margin-top:4px;">Upcoming / Ready</span>'}
                    </td>
                    <td>
                      <select class="form-control" style="padding:6px 10px; width:auto;" onchange="App.updateItemStatus('${item.id}', this.value, this)">
                        ${ORDER_STATUSES.map(st => `<option value="${st}" ${item.status === st ? 'selected' : ''}>${st}</option>`).join('')}
                      </select>
                    </td>
                    <td>
                      ${this.whatsAppReminderAction(item)}
                      ${this.pendingPaymentQrAction(parentOrder)}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  // ==========================================================================
  // 2. CUSTOMERS & MEASUREMENTS VIEW
  // ==========================================================================
  renderCustomersView(searchQuery = '', showArchived = false) {
    document.getElementById('topbar-actions').innerHTML = `
      <button class="btn btn-primary btn-sm" onclick="App.openCustomerModal()">+ Add Customer</button>
    `;

    const q = searchQuery.trim().toLowerCase();
    const filtered = this.cache.customers.filter(c => {
      if (Boolean(c.is_archived) !== showArchived) return false;
      if (!q) return true;
      return (c.full_name || '').toLowerCase().includes(q) ||
             (c.phone || '').toLowerCase().includes(q) ||
             (c.whatsapp_number || '').toLowerCase().includes(q);
    });

    document.getElementById('content-area').innerHTML = `
      <div class="card">
        <div style="display:flex; gap:12px; flex-wrap:wrap; justify-content:space-between; margin-bottom:18px;">
          <input type="text" id="cust-search-input" class="form-control" style="max-width:340px;"
            placeholder="Search by customer name or phone..." value="${this.esc(searchQuery)}"
            oninput="App.renderCustomersView(this.value, document.getElementById('cust-archived-toggle').checked)" />
          <label style="display:flex; align-items:center; gap:8px; font-size:14px; cursor:pointer;">
            <input type="checkbox" id="cust-archived-toggle" ${showArchived ? 'checked' : ''}
              onchange="App.renderCustomersView(document.getElementById('cust-search-input').value, this.checked)" />
            Show Archived Customers
          </label>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone / WhatsApp</th>
                <th>Measurements</th>
                <th>Notes</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.length === 0 ? `
                <tr><td colspan="5" class="text-muted" style="text-align:center; padding:24px;">No customers found.</td></tr>
              ` : filtered.map(c => {
                const cMeas = this.cache.measurements.filter(m => m.customer_id === c.id && m.is_latest);
                return `
                  <tr>
                    <td>
                      <strong>${this.esc(c.full_name)}</strong>
                      ${c.city ? `<div class="text-xs text-muted">${this.esc(c.city)}</div>` : ''}
                    </td>
                    <td>
                      <div>${this.esc(c.phone)}</div>
                      ${c.whatsapp_number && c.whatsapp_number !== c.phone ? `<div class="text-xs text-muted">WA: ${this.esc(c.whatsapp_number)}</div>` : ''}
                    </td>
                    <td>
                      ${cMeas.length ? cMeas.map(m => `<span class="badge badge-stitching" style="margin:2px;">${this.esc(m.dress_type)} (${m.unit})</span>`).join('') : '<span class="text-muted text-xs">None yet</span>'}
                    </td>
                    <td class="text-sm text-muted">${this.esc(c.notes || '—')}</td>
                    <td style="display:flex; gap:6px; flex-wrap:wrap;">
                      <button class="btn btn-secondary btn-sm" onclick="App.openMeasurementsModal('${c.id}')">📏 Measurements</button>
                      <button class="btn btn-secondary btn-sm" onclick="App.openCustomerModal('${c.id}')">Edit</button>
                      <button class="btn btn-secondary btn-sm" onclick="App.toggleArchiveCustomer('${c.id}', ${!c.is_archived})">${c.is_archived ? 'Restore' : 'Archive'}</button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  openCustomerModal(customerId = null) {
    const cust = customerId ? this.cache.customers.find(c => c.id === customerId) : null;
    this.openModal(cust ? 'Edit Customer' : 'Add New Customer', `
      <form onsubmit="App.saveCustomer(event, ${cust ? `'${cust.id}'` : 'null'})">
        <div class="grid-2">
          <div class="form-group">
            <label class="form-label">Full Name *</label>
            <input type="text" id="cm-name" class="form-control" required value="${this.esc(cust?.full_name || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label">Phone Number *</label>
            <input type="tel" id="cm-phone" class="form-control" required value="${this.esc(cust?.phone || '')}" />
          </div>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label class="form-label">WhatsApp Number</label>
            <input type="tel" id="cm-wa" class="form-control" value="${this.esc(cust?.whatsapp_number || '')}" placeholder="Same as phone if blank" />
          </div>
          <div class="form-group">
            <label class="form-label">City</label>
            <input type="text" id="cm-city" class="form-control" value="${this.esc(cust?.city || '')}" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Address</label>
          <input type="text" id="cm-address" class="form-control" value="${this.esc(cust?.address || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label">Preference / Fitting Notes</label>
          <textarea id="cm-notes" class="form-control" rows="2" placeholder="e.g., Prefers padded blouse, loose sleeves">${this.esc(cust?.notes || '')}</textarea>
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;">Save Customer</button>
      </form>
    `);
  },

  async saveCustomer(e, customerId) {
    e.preventDefault();
    const btn = e.submitter || e.target.querySelector('button[type="submit"]');
    Utils.setButtonLoading(btn, true, 'Saving customer...');
    try {
      const payload = {
        boutique_id: Auth.state.boutique.id,
        full_name: document.getElementById('cm-name').value.trim(),
        phone: document.getElementById('cm-phone').value.trim(),
        whatsapp_number: document.getElementById('cm-wa').value.trim() || document.getElementById('cm-phone').value.trim(),
        city: document.getElementById('cm-city').value.trim() || null,
        address: document.getElementById('cm-address').value.trim() || null,
        notes: document.getElementById('cm-notes').value.trim() || null
      };

      if (!customerId) {
        payload.created_by = Auth.state.user.id;
        const { error } = await sb.from('customers').insert([payload]);
        if (error) throw error;
        Utils.toast('Customer added!', 'success');
      } else {
        const { error } = await sb.from('customers').update(payload).eq('id', customerId);
        if (error) throw error;
        Utils.toast('Customer updated!', 'success');
      }

      this.closeModal();
      await this.loadBoutiqueData();
      this.renderCustomersView();
    } catch (err) {
      Utils.toast(err.message || 'Failed to save customer', 'error');
    } finally {
      Utils.setButtonLoading(btn, false);
    }
  },

  async toggleArchiveCustomer(customerId, archiveState) {
    try {
      const { error } = await sb.from('customers').update({ is_archived: archiveState }).eq('id', customerId);
      if (error) throw error;
      Utils.toast(archiveState ? 'Customer archived' : 'Customer restored', 'success');
      await this.loadBoutiqueData();
      this.renderCustomersView();
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  },

  openMeasurementsModal(customerId) {
    const cust = this.cache.customers.find(c => c.id === customerId);
    const history = this.cache.measurements.filter(m => m.customer_id === customerId);

    this.openModal(`Measurements — ${cust?.full_name || ''}`, `
      <form onsubmit="App.saveMeasurement(event, '${customerId}')" style="margin-bottom:24px; padding-bottom:20px; border-bottom:1px solid var(--border);">
        <h4 style="margin-bottom:12px;">Add New Measurement Set</h4>
        <div class="grid-3">
          <div class="form-group">
            <label class="form-label">Dress Type *</label>
            <input type="text" id="ms-dress" class="form-control" list="dress-types-list" required placeholder="Blouse, Kurti, Lehenga..." />
            <datalist id="dress-types-list">
              <option value="Blouse"><option value="Kurti"><option value="Salwar Kameez"><option value="Lehenga"><option value="Gown">
            </datalist>
          </div>
          <div class="form-group">
            <label class="form-label">Unit *</label>
            <select id="ms-unit" class="form-control">
              <option value="in">Inches (in)</option>
              <option value="cm">Centimetres (cm)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Notes</label>
            <input type="text" id="ms-notes" class="form-control" placeholder="Fitting preference" />
          </div>
        </div>

        <div class="grid-4">
          <div class="form-group"><label class="form-label">Shoulder</label><input type="number" step="0.01" id="ms-shoulder" class="form-control" /></div>
          <div class="form-group"><label class="form-label">Bust</label><input type="number" step="0.01" id="ms-bust" class="form-control" /></div>
          <div class="form-group"><label class="form-label">Chest</label><input type="number" step="0.01" id="ms-chest" class="form-control" /></div>
          <div class="form-group"><label class="form-label">Waist</label><input type="number" step="0.01" id="ms-waist" class="form-control" /></div>
          <div class="form-group"><label class="form-label">Hip</label><input type="number" step="0.01" id="ms-hip" class="form-control" /></div>
          <div class="form-group"><label class="form-label">Sleeve Len</label><input type="number" step="0.01" id="ms-sleeve" class="form-control" /></div>
          <div class="form-group"><label class="form-label">Front Neck</label><input type="number" step="0.01" id="ms-fneck" class="form-control" /></div>
          <div class="form-group"><label class="form-label">Back Neck</label><input type="number" step="0.01" id="ms-bneck" class="form-control" /></div>
        </div>

        <button type="submit" class="btn btn-primary btn-sm">Save Measurement</button>
      </form>

      <h4 style="margin-bottom:10px;">Measurement History (${history.length})</h4>
      ${history.length === 0 ? '<p class="text-muted text-sm">No measurements recorded yet.</p>' : history.map(m => {
        const parts = [
          m.shoulder && `Sh:${m.shoulder}`,
          m.bust && `Bust:${m.bust}`,
          m.chest && `Ch:${m.chest}`,
          m.waist && `W:${m.waist}`,
          m.hip && `H:${m.hip}`,
          m.sleeve_length && `Slv:${m.sleeve_length}`,
          m.front_neck_depth && `FN:${m.front_neck_depth}`,
          m.back_neck_depth && `BN:${m.back_neck_depth}`
        ].filter(Boolean).join(' • ');

        return `
          <div style="padding:10px 12px; border:1px solid var(--border); border-radius:8px; margin-bottom:8px; background:var(--bg-subtle);">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <strong>${this.esc(m.dress_type)} (${m.unit})</strong>
              <span class="text-xs text-muted">${Utils.formatDate(m.created_at)} ${m.is_latest ? '• <strong style="color:var(--purple-700);">Latest</strong>' : ''}</span>
            </div>
            <div class="text-sm font-mono" style="margin-top:4px;">${parts || 'No numeric fields'}</div>
            ${m.notes ? `<div class="text-xs text-muted" style="margin-top:4px;">Note: ${this.esc(m.notes)}</div>` : ''}
          </div>
        `;
      }).join('')}
    `);
  },

  async saveMeasurement(e, customerId) {
    e.preventDefault();
    const btn = e.submitter || e.target.querySelector('button[type="submit"]');
    Utils.setButtonLoading(btn, true, 'Saving measurements...');
    const numOrNull = (id) => {
      const v = document.getElementById(id).value;
      return v === '' ? null : Number(v);
    };
    try {
      const { error } = await sb.from('customer_measurements').insert([{
        boutique_id: Auth.state.boutique.id,
        customer_id: customerId,
        dress_type: document.getElementById('ms-dress').value.trim(),
        unit: document.getElementById('ms-unit').value,
        shoulder: numOrNull('ms-shoulder'),
        bust: numOrNull('ms-bust'),
        chest: numOrNull('ms-chest'),
        waist: numOrNull('ms-waist'),
        hip: numOrNull('ms-hip'),
        sleeve_length: numOrNull('ms-sleeve'),
        front_neck_depth: numOrNull('ms-fneck'),
        back_neck_depth: numOrNull('ms-bneck'),
        notes: document.getElementById('ms-notes').value.trim() || null,
        is_latest: true,
        recorded_by: Auth.state.user.id
      }]);
      if (error) throw error;
      Utils.toast('Measurement saved!', 'success');
      await this.loadBoutiqueData();
      this.openMeasurementsModal(customerId);
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      Utils.setButtonLoading(btn, false);
    }
  },

  // ==========================================================================
  // 3. ORDERS & STITCHING VIEW
  // ==========================================================================
  renderOrdersView(statusFilter = this.orderStatusFilter, searchQuery = this.orderSearchQuery) {
    this.orderStatusFilter = statusFilter;
    this.orderSearchQuery = searchQuery;
    const sym = Auth.state.boutique?.currency_symbol || '₹';
    document.getElementById('topbar-actions').innerHTML = `
      <button class="btn btn-primary btn-sm" onclick="App.openOrderModal()">+ Create Order</button>
    `;

    const filteredItems = statusFilter === 'ALL'
      ? this.cache.orderItems
      : this.cache.orderItems.filter(i => i.status === statusFilter);

    document.getElementById('content-area').innerHTML = `
      <div class="card">
        <div style="display:flex; gap:12px; flex-wrap:wrap; justify-content:space-between; margin-bottom:16px;">
          <input
            type="search"
            id="orders-search-input"
            class="form-control"
            style="max-width:340px;"
            placeholder="Search customer name or phone..."
            aria-label="Search orders by customer name or phone"
            value="${this.esc(searchQuery)}"
            oninput="App.filterOrdersByCustomer(this.value)"
          />
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            ${['ALL', ...ORDER_STATUSES].map(st => `
              <button class="btn btn-sm ${statusFilter === st ? 'btn-primary' : 'btn-secondary'}" onclick="App.renderOrdersView('${st}')">${st === 'ALL' ? 'All' : st}</button>
            `).join('')}
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order No.</th>
                <th>Customer</th>
                <th>Dress Item</th>
                <th>Delivery</th>
                <th>Amount / Balance</th>
                <th>Status &amp; Staff</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr id="orders-search-empty-row" class="${filteredItems.length ? 'hidden' : ''}">
                <td colspan="7" class="text-muted" style="text-align:center; padding:24px;" id="orders-search-empty-message">
                  ${filteredItems.length ? 'No matching orders.' : 'No order items in this filter.'}
                </td>
              </tr>
              ${filteredItems.map(item => {
                const parentOrder = this.cache.orders.find(o => o.id === item.order_id);
                const cust = item.orders?.customers;
                const searchPhones = [cust?.phone, cust?.whatsapp_number]
                  .filter(Boolean)
                  .map(phone => String(phone).replace(/\D/g, ''))
                  .join(' ');
                return `
                  <tr
                    data-order-row
                    data-search="${this.esc(cust?.full_name || '')}"
                    data-phone="${this.esc(searchPhones)}"
                  >
                    <td class="font-mono" style="font-weight:700; color:var(--purple-900);">${this.esc(item.orders?.order_number || '')}</td>
                    <td>
                      <div><strong>${this.esc(cust?.full_name || '')}</strong></div>
                      <div class="text-xs text-muted">${this.esc(cust?.phone || '')}</div>
                    </td>
                    <td>
                      <div><strong>${this.esc(item.design_name)}</strong> <span class="text-xs text-muted">(${this.esc(item.dress_type)} × ${item.quantity})</span></div>
                      ${item.reference_image_url ? `<a href="${this.esc(item.reference_image_url)}" target="_blank" class="text-xs" style="color:var(--purple-700);">📷 Reference Image</a>` : ''}
                    </td>
                    <td>
                      <div>${Utils.formatDate(item.delivery_date)}</div>
                      ${Utils.isOverdue(item.delivery_date, item.status) ? '<span class="badge badge-cancelled">Overdue</span>' : ''}
                    </td>
                    <td>
                      <div class="text-sm">Item: <strong>${Utils.formatCurrency(item.line_total, sym)}</strong></div>
                      ${parentOrder && Auth.can('can_view_payments') ? `<div class="text-xs text-muted">Order Bal: ${Utils.formatCurrency(parentOrder.balance_amount, sym)}</div>` : ''}
                    </td>
                    <td>
                      <select class="form-control" style="padding:6px 8px; margin-bottom:6px;" onchange="App.updateItemStatus('${item.id}', this.value, this)">
                        ${ORDER_STATUSES.map(st => `<option value="${st}" ${item.status === st ? 'selected' : ''}>${st}</option>`).join('')}
                      </select>
                      <select class="form-control" style="padding:6px 8px; font-size:12px;" onchange="App.assignItemStaff('${item.id}', this.value, this)">
                        <option value="">Assign Staff...</option>
                        ${this.cache.members.map(m => `<option value="${m.id}" ${item.assigned_staff_id === m.id ? 'selected' : ''}>${this.esc(m.profiles?.full_name || m.role)}</option>`).join('')}
                      </select>
                    </td>
                    <td style="display:flex; flex-direction:column; gap:6px;">
                      ${this.whatsAppReminderAction(item)}
                      ${Auth.can('can_record_payments') && Number(parentOrder?.balance_amount || 0) > 0 ? `<button class="btn btn-secondary btn-sm" onclick="App.openPaymentModal('${parentOrder.id}')">₹ Payment</button>` : ''}
                      ${this.pendingPaymentQrAction(parentOrder)}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
    this.filterOrdersByCustomer(searchQuery);
  },

  filterOrdersByCustomer(query) {
    this.orderSearchQuery = query;
    const normalizedQuery = String(query || '').trim().toLowerCase();
    const phoneQuery = normalizedQuery.replace(/\D/g, '');
    const rows = document.querySelectorAll('[data-order-row]');
    let visibleRows = 0;

    rows.forEach(row => {
      const matchesName = row.dataset.search.toLowerCase().includes(normalizedQuery);
      const matchesPhone = phoneQuery && row.dataset.phone.includes(phoneQuery);
      const isVisible = !normalizedQuery || matchesName || matchesPhone;
      row.classList.toggle('hidden', !isVisible);
      if (isVisible) visibleRows += 1;
    });

    const emptyRow = document.getElementById('orders-search-empty-row');
    const emptyMessage = document.getElementById('orders-search-empty-message');
    if (emptyRow && emptyMessage) {
      emptyRow.classList.toggle('hidden', visibleRows > 0);
      emptyMessage.textContent = rows.length === 0
        ? 'No order items in this filter.'
        : 'No orders match your search.';
    }
  },

  whatsAppReminderAction(item) {
    const customer = item.orders?.customers;
    const whatsappPhone = customer?.whatsapp_number;
    const phone = Utils.cleanPhoneForWhatsApp(whatsappPhone)
      ? whatsappPhone
      : customer?.phone;
    if (!Utils.cleanPhoneForWhatsApp(phone)) {
      return '<span class="text-xs text-muted">No valid 10-digit customer phone number.</span>';
    }

    return `<button class="btn btn-whatsapp btn-sm" onclick="App.sendItemWhatsApp('${item.id}')">💬 WhatsApp</button>`;
  },

  openOrderModal() {
    const activeCusts = this.cache.customers.filter(c => !c.is_archived);
    if (activeCusts.length === 0) {
      Utils.toast('Please add a customer first before creating an order.', 'info');
      return this.openCustomerModal();
    }

    const defaultDue = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

    this.openModal('Create New Order (Auto STI-YYYY-0001)', `
      <form onsubmit="App.createOrder(event)">
        <div class="grid-2">
          <div class="form-group">
            <label class="form-label">Select Customer *</label>
            <select id="ord-customer" class="form-control" required>
              ${activeCusts.map(c => `<option value="${c.id}">${this.esc(c.full_name)} (${this.esc(c.phone)})</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Order Notes</label>
            <input type="text" id="ord-notes" class="form-control" placeholder="General instructions" />
          </div>
        </div>

        <h4 style="margin:12px 0 10px;">Dress Item Details</h4>
        <div class="grid-2">
          <div class="form-group">
            <label class="form-label">Dress Type *</label>
            <input type="text" id="oi-dress" class="form-control" required placeholder="Designer Blouse / Kurti" />
          </div>
          <div class="form-group">
            <label class="form-label">Design Name *</label>
            <input type="text" id="oi-design" class="form-control" required placeholder="Boat Neck Maggam Work" />
          </div>
        </div>

        <div class="grid-3">
          <div class="form-group">
            <label class="form-label">Quantity *</label>
            <input type="number" id="oi-qty" class="form-control" min="1" value="1" required />
          </div>
          <div class="form-group">
            <label class="form-label">Unit Price (₹) *</label>
            <input type="number" step="0.01" min="0" id="oi-price" class="form-control" required placeholder="1200" />
          </div>
          <div class="form-group">
            <label class="form-label">Delivery Date *</label>
            <input type="date" id="oi-delivery" class="form-control" value="${defaultDue}" required />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Reference Image (Optional, auto-compressed)</label>
          <input type="file" id="oi-image" class="form-control" accept="image/jpeg,image/png,image/webp" />
        </div>

        <div class="form-group">
          <label class="form-label">Stitching / Work Notes</label>
          <textarea id="oi-notes" class="form-control" rows="2"></textarea>
        </div>

        <button type="submit" id="ord-submit-btn" class="btn btn-primary" style="width:100%;">Create Order</button>
      </form>
    `);
  },

  async createOrder(e) {
    e.preventDefault();
    const btn = document.getElementById('ord-submit-btn');
    Utils.setButtonLoading(btn, true, 'Creating order...');
    try {
      const bId = Auth.state.boutique.id;
      const customerId = document.getElementById('ord-customer').value;

      // 1. Insert Order (trigger generates STI-YYYY-0001)
      const { data: orderData, error: ordErr } = await sb
        .from('orders')
        .insert([{
          boutique_id: bId,
          customer_id: customerId,
          notes: document.getElementById('ord-notes').value.trim() || null,
          created_by: Auth.state.user.id
        }])
        .select()
        .single();
      if (ordErr) throw ordErr;

      // 2. Optional Reference Image Upload
      let refImageUrl = null;
      const fileInput = document.getElementById('oi-image');
      if (fileInput.files && fileInput.files[0]) {
        const compressed = await Utils.compressImage(fileInput.files[0]);
        const path = `${bId}/${orderData.id}/${Date.now()}.webp`;
        const { error: upErr } = await sb.storage.from('reference-images').upload(path, compressed);
        if (upErr) throw upErr;
        const { data: pub } = sb.storage.from('reference-images').getPublicUrl(path);
        refImageUrl = pub?.publicUrl || path;
      }

      // 3. Insert Order Item
      const { error: itemErr } = await sb.from('order_items').insert([{
        boutique_id: bId,
        order_id: orderData.id,
        dress_type: document.getElementById('oi-dress').value.trim(),
        design_name: document.getElementById('oi-design').value.trim(),
        quantity: Number(document.getElementById('oi-qty').value),
        unit_price: Number(document.getElementById('oi-price').value),
        delivery_date: document.getElementById('oi-delivery').value,
        reference_image_url: refImageUrl,
        work_notes: document.getElementById('oi-notes').value.trim() || null,
        status: 'Pending'
      }]);
      if (itemErr) throw itemErr;

      Utils.toast(`Order ${orderData.order_number} created!`, 'success');
      this.closeModal();
      await this.loadBoutiqueData();
      this.renderOrdersView();
    } catch (err) {
      Utils.toast(err.message || 'Order creation failed', 'error');
    } finally {
      Utils.setButtonLoading(btn, false);
    }
  },

  async updateItemStatus(itemId, newStatus, control) {
    const item = this.cache.orderItems.find(i => i.id === itemId);
    if (!item) return;
    const previousStatus = item.status;
    item.status = newStatus;
    if (this.currentRoute === 'dashboard') this.renderDashboard();

    try {
      const { error } = await sb.from('order_items').update({ status: newStatus }).eq('id', itemId);
      if (error) throw error;
      Utils.toast(`Status updated to ${newStatus}`, 'success');
    } catch (err) {
      item.status = previousStatus;
      if (control?.isConnected) control.value = previousStatus;
      if (this.currentRoute === 'dashboard') this.renderDashboard();
      Utils.toast(err.message, 'error');
    }
  },

  async assignItemStaff(itemId, memberId, control) {
    const item = this.cache.orderItems.find(i => i.id === itemId);
    if (!item) return;
    const previousMemberId = item.assigned_staff_id;

    try {
      const { error } = await sb
        .from('order_items')
        .update({ assigned_staff_id: memberId || null })
        .eq('id', itemId);
      if (error) throw error;
      item.assigned_staff_id = memberId || null;
      Utils.toast('Staff assignment updated', 'success');
    } catch (err) {
      if (control?.isConnected) control.value = previousMemberId || '';
      Utils.toast(err.message, 'error');
    }
  },

  async sendItemWhatsApp(itemId) {
    const item = this.cache.orderItems.find(i => i.id === itemId);
    if (!item) return;

    const customer = item.orders?.customers;
    const whatsappPhone = customer?.whatsapp_number;
    const phone = Utils.cleanPhoneForWhatsApp(whatsappPhone)
      ? whatsappPhone
      : customer?.phone;
    if (!Utils.cleanPhoneForWhatsApp(phone)) {
      return Utils.toast('No valid 10-digit customer phone number is available. Update the customer phone or WhatsApp number.', 'error');
    }

    const whatsappWindow = window.open('about:blank', '_blank');
    if (!whatsappWindow) {
      return Utils.toast('Allow pop-ups to open WhatsApp from Stitchora.', 'error');
    }
    whatsappWindow.opener = null;

    try {
      const { data, error } = await sb.rpc('consume_whatsapp_reminder', {
        target_boutique_id: Auth.state.boutique.id
      });
      if (error) throw error;

      if (!data?.allowed) {
        whatsappWindow.close();
        return Utils.toast(data?.message || 'Monthly WhatsApp limit reached.', 'error');
      }

      const bName = Auth.state.boutique.name;
      const custName = customer?.full_name || 'Customer';
      const ordNo = item.orders?.order_number || '—';
      const due = item.delivery_date ? Utils.formatDate(item.delivery_date) : 'to be confirmed';
      const parentOrder = this.cache.orders.find(order => order.id === item.order_id);
      const pendingBalance = Auth.can('can_view_payments')
        ? Number(parentOrder?.balance_amount || 0)
        : 0;
      const sym = Auth.state.boutique?.currency_symbol || '₹';
      const garment = [item.design_name, item.dress_type].filter(Boolean).join(' — ') || 'garment';
      const quantity = Number(item.quantity) || 1;

      let msg = `Hello ${custName}, a quick update from ${bName} about order ${ordNo}: ${garment} (Qty: ${quantity}) is currently ${item.status}. Delivery is scheduled for ${due}. Please let us know if you have any questions.`;
      if (item.status === 'Ready for Delivery') {
        msg = `Hello ${custName}, good news from ${bName}! Your ${garment} (Qty: ${quantity}) for order ${ordNo} is ready for delivery. The scheduled delivery date is ${due}. Please visit us at your convenience.`;
      }
      if (pendingBalance > 0) {
        msg += ` There is a pending balance of ${Utils.formatCurrency(pendingBalance, sym)}.`;
        msg += Auth.state.boutique.payment_qr_url
          ? ' Please use our UPI QR code to complete the payment; I will share it with you separately.'
          : ' Please contact us to arrange payment.';
      }

      Auth.state.usage = { ...Auth.state.usage, whatsapp_reminders_sent: data.used };
      this.renderShellChrome();
      whatsappWindow.location.replace(Utils.buildWhatsAppUrl(phone, msg));
    } catch (err) {
      whatsappWindow.close();
      Utils.toast(err.message || 'Could not send WhatsApp reminder', 'error');
    }
  },

  pendingPaymentQrAction(order) {
    if (!Auth.can('can_view_payments') || Number(order?.balance_amount || 0) <= 0) return '';

    const hasQr = Boolean(Auth.state.boutique?.payment_qr_url);
    if (!hasQr && Auth.state.member?.role !== 'owner') return '';
    const action = hasQr ? 'App.openPaymentQr()' : "App.navigate('subscription')";
    const label = hasQr ? 'View / Download QR' : 'Set Up Payment QR';
    return `<button class="btn btn-secondary btn-sm" onclick="${action}">${label}</button>`;
  },

  openPaymentQr() {
    if (!Auth.can('can_view_payments')) {
      Utils.toast('You do not have permission to view payment details.', 'error');
      return;
    }

    const qrUrl = Auth.state.boutique?.payment_qr_url;
    if (!qrUrl) {
      Utils.toast('Add your payment QR code in Subscription Plans & Boutique Profile first.', 'info');
      return this.navigate('subscription');
    }

    this.openModal('Payment QR Code', `
      <div class="payment-qr-modal">
        <img class="payment-qr-preview" src="${this.esc(qrUrl)}" alt="Boutique payment QR code" />
        <p class="text-sm text-muted">Save or share this QR code with the customer to collect their pending balance.</p>
        <div class="payment-qr-buttons">
          <button type="button" class="btn btn-primary" onclick="App.downloadPaymentQr()">Download QR</button>
          <a class="btn btn-secondary" href="${this.esc(qrUrl)}" target="_blank" rel="noopener noreferrer">Open Image</a>
        </div>
      </div>
    `);
  },

  async downloadPaymentQr() {
    if (!Auth.can('can_view_payments')) {
      Utils.toast('You do not have permission to download payment details.', 'error');
      return;
    }

    const qrUrl = Auth.state.boutique?.payment_qr_url;
    if (!qrUrl) {
      Utils.toast('No payment QR code is saved.', 'error');
      return;
    }

    try {
      const response = await fetch(qrUrl);
      if (!response.ok) throw new Error(`QR download failed (${response.status}).`);
      const image = await response.blob();
      const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[image.type] || 'png';
      const objectUrl = URL.createObjectURL(image);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `stitchora-payment-qr.${extension}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (err) {
      Utils.toast(err.message || 'Could not download the payment QR code.', 'error');
    }
  },

  // 
  // 4. PAYMENTS VIEW
  // ==========================================================================
  renderPaymentsView() {
    if (!Auth.can('can_view_payments')) {
      document.getElementById('content-area').innerHTML = `<div class="card"><p class="text-muted">You do not have permission to view payments.</p></div>`;
      return;
    }

    const sym = Auth.state.boutique?.currency_symbol || '₹';
    const totalBilled = this.cache.orders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
    const totalPaid = this.cache.orders.reduce((s, o) => s + Number(o.paid_amount || 0), 0);
    const totalBalance = this.cache.orders.reduce((s, o) => s + Number(o.balance_amount || 0), 0);

    document.getElementById('content-area').innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label">Total Order Value</div><div class="kpi-value">${Utils.formatCurrency(totalBilled, sym)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Total Collected</div><div class="kpi-value">${Utils.formatCurrency(totalPaid, sym)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Pending Balance</div><div class="kpi-value">${Utils.formatCurrency(totalBalance, sym)}</div></div>
      </div>

      <div class="card" style="margin-bottom:22px;">
        <h3 style="margin-bottom:14px;">Orders &amp; Balances</h3>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order No.</th>
                <th>Customer</th>
                <th>Total</th>
                <th>Paid</th>
                <th>Balance</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${this.cache.orders.map(o => `
                <tr>
                  <td class="font-mono"><strong>${this.esc(o.order_number)}</strong></td>
                  <td>${this.esc(o.customers?.full_name || '')}</td>
                  <td>${Utils.formatCurrency(o.total_amount, sym)}</td>
                  <td>${Utils.formatCurrency(o.paid_amount, sym)}</td>
                  <td><strong>${Utils.formatCurrency(o.balance_amount, sym)}</strong></td>
                  <td>
                    ${Number(o.balance_amount || 0) > 0 && Auth.can('can_record_payments') ? `<button class="btn btn-primary btn-sm" onclick="App.openPaymentModal('${o.id}')">+ Record Payment</button>` : ''}
                    ${this.pendingPaymentQrAction(o)}
                    ${Number(o.balance_amount || 0) <= 0 ? '—' : ''}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3 style="margin-bottom:14px;">Recent Payment History</h3>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Order</th>
                <th>Customer</th>
                <th>Mode</th>
                <th>Ref No.</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              ${this.cache.payments.map(p => `
                <tr>
                  <td>${Utils.formatDate(p.payment_date)}</td>
                  <td class="font-mono">${this.esc(p.orders?.order_number || '')}</td>
                  <td>${this.esc(p.orders?.customers?.full_name || '')}</td>
                  <td><span class="badge badge-stitching">${this.esc(p.payment_mode)}</span></td>
                  <td class="text-xs font-mono">${this.esc(p.reference_number || '—')}</td>
                  <td><strong>${Utils.formatCurrency(p.amount, sym)}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  openPaymentModal(orderId) {
    const order = this.cache.orders.find(o => o.id === orderId);
    if (!order || Number(order.balance_amount || 0) <= 0) {
      Utils.toast('This order has no pending balance to collect.', 'info');
      return;
    }
    const sym = Auth.state.boutique?.currency_symbol || '₹';
    const today = new Date().toISOString().slice(0, 10);

    this.openModal(`Record Payment — ${order?.order_number || ''}`, `
      <p class="text-sm text-muted" style="margin-bottom:16px;">
        Customer: <strong>${this.esc(order?.customers?.full_name || '')}</strong> •
        Current Balance: <strong>${Utils.formatCurrency(order?.balance_amount, sym)}</strong>
      </p>
      <form onsubmit="App.recordPayment(event, '${orderId}')">
        <div class="grid-2">
          <div class="form-group">
            <label class="form-label">Amount (${sym}) *</label>
            <input type="number" step="0.01" min="0.01" id="pay-amount" class="form-control" required />
          </div>
          <div class="form-group">
            <label class="form-label">Payment Mode *</label>
            <select id="pay-mode" class="form-control">
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
          </div>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label class="form-label">Payment Date *</label>
            <input type="date" id="pay-date" class="form-control" value="${today}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Reference / UTR Number</label>
            <input type="text" id="pay-ref" class="form-control" placeholder="Optional" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Notes</label>
          <input type="text" id="pay-notes" class="form-control" placeholder="Advance / Trial / Final settlement" />
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;">Save Payment</button>
      </form>
    `);
  },

  async recordPayment(e, orderId) {
    e.preventDefault();
    const btn = e.submitter || e.target.querySelector('button[type="submit"]');
    Utils.setButtonLoading(btn, true, 'Recording payment...');
    try {
      const { error } = await sb.from('order_payments').insert([{
        boutique_id: Auth.state.boutique.id,
        order_id: orderId,
        amount: Number(document.getElementById('pay-amount').value),
        payment_mode: document.getElementById('pay-mode').value,
        payment_date: document.getElementById('pay-date').value,
        reference_number: document.getElementById('pay-ref').value.trim() || null,
        notes: document.getElementById('pay-notes').value.trim() || null,
        recorded_by: Auth.state.user.id
      }]);
      if (error) throw error;
      Utils.toast('Payment recorded & balance updated!', 'success');
      this.closeModal();
      await this.loadBoutiqueData();
      if (this.currentRoute === 'payments') this.renderPaymentsView();
      if (this.currentRoute === 'orders') this.renderOrdersView();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      Utils.setButtonLoading(btn, false);
    }
  },

  // ==========================================================================
  // MODAL & ESCAPE HELPERS
  // ==========================================================================
  openModal(title, html) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = html;
    document.getElementById('modal-backdrop').classList.remove('hidden');
  },

  closeModal() {
    document.getElementById('modal-backdrop').classList.add('hidden');
  },

  closeModalOnBackdrop(e) {
    if (e.target.id === 'modal-backdrop') this.closeModal();
  },

  esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
};

window.addEventListener('DOMContentLoaded', () => App.init());