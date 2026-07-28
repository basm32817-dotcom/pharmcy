const API = '';
let cart = [];
let allDrugs = [];
let currentReportTab = 'sales-report';

// =================== Navigation ===================
function showSection(name) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.getElementById('section-' + name).classList.add('active');
    document.querySelectorAll('.sidebar-nav a').forEach(a => a.classList.remove('active'));
    document.querySelector(`[data-section="${name}"]`).classList.add('active');

    switch (name) {
        case 'dashboard': loadDashboard(); break;
        case 'pos': loadPOS(); break;
        case 'drugs': loadDrugs(); loadCategories(); break;
        case 'sales': loadSales(); break;
        case 'customers': loadCustomers(); break;
        case 'suppliers': loadSuppliers(); break;
        case 'purchases': loadPurchases(); break;
        case 'reports': loadCurrentReport(); break;
        case 'alerts': loadAlerts(); break;
    }
}

// =================== Toast ===================
function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${type === 'success' ? '✅' : type === 'error' ? '❌' : '⚠️'}</span><span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

// =================== Modal ===================
function openModal(id) { document.getElementById(id).classList.add('active'); }
function closeModal(id) { document.getElementById(id).classList.remove('active'); }

// =================== API Helper ===================
async function api(url, method = 'GET', data = null) {
    const opts = { method, headers: { 'Content-Type': 'application/json' } };
    if (data) opts.body = JSON.stringify(data);
    const res = await fetch(API + url, opts);
    return res.json();
}

// =================== Dashboard ===================
async function loadDashboard() {
    const d = await api('/api/dashboard');
    document.getElementById('dashboardStats').innerHTML = `
        <div class="stat-card"><div class="stat-icon blue">💊</div><div class="stat-info"><h3>${d.totalDrugs}</h3><p>إجمالي الأدوية</p></div></div>
        <div class="stat-card"><div class="stat-icon green">💰</div><div class="stat-info"><h3>${formatNum(d.todayRevenue)}</h3><p>مبيعات اليوم</p></div></div>
        <div class="stat-card"><div class="stat-icon purple">📅</div><div class="stat-info"><h3>${formatNum(d.monthRevenue)}</h3><p>مبيعات الشهر</p></div></div>
        <div class="stat-card"><div class="stat-icon orange">⚠️</div><div class="stat-info"><h3>${d.lowStockCount}</h3><p>مخزون منخفض</p></div></div>
        <div class="stat-card"><div class="stat-icon red">⏰</div><div class="stat-info"><h3>${d.expiringCount}</h3><p>قارب الانتهاء</p></div></div>
        <div class="stat-card"><div class="stat-icon blue">👥</div><div class="stat-info"><h3>${d.totalCustomers}</h3><p>العملاء</p></div></div>
        <div class="stat-card"><div class="stat-icon green">📦</div><div class="stat-info"><h3>${d.totalStockValue} ج.م</h3><p>قيمة المخزون</p></div></div>
        <div class="stat-card"><div class="stat-icon red">💸</div><div class="stat-info"><h3>${formatNum(d.unpaidAmount)}</h3><p>مبالغ غير محصلة</p></div></div>
    `;

    const sales = await api('/api/sales');
    const recent = sales.slice(0, 8);
    document.getElementById('recentSales').innerHTML = recent.length === 0
        ? '<tr><td colspan="4" style="text-align:center;color:#bdc3c7">لا توجد مبيعات بعد</td></tr>'
        : recent.map(s => `<tr><td>${s.id}</td><td>${s.customer_name || 'عميل عادي'}</td><td>${formatNum(s.total)} ج.م</td><td>${s.created_at}</td></tr>`).join('');
}

// =================== Drugs ===================
async function loadDrugs() {
    const search = document.getElementById('drugSearch')?.value || '';
    const category = document.getElementById('drugCategoryFilter')?.value || '';
    let url = '/api/drugs?';
    if (search) url += `search=${encodeURIComponent(search)}&`;
    if (category) url += `category=${encodeURIComponent(category)}`;
    allDrugs = await api(url);

    document.getElementById('drugsTable').innerHTML = allDrugs.length === 0
        ? '<tr><td colspan="10" style="text-align:center;color:#bdc3c7">لا توجد أدوية</td></tr>'
        : allDrugs.map((d, i) => {
            const stockClass = d.quantity <= d.min_quantity ? 'low' : '';
            const expiryWarning = d.expiry_date && new Date(d.expiry_date) <= new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
            return `<tr>
                <td>${i + 1}</td>
                <td><strong>${d.name}</strong>${d.scientific_name ? '<br><small style="color:#7f8c8d">' + d.scientific_name + '</small>' : ''}</td>
                <td>${d.category || '-'}</td>
                <td>${d.company || '-'}</td>
                <td>${d.barcode || '-'}</td>
                <td>${formatNum(d.buy_price)}</td>
                <td>${formatNum(d.sell_price)}</td>
                <td><span class="alert-badge ${stockClass === 'low' ? 'danger' : 'success'}">${d.quantity}</span></td>
                <td>${d.expiry_date ? (expiryWarning ? '<span class="alert-badge warning">' + d.expiry_date + '</span>' : d.expiry_date) : '-'}</td>
                <td>
                    <button class="btn btn-primary btn-sm" onclick="editDrug(${d.id})">✏️</button>
                    <button class="btn btn-danger btn-sm" onclick="deleteDrug(${d.id}, '${d.name.replace(/'/g, "\\'")}')">🗑️</button>
                </td>
            </tr>`;
        }).join('');
}

async function loadCategories() {
    const cats = await api('/api/drugs/categories/list');
    const filter = document.getElementById('drugCategoryFilter');
    const current = filter.value;
    filter.innerHTML = '<option value="">كل التصنيفات</option>' + cats.map(c => `<option value="${c}" ${c === current ? 'selected' : ''}>${c}</option>`).join('');

    const datalist = document.getElementById('categoryList');
    datalist.innerHTML = cats.map(c => `<option value="${c}">`).join('');
}

function openDrugModal(drug = null) {
    document.getElementById('drugModalTitle').textContent = drug ? 'تعديل الدواء' : 'إضافة دواء جديد';
    document.getElementById('drugId').value = drug ? drug.id : '';
    document.getElementById('drugName').value = drug ? drug.name : '';
    document.getElementById('drugScientific').value = drug ? drug.scientific_name || '' : '';
    document.getElementById('drugCategory').value = drug ? drug.category || '' : '';
    document.getElementById('drugCompany').value = drug ? drug.company || '' : '';
    document.getElementById('drugBarcode').value = drug ? drug.barcode || '' : '';
    document.getElementById('drugBuyPrice').value = drug ? drug.buy_price : '';
    document.getElementById('drugSellPrice').value = drug ? drug.sell_price : '';
    document.getElementById('drugQuantity').value = drug ? drug.quantity : 0;
    document.getElementById('drugMinQuantity').value = drug ? drug.min_quantity : 5;
    document.getElementById('drugExpiry').value = drug ? drug.expiry_date || '' : '';
    document.getElementById('drugNotes').value = drug ? drug.notes || '' : '';
    openModal('drugModal');
}

async function editDrug(id) {
    const drug = await api(`/api/drugs/${id}`);
    openDrugModal(drug);
}

async function saveDrug(e) {
    e.preventDefault();
    const id = document.getElementById('drugId').value;
    const data = {
        name: document.getElementById('drugName').value,
        scientific_name: document.getElementById('drugScientific').value,
        category: document.getElementById('drugCategory').value,
        company: document.getElementById('drugCompany').value,
        barcode: document.getElementById('drugBarcode').value,
        buy_price: parseFloat(document.getElementById('drugBuyPrice').value) || 0,
        sell_price: parseFloat(document.getElementById('drugSellPrice').value) || 0,
        quantity: parseInt(document.getElementById('drugQuantity').value) || 0,
        min_quantity: parseInt(document.getElementById('drugMinQuantity').value) || 5,
        expiry_date: document.getElementById('drugExpiry').value,
        notes: document.getElementById('drugNotes').value,
    };

    if (id) {
        await api(`/api/drugs/${id}`, 'PUT', data);
        showToast('تم تحديث الدواء بنجاح');
    } else {
        await api('/api/drugs', 'POST', data);
        showToast('تمت إضافة الدواء بنجاح');
    }
    closeModal('drugModal');
    loadDrugs();
}

async function deleteDrug(id, name) {
    if (!confirm(`هل أنت متأكد من حذف "${name}"؟`)) return;
    await api(`/api/drugs/${id}`, 'DELETE');
    showToast('تم حذف الدواء');
    loadDrugs();
}

// =================== POS ===================
async function loadPOS() {
    allDrugs = await api('/api/drugs');
    searchDrugsPOS();
    loadPOSCustomers();
}

function searchDrugsPOS() {
    const query = document.getElementById('posSearch').value.toLowerCase();
    const filtered = allDrugs.filter(d =>
        d.name.toLowerCase().includes(query) ||
        (d.scientific_name && d.scientific_name.toLowerCase().includes(query)) ||
        (d.barcode && d.barcode.includes(query))
    ).filter(d => d.quantity > 0);

    document.getElementById('posDrugResults').innerHTML = filtered.length === 0
        ? '<p style="text-align:center;color:#bdc3c7;padding:40px">لا توجد نتائج</p>'
        : filtered.map(d => `
            <div class="drug-card" onclick="addToCart(${d.id})">
                <h4>${d.name}</h4>
                <div class="drug-category">${d.category || ''}</div>
                <div class="drug-prices">
                    <span>💰 ${formatNum(d.sell_price)} ج.م</span>
                </div>
                <div class="drug-stock ${d.quantity <= d.min_quantity ? 'low' : ''}">
                    المخزون: ${d.quantity}
                </div>
            </div>
        `).join('');
}

function addToCart(drugId) {
    const drug = allDrugs.find(d => d.id === drugId);
    if (!drug) return;

    const existing = cart.find(c => c.drug_id === drugId);
    if (existing) {
        if (existing.quantity >= drug.quantity) {
            showToast('الكمية غير كافية في المخزون', 'error');
            return;
        }
        existing.quantity++;
    } else {
        if (drug.quantity <= 0) {
            showToast('هذا الدواء نفد من المخزون', 'error');
            return;
        }
        cart.push({ drug_id: drugId, name: drug.name, unit_price: drug.sell_price, quantity: 1, maxQty: drug.quantity });
    }
    renderCart();
    showToast(`تمت إضافة ${drug.name} للسلة`);
}

function renderCart() {
    const container = document.getElementById('cartItems');
    if (cart.length === 0) {
        container.innerHTML = '<div class="empty-cart"><div class="icon">🛒</div><p>السلة فاضية</p></div>';
        updateCartSummary();
        return;
    }
    container.innerHTML = cart.map((item, i) => `
        <div class="cart-item">
            <div class="cart-item-info">
                <h4>${item.name}</h4>
                <span>${formatNum(item.unit_price)} ج.م للوحدة</span>
            </div>
            <div class="cart-item-qty">
                <button onclick="changeCartQty(${i}, -1)">-</button>
                <span>${item.quantity}</span>
                <button onclick="changeCartQty(${i}, 1)">+</button>
            </div>
            <div class="cart-item-total">${formatNum(item.unit_price * item.quantity)} ج.م</div>
            <button class="cart-item-remove" onclick="removeCartItem(${i})">✕</button>
        </div>
    `).join('');
    updateCartSummary();
}

function changeCartQty(index, delta) {
    const newQty = cart[index].quantity + delta;
    if (newQty <= 0) {
        cart.splice(index, 1);
    } else if (newQty > cart[index].maxQty) {
        showToast('الكمية غير كافية في المخزون', 'error');
        return;
    }
    cart[index].quantity = newQty;
    renderCart();
}

function removeCartItem(index) {
    cart.splice(index, 1);
    renderCart();
}

function clearCart() {
    cart = [];
    renderCart();
}

function updateCartSummary() {
    const total = cart.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
    const discount = parseFloat(document.getElementById('cartDiscount').value) || 0;
    const finalTotal = total - discount;
    document.getElementById('cartTotal').textContent = formatNum(total);
    document.getElementById('cartFinalTotal').textContent = formatNum(finalTotal);
}

async function loadPOSCustomers() {
    const customers = await api('/api/customers');
    const select = document.getElementById('posCustomer');
    select.innerHTML = '<option value="">عميل عادي (بدون حساب)</option>' +
        customers.map(c => `<option value="${c.id}">${c.name}${c.phone ? ' - ' + c.phone : ''}</option>`).join('');
}

async function completeSale() {
    if (cart.length === 0) {
        showToast('السلة فاضية!', 'error');
        return;
    }

    const total = cart.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
    const discount = parseFloat(document.getElementById('cartDiscount').value) || 0;
    const paid = parseFloat(document.getElementById('paidAmount').value) || 0;
    const finalTotal = total - discount;

    if (paid < finalTotal && document.getElementById('posCustomer').value === '') {
        if (!confirm(`المبلغ المدفوع (${formatNum(paid)}) أقل من الإجمالي (${formatNum(finalTotal)}).\nهل تريد تسجيل المتبقي على العميل؟`)) {
            return;
        }
    }

    const data = {
        customer_id: document.getElementById('posCustomer').value || null,
        items: cart.map(item => ({ drug_id: item.drug_id, quantity: item.quantity, unit_price: item.unit_price })),
        discount,
        paid: Math.min(paid, finalTotal),
        payment_method: document.getElementById('paymentMethod').value,
        notes: ''
    };

    const result = await api('/api/sales', 'POST', data);
    if (result.error) {
        showToast(result.error, 'error');
        return;
    }

    showToast(`تم تسجيل البيع بنجاح - الإجمالي: ${formatNum(result.total)} ج.م`);
    cart = [];
    document.getElementById('cartDiscount').value = 0;
    document.getElementById('paidAmount').value = '';
    document.getElementById('posCustomer').value = '';
    renderCart();
    allDrugs = await api('/api/drugs');
    searchDrugsPOS();
}

// =================== Sales ===================
async function loadSales() {
    const from = document.getElementById('salesFrom')?.value || '';
    const to = document.getElementById('salesTo')?.value || '';
    let url = '/api/sales?';
    if (from && to) url += `from=${from}&to=${to}`;
    const sales = await api(url);

    document.getElementById('salesTable').innerHTML = sales.length === 0
        ? '<tr><td colspan="8" style="text-align:center;color:#bdc3c7">لا توجد مبيعات</td></tr>'
        : sales.map(s => `<tr>
            <td>${s.id}</td>
            <td>${s.customer_name || 'عميل عادي'}</td>
            <td>${formatNum(s.total)} ج.م</td>
            <td>${formatNum(s.discount)}</td>
            <td>${formatNum(s.paid)}</td>
            <td>${s.remaining > 0 ? '<span class="alert-badge danger">' + formatNum(s.remaining) + '</span>' : '<span class="alert-badge success">0</span>'}</td>
            <td>${s.created_at}</td>
            <td><button class="btn btn-primary btn-sm" onclick="viewSale(${s.id})">👁️</button></td>
        </tr>`).join('');
}

async function viewSale(id) {
    const sale = await api(`/api/sales/${id}`);
    document.getElementById('saleDetails').innerHTML = `
        <div style="margin-bottom:20px">
            <p><strong>رقم الفاتورة:</strong> ${sale.id}</p>
            <p><strong>العميل:</strong> ${sale.customer_name || 'عميل عادي'}</p>
            <p><strong>الموبايل:</strong> ${sale.customer_phone || '-'}</p>
            <p><strong>التاريخ:</strong> ${sale.created_at}</p>
            <p><strong>طريقة الدفع:</strong> ${sale.payment_method === 'cash' ? 'كاش' : sale.payment_method === 'card' ? 'كارت' : 'تحويل بنكي'}</p>
        </div>
        <table>
            <thead><tr><th>الدواء</th><th>الكمية</th><th>سعر الوحدة</th><th>الإجمالي</th></tr></thead>
            <tbody>
                ${sale.items.map(item => `<tr>
                    <td>${item.drug_name}</td>
                    <td>${item.quantity}</td>
                    <td>${formatNum(item.unit_price)} ج.م</td>
                    <td>${formatNum(item.total)} ج.م</td>
                </tr>`).join('')}
            </tbody>
        </table>
        <div style="margin-top:15px;text-align:left">
            <p><strong>المجموع:</strong> ${formatNum(sale.total + sale.discount)} ج.م</p>
            <p><strong>الخصم:</strong> ${formatNum(sale.discount)} ج.م</p>
            <p><strong>الإجمالي:</strong> ${formatNum(sale.total)} ج.م</p>
            <p><strong>المدفوع:</strong> ${formatNum(sale.paid)} ج.م</p>
            ${sale.remaining > 0 ? `<p style="color:#e74c3c"><strong>المتبقي:</strong> ${formatNum(sale.remaining)} ج.م</p>` : ''}
        </div>
    `;
    openModal('viewSaleModal');
}

function printInvoice() {
    window.print();
}

// =================== Customers ===================
async function loadCustomers() {
    const search = document.getElementById('customerSearch')?.value || '';
    let url = '/api/customers?';
    if (search) url += `search=${encodeURIComponent(search)}`;
    const customers = await api(url);

    document.getElementById('customersTable').innerHTML = customers.length === 0
        ? '<tr><td colspan="6" style="text-align:center;color:#bdc3c7">لا يوجد عملاء</td></tr>'
        : customers.map((c, i) => `<tr>
            <td>${i + 1}</td>
            <td>${c.name}</td>
            <td>${c.phone || '-'}</td>
            <td>${c.email || '-'}</td>
            <td>${c.address || '-'}</td>
            <td>
                <button class="btn btn-primary btn-sm" onclick="editCustomer(${c.id})">✏️</button>
                <button class="btn btn-danger btn-sm" onclick="deleteCustomer(${c.id}, '${c.name.replace(/'/g, "\\'")}')">🗑️</button>
            </td>
        </tr>`).join('');
}

function openCustomerModal(customer = null) {
    document.getElementById('customerModalTitle').textContent = customer ? 'تعديل العميل' : 'إضافة عميل';
    document.getElementById('customerId').value = customer ? customer.id : '';
    document.getElementById('customerName').value = customer ? customer.name : '';
    document.getElementById('customerPhone').value = customer ? customer.phone || '' : '';
    document.getElementById('customerEmail').value = customer ? customer.email || '' : '';
    document.getElementById('customerAddress').value = customer ? customer.address || '' : '';
    document.getElementById('customerNotes').value = customer ? customer.notes || '' : '';
    openModal('customerModal');
}

async function editCustomer(id) {
    const customer = await api(`/api/customers/${id}`);
    openCustomerModal(customer);
}

async function saveCustomer(e) {
    e.preventDefault();
    const id = document.getElementById('customerId').value;
    const data = {
        name: document.getElementById('customerName').value,
        phone: document.getElementById('customerPhone').value,
        email: document.getElementById('customerEmail').value,
        address: document.getElementById('customerAddress').value,
        notes: document.getElementById('customerNotes').value,
    };
    if (id) {
        await api(`/api/customers/${id}`, 'PUT', data);
        showToast('تم تحديث بيانات العميل');
    } else {
        await api('/api/customers', 'POST', data);
        showToast('تمت إضافة العميل بنجاح');
    }
    closeModal('customerModal');
    loadCustomers();
}

async function deleteCustomer(id, name) {
    if (!confirm(`هل أنت متأكد من حذف "${name}"؟`)) return;
    await api(`/api/customers/${id}`, 'DELETE');
    showToast('تم حذف العميل');
    loadCustomers();
}

// =================== Suppliers ===================
async function loadSuppliers() {
    const search = document.getElementById('supplierSearch')?.value || '';
    let url = '/api/suppliers?';
    if (search) url += `search=${encodeURIComponent(search)}`;
    const suppliers = await api(url);

    document.getElementById('suppliersTable').innerHTML = suppliers.length === 0
        ? '<tr><td colspan="6" style="text-align:center;color:#bdc3c7">لا يوجد موردين</td></tr>'
        : suppliers.map((s, i) => `<tr>
            <td>${i + 1}</td>
            <td>${s.name}</td>
            <td>${s.phone || '-'}</td>
            <td>${s.company || '-'}</td>
            <td>${s.email || '-'}</td>
            <td>
                <button class="btn btn-primary btn-sm" onclick="editSupplier(${s.id})">✏️</button>
                <button class="btn btn-danger btn-sm" onclick="deleteSupplier(${s.id}, '${s.name.replace(/'/g, "\\'")}')">🗑️</button>
            </td>
        </tr>`).join('');
}

function openSupplierModal(supplier = null) {
    document.getElementById('supplierModalTitle').textContent = supplier ? 'تعديل المورد' : 'إضافة مورد';
    document.getElementById('supplierId').value = supplier ? supplier.id : '';
    document.getElementById('supplierName').value = supplier ? supplier.name : '';
    document.getElementById('supplierPhone').value = supplier ? supplier.phone || '' : '';
    document.getElementById('supplierCompany').value = supplier ? supplier.company || '' : '';
    document.getElementById('supplierEmail').value = supplier ? supplier.email || '' : '';
    document.getElementById('supplierAddress').value = supplier ? supplier.address || '' : '';
    document.getElementById('supplierNotes').value = supplier ? supplier.notes || '' : '';
    openModal('supplierModal');
}

async function editSupplier(id) {
    const supplier = await api(`/api/suppliers/${id}`);
    openSupplierModal(supplier);
}

async function saveSupplier(e) {
    e.preventDefault();
    const id = document.getElementById('supplierId').value;
    const data = {
        name: document.getElementById('supplierName').value,
        phone: document.getElementById('supplierPhone').value,
        email: document.getElementById('supplierEmail').value,
        address: document.getElementById('supplierAddress').value,
        company: document.getElementById('supplierCompany').value,
        notes: document.getElementById('supplierNotes').value,
    };
    if (id) {
        await api(`/api/suppliers/${id}`, 'PUT', data);
        showToast('تم تحديث بيانات المورد');
    } else {
        await api('/api/suppliers', 'POST', data);
        showToast('تمت إضافة المورد بنجاح');
    }
    closeModal('supplierModal');
    loadSuppliers();
}

async function deleteSupplier(id, name) {
    if (!confirm(`هل أنت متأكد من حذف "${name}"؟`)) return;
    await api(`/api/suppliers/${id}`, 'DELETE');
    showToast('تم حذف المورد');
    loadSuppliers();
}

// =================== Purchases ===================
async function loadPurchases() {
    const purchases = await api('/api/purchases');
    document.getElementById('purchasesTable').innerHTML = purchases.length === 0
        ? '<tr><td colspan="5" style="text-align:center;color:#bdc3c7">لا توجد طلبات</td></tr>'
        : purchases.map(p => {
            const statusClass = p.status === 'completed' ? 'success' : p.status === 'cancelled' ? 'danger' : 'warning';
            const statusText = p.status === 'completed' ? 'تم التوريد' : p.status === 'cancelled' ? 'ملغي' : 'قيد الانتظار';
            return `<tr>
                <td>${p.id}</td>
                <td>${p.supplier_name || '-'}</td>
                <td>${formatNum(p.total)} ج.م</td>
                <td><span class="alert-badge ${statusClass}">${statusText}</span></td>
                <td>${p.created_at}</td>
            </tr>`;
        }).join('');
}

async function openPurchaseModal() {
    const [suppliers, drugs] = await Promise.all([api('/api/suppliers'), api('/api/drugs')]);
    allDrugs = drugs;

    const supplierSelect = document.getElementById('purchaseSupplier');
    supplierSelect.innerHTML = '<option value="">اختر المورد</option>' + suppliers.map(s => `<option value="${s.id}">${s.name}</option>`).join('');

    document.getElementById('purchaseItems').innerHTML = `
        <div class="form-row purchase-item" style="margin-bottom:10px;align-items:end">
            <div class="form-group" style="flex:2"><label>الدواء *</label><select class="purchase-drug" required>${drugs.map(d => `<option value="${d.id}">${d.name}</option>`).join('')}</select></div>
            <div class="form-group" style="flex:1"><label>الكمية *</label><input type="number" class="purchase-qty" min="1" value="1" required></div>
            <div class="form-group" style="flex:1"><label>سعر الوحدة</label><input type="number" class="purchase-price" min="0" step="0.01" value="0"></div>
            <button type="button" class="btn btn-danger btn-sm" onclick="this.closest('.purchase-item').remove()">✕</button>
        </div>
    `;
    openModal('purchaseModal');
}

function addPurchaseItemRow() {
    const html = `
        <div class="form-row purchase-item" style="margin-bottom:10px;align-items:end">
            <div class="form-group" style="flex:2"><label>الدواء *</label><select class="purchase-drug" required>${allDrugs.map(d => `<option value="${d.id}">${d.name}</option>`).join('')}</select></div>
            <div class="form-group" style="flex:1"><label>الكمية *</label><input type="number" class="purchase-qty" min="1" value="1" required></div>
            <div class="form-group" style="flex:1"><label>سعر الوحدة</label><input type="number" class="purchase-price" min="0" step="0.01" value="0"></div>
            <button type="button" class="btn btn-danger btn-sm" onclick="this.closest('.purchase-item').remove()">✕</button>
        </div>
    `;
    document.getElementById('purchaseItems').insertAdjacentHTML('beforeend', html);
}

async function savePurchase(e) {
    e.preventDefault();
    const items = [];
    document.querySelectorAll('.purchase-item').forEach(row => {
        items.push({
            drug_id: parseInt(row.querySelector('.purchase-drug').value),
            quantity: parseInt(row.querySelector('.purchase-qty').value),
            unit_price: parseFloat(row.querySelector('.purchase-price').value) || 0
        });
    });

    if (items.length === 0) {
        showToast('أضف صنفاً واحداً على الأقل', 'error');
        return;
    }

    const data = {
        supplier_id: document.getElementById('purchaseSupplier').value || null,
        items,
        notes: document.getElementById('purchaseNotes').value,
    };

    const result = await api('/api/purchases', 'POST', data);
    if (result.error) {
        showToast(result.error, 'error');
        return;
    }
    showToast('تم تسجيل طلب الشراء بنجاح');
    closeModal('purchaseModal');
    loadPurchases();
}

// =================== Reports ===================
function showReportTab(tab) {
    currentReportTab = tab;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    event.target.classList.add('active');
    loadCurrentReport();
}

async function loadCurrentReport() {
    const from = document.getElementById('reportFrom')?.value || '';
    const to = document.getElementById('reportTo')?.value || '';
    let url = '';
    if (from && to) url += `?from=${from}&to=${to}`;

    switch (currentReportTab) {
        case 'sales-report': {
            const data = await api('/api/reports/sales' + url);
            const daily = await api('/api/reports/daily-sales' + url);
            document.getElementById('reportData').innerHTML = `
                <div class="stats-grid">
                    <div class="stat-card"><div class="stat-icon blue">💰</div><div class="stat-info"><h3>${formatNum(data.totalSales)} ج.م</h3><p>إجمالي المبيعات</p></div></div>
                    <div class="stat-card"><div class="stat-icon green">✅</div><div class="stat-info"><h3>${formatNum(data.totalPaid)} ج.م</h3><p>المدفوع</p></div></div>
                    <div class="stat-card"><div class="stat-icon red">⏳</div><div class="stat-info"><h3>${formatNum(data.totalRemaining)} ج.م</h3><p>المتبقي</p></div></div>
                    <div class="stat-card"><div class="stat-icon purple">🧾</div><div class="stat-info"><h3>${data.salesCount}</h3><p>عدد الفواتير</p></div></div>
                    <div class="stat-card"><div class="stat-icon orange">📊</div><div class="stat-info"><h3>${formatNum(data.avgSale)} ج.م</h3><p>متوسط الفاتورة</p></div></div>
                </div>
                <div class="table-container">
                    <h3 style="margin-bottom:15px">المبيعات اليومية</h3>
                    <table>
                        <thead><tr><th>التاريخ</th><th>عدد المبيعات</th><th>الإجمالي</th></tr></thead>
                        <tbody>
                            ${daily.length === 0 ? '<tr><td colspan="3" style="text-align:center;color:#bdc3c7">لا توجد بيانات</td></tr>' :
                daily.map(d => `<tr><td>${d.date}</td><td>${d.count}</td><td>${formatNum(d.total)} ج.م</td></tr>`).join('')}
                        </tbody>
                    </table>
                </div>
            `;
            break;
        }
        case 'profit-report': {
            const data = await api('/api/reports/profit' + url);
            document.getElementById('reportData').innerHTML = `
                <div class="stats-grid">
                    <div class="stat-card"><div class="stat-icon green">💰</div><div class="stat-info"><h3>${formatNum(data.profit)} ج.م</h3><p>صافي الربح</p></div></div>
                </div>
            `;
            break;
        }
        case 'top-drugs': {
            const data = await api('/api/reports/top-drugs');
            document.getElementById('reportData').innerHTML = `
                <div class="table-container">
                    <table>
                        <thead><tr><th>#</th><th>الدواء</th><th>الكمية المباعة</th><th>إجمالي المبيعات</th></tr></thead>
                        <tbody>
                            ${data.length === 0 ? '<tr><td colspan="4" style="text-align:center;color:#bdc3c7">لا توجد بيانات</td></tr>' :
                data.map((d, i) => `<tr><td>${i + 1}</td><td>${d.name}</td><td>${d.total_sold}</td><td>${formatNum(d.total_revenue)} ج.م</td></tr>`).join('')}
                        </tbody>
                    </table>
                </div>
            `;
            break;
        }
    }
}

// =================== Alerts ===================
async function loadAlerts() {
    const [lowStock, expiring] = await Promise.all([
        api('/api/drugs-alerts/low-stock'),
        api('/api/drugs-alerts/expiring')
    ]);

    document.getElementById('lowStockCount').textContent = lowStock.length;
    document.getElementById('expiringCount').textContent = expiring.length;

    document.getElementById('lowStockTable').innerHTML = lowStock.length === 0
        ? '<tr><td colspan="4" style="text-align:center;color:#27ae60">كل الأدوية مخزونها كافي ✅</td></tr>'
        : lowStock.map((d, i) => `<tr>
            <td>${i + 1}</td>
            <td>${d.name}</td>
            <td><span class="alert-badge danger">${d.quantity}</span></td>
            <td>${d.min_quantity}</td>
        </tr>`).join('');

    document.getElementById('expiringTable').innerHTML = expiring.length === 0
        ? '<tr><td colspan="4" style="text-align:center;color:#27ae60">لا توجد أدوية قارب انتهاء صلاحيتها ✅</td></tr>'
        : expiring.map((d, i) => {
            const daysLeft = Math.ceil((new Date(d.expiry_date) - new Date()) / (1000 * 60 * 60 * 24));
            return `<tr>
                <td>${i + 1}</td>
                <td>${d.name}</td>
                <td><span class="alert-badge warning">${d.expiry_date}</span></td>
                <td><span class="alert-badge ${daysLeft <= 30 ? 'danger' : 'warning'}">${daysLeft} يوم</span></td>
            </tr>`;
        }).join('');
}

// =================== Helpers ===================
function formatNum(num) {
    return parseFloat(num || 0).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// =================== Init ===================
loadDashboard();