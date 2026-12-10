// --- بيانات الشركة للطباعة (قم بتعديلها هنا لتظهر في جميع الفواتير والتقارير) ---
const COMPANY_INFO = {
    name: "شركة النور للتجارة والتوريدات",
    owner: "أ/ محمد أحمد",
    phone: "01000000000"
};

let products = JSON.parse(localStorage.getItem('erp_products')) || [];
let invoices = JSON.parse(localStorage.getItem('erp_invoices')) || [];
let parties = JSON.parse(localStorage.getItem('erp_parties')) || [];
let treasury = JSON.parse(localStorage.getItem('erp_treasury')) || { cash: 0, vodafone: 0, instapay: 0, transactions: [] };
let employees = JSON.parse(localStorage.getItem('erp_employees')) || [];
let monthlyProfit = parseFloat(localStorage.getItem('erp_monthly_profit')) || 0;
let totalReturnsAmount = parseFloat(localStorage.getItem('erp_total_returns')) || 0;

let currentTab = localStorage.getItem('erp_active_tab') || 'purchases';
let carts = JSON.parse(localStorage.getItem('erp_open_carts')) || { sale: [], purchase: [], saleReturn: [], purchaseReturn: [] };

let activePageNum = {
    purchase: localStorage.getItem('erp_open_page_purchase') || '1',
    sale: localStorage.getItem('erp_open_page_sale') || '1',
    saleReturn: localStorage.getItem('erp_open_page_saleReturn') || '1',
    purchaseReturn: localStorage.getItem('erp_open_page_purchaseReturn') || '1'
};

const tabToMode = {
    sales: 'sale',
    purchases: 'purchase',
    saleReturns: 'saleReturn',
    purchaseReturns: 'purchaseReturn'
};

const modeToTypeMap = {
    purchase: 'مشتريات',
    sale: 'مبيعات',
    saleReturn: 'مرتجع مبيعات',
    purchaseReturn: 'مرتجع مشتريات'
};

function saveDraftForCurrentPage(mode) {
    const pageNum = activePageNum[mode];
    if (!pageNum) return;
    const draftKey = `erp_draft_${mode}_${pageNum}`;
    const draftData = {
        items: carts[mode] || [],
        party: document.getElementById(`${mode}Party`) ? document.getElementById(`${mode}Party`).value : '',
        payment: document.getElementById(`${mode}Payment`) ? document.getElementById(`${mode}Payment`).value : 'cash',
        paid: document.getElementById(`${mode}Paid`) ? document.getElementById(`${mode}Paid`).value : ''
    };
    localStorage.setItem(draftKey, JSON.stringify(draftData));
}

function saveOpenCarts() {
    localStorage.setItem('erp_open_carts', JSON.stringify(carts));
    if (tabToMode[currentTab]) {
        saveDraftForCurrentPage(tabToMode[currentTab]);
    }
}

function saveOpenHeaders() {
    ['purchase', 'sale', 'saleReturn', 'purchaseReturn'].forEach(mode => {
        const partyEl = document.getElementById(`${mode}Party`);
        const payEl = document.getElementById(`${mode}Payment`);
        const paidEl = document.getElementById(`${mode}Paid`);
        const ledgerEl = document.getElementById(`${mode}Ledger`);

        if (partyEl) localStorage.setItem(`erp_open_party_${mode}`, partyEl.value);
        if (payEl) localStorage.setItem(`erp_open_pay_${mode}`, payEl.value);
        if (paidEl) localStorage.setItem(`erp_open_paid_${mode}`, paidEl.value);
        if (ledgerEl) localStorage.setItem(`erp_open_page_${mode}`, ledgerEl.value);
        saveDraftForCurrentPage(mode);
    });
}

function saveAll() {
    localStorage.setItem('erp_products', JSON.stringify(products));
    localStorage.setItem('erp_invoices', JSON.stringify(invoices));
    localStorage.setItem('erp_parties', JSON.stringify(parties));
    localStorage.setItem('erp_treasury', JSON.stringify(treasury));
    localStorage.setItem('erp_employees', JSON.stringify(employees));
    localStorage.setItem('erp_monthly_profit', monthlyProfit.toString());
    localStorage.setItem('erp_total_returns', totalReturnsAmount.toString());
    saveOpenCarts();
    saveOpenHeaders();
    renderAll();
}
function openTab(tabId, btn) {
    currentTab = tabId;
    localStorage.setItem('erp_active_tab', tabId);
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    if (btn) btn.classList.add('active');

    const footer = document.getElementById('invoiceFooter');
    if (tabToMode[tabId]) {
        footer.style.display = 'flex';
        updateFooterTotals();
    } else {
        footer.style.display = 'none';
    }
}

function loadPageToCart(mode) {
    saveDraftForCurrentPage(mode);
    const newPageNum = document.getElementById(`${mode}Ledger`).value.trim();
    if (!newPageNum) return;

    activePageNum[mode] = newPageNum;
    localStorage.setItem(`erp_open_page_${mode}`, newPageNum);

    const invType = modeToTypeMap[mode];
    const savedInv = invoices.find(inv => inv.type === invType && String(inv.ledger).trim() === newPageNum);
    const savedDraft = JSON.parse(localStorage.getItem(`erp_draft_${mode}_${newPageNum}`));

    if (savedDraft && savedDraft.items && savedDraft.items.length > 0) {
        carts[mode] = savedDraft.items;
        document.getElementById(`${mode}Party`).value = savedDraft.party || '';
        document.getElementById(`${mode}Payment`).value = savedDraft.payment || 'cash';
        if (document.getElementById(`${mode}Paid`)) document.getElementById(`${mode}Paid`).value = savedDraft.paid || '';
    } else if (savedInv) {
        carts[mode] = JSON.parse(JSON.stringify(savedInv.items));
        document.getElementById(`${mode}Party`).value = savedInv.partyName.includes('نقدي') ? '' : savedInv.partyName;
        document.getElementById(`${mode}Payment`).value = savedInv.method || 'cash';
        if (document.getElementById(`${mode}Paid`)) document.getElementById(`${mode}Paid`).value = savedInv.paid || '';
    } else {
        carts[mode] = [];
        document.getElementById(`${mode}Party`).value = savedDraft ? (savedDraft.party || '') : '';
        if (document.getElementById(`${mode}Paid`)) document.getElementById(`${mode}Paid`).value = '';
    }

    saveOpenCarts();
    saveOpenHeaders();
    renderCart(mode);
}

function startNewPage(mode) {
    saveDraftForCurrentPage(mode);
    const invType = modeToTypeMap[mode];
    const typeInvoices = invoices.filter(inv => inv.type === invType);
    const maxPage = typeInvoices.reduce((max, inv) => Math.max(max, parseInt(inv.ledger) || 0), 0);
    const currentVal = parseInt(document.getElementById(`${mode}Ledger`).value) || 0;
    const nextPage = String(Math.max(maxPage, currentVal) + 1);

    document.getElementById(`${mode}Ledger`).value = nextPage;
    activePageNum[mode] = nextPage;
    localStorage.setItem(`erp_open_page_${mode}`, nextPage);

    carts[mode] = [];
    document.getElementById(`${mode}Party`).value = '';
    if (document.getElementById(`${mode}Paid`)) document.getElementById(`${mode}Paid`).value = '';
    saveDraftForCurrentPage(mode);
    saveOpenCarts();
    saveOpenHeaders();
    renderCart(mode);
}
let isSaleCostVisible = false;

function toggleSaleCost() {
    isSaleCostVisible = !isSaleCostVisible;
    const costInput = document.getElementById('sale_secretCost');
    const btnIcon = document.querySelector('#toggleCostBtn i');
    if (isSaleCostVisible) {
        costInput.style.display = 'block';
        btnIcon.className = 'bi bi-eye-slash';
    } else {
        costInput.style.display = 'none';
        btnIcon.className = 'bi bi-eye';
    }
}

function generateNextProductCode() {
    let maxNum = 1000;
    products.forEach(p => {
        const num = parseInt(p.code);
        if (!isNaN(num) && num > maxNum) maxNum = num;
    });
    carts.purchase.forEach(item => {
        const num = parseInt(item.code);
        if (!isNaN(num) && num > maxNum) maxNum = num;
    });
    return String(maxNum + 1);
}

function handlePurchaseNameInput() {
    const nameInput = document.getElementById('purchase_name').value.trim();
    const warehouse = document.getElementById('purchaseWarehouse').value;

    if (!nameInput) {
        document.getElementById('purchase_code').value = '';
        document.getElementById('purchase_stock').value = '0';
        return;
    }

    const prod = products.find(p => String(p.name).trim().toLowerCase() === nameInput.toLowerCase());
    if (prod) {
        document.getElementById('purchase_code').value = prod.code;
        document.getElementById('purchase_stock').value = warehouse === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
        document.getElementById('purchase_buyPrice').value = prod.buyPrice;
        document.getElementById('purchase_wholesalePrice').value = prod.wholesalePrice || prod.sellPrice;
        document.getElementById('purchase_sellPrice').value = prod.sellPrice;
        return;
    }

    const inCart = carts.purchase.find(item => String(item.name).trim().toLowerCase() === nameInput.toLowerCase());
    if (inCart) {
        document.getElementById('purchase_code').value = inCart.code;
        document.getElementById('purchase_buyPrice').value = inCart.buyPrice;
        document.getElementById('purchase_wholesalePrice').value = inCart.wholesalePrice || inCart.sellPrice;
        document.getElementById('purchase_sellPrice').value = inCart.sellPrice;
        return;
    }

    document.getElementById('purchase_code').value = generateNextProductCode();
    document.getElementById('purchase_stock').value = '0';
}

function lookupProduct(mode) {
    const code = document.getElementById(`${mode}_code`).value.trim().toLowerCase();
    const warehouse = document.getElementById(`${mode}Warehouse`).value;
    const prod = products.find(p => String(p.code).trim().toLowerCase() === code);

    if (prod) {
        document.getElementById(`${mode}_name`).value = prod.name;
        const currentStock = warehouse === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
        document.getElementById(`${mode}_stock`).value = currentStock;

        if (mode === 'purchase') {
            document.getElementById('purchase_buyPrice').value = prod.buyPrice;
            document.getElementById('purchase_wholesalePrice').value = prod.wholesalePrice || prod.sellPrice;
            document.getElementById('purchase_sellPrice').value = prod.sellPrice;
        } else if (mode === 'purchaseReturn') {
            document.getElementById('purchaseReturn_price').value = prod.buyPrice;
        } else if (mode === 'sale') {
            const priceType = document.getElementById('salePriceType') ? document.getElementById('salePriceType').value : 'retail';
            document.getElementById('sale_price').value = priceType === 'wholesale' ? (prod.wholesalePrice || prod.sellPrice) : prod.sellPrice;
            if (document.getElementById('sale_secretCost')) {
                document.getElementById('sale_secretCost').value = `${(prod.buyPrice || 0).toFixed(2)} ج.م`;
            }
        } else {
            document.getElementById(`${mode}_price`).value = prod.sellPrice;
        }
    } else {
        document.getElementById(`${mode}_stock`).value = '0';
        if (mode === 'sale' && document.getElementById('sale_secretCost')) {
            document.getElementById('sale_secretCost').value = '';
        }
    }
}

function lookupProductByName(mode) {
    const nameInput = document.getElementById(`${mode}_name`).value.trim().toLowerCase();
    const warehouse = document.getElementById(`${mode}Warehouse`).value;
    const prod = products.find(p => String(p.name).trim().toLowerCase() === nameInput);

    if (prod) {
        document.getElementById(`${mode}_code`).value = prod.code;
        const currentStock = warehouse === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
        document.getElementById(`${mode}_stock`).value = currentStock;

        if (mode === 'purchaseReturn') {
            document.getElementById('purchaseReturn_price').value = prod.buyPrice;
        } else if (mode === 'sale') {
            const priceType = document.getElementById('salePriceType') ? document.getElementById('salePriceType').value : 'retail';
            document.getElementById('sale_price').value = priceType === 'wholesale' ? (prod.wholesalePrice || prod.sellPrice) : prod.sellPrice;
            if (document.getElementById('sale_secretCost')) {
                document.getElementById('sale_secretCost').value = `${(prod.buyPrice || 0).toFixed(2)} ج.م`;
            }
        } else {
            document.getElementById(`${mode}_price`).value = prod.sellPrice;
        }
    }
}

function stepEnter(e, nextTarget) {
    if (e.key !== 'Enter') return;
    e.preventDefault();

    if (nextTarget.startsWith('ADD_')) {
        const mode = nextTarget.replace('ADD_', '');
        return addEntryToCart(mode);
    }

    const nextEl = document.getElementById(nextTarget);
    if (nextEl) {
        nextEl.focus();
        nextEl.select();
    }
}
function addEntryToCart(mode) {
    let code = document.getElementById(`${mode}_code`).value.trim();
    const name = document.getElementById(`${mode}_name`).value.trim();
    const qty = parseFloat(document.getElementById(`${mode}_qty`).value) || 0;
    const discount = parseFloat(document.getElementById(`${mode}_discount`).value) || 0;

    if (mode === 'purchase' && !code && name) {
        code = generateNextProductCode();
    }

    if (!code || !name) return alert('⚠️ أدخل اسم الصنف أولاً!');
    if (qty <= 0) return alert('⚠️ الكمية يجب أن تكون أكبر من صفر!');

    if (mode === 'purchase') {
        const buyPrice = parseFloat(document.getElementById('purchase_buyPrice').value) || 0;
        const wholesalePrice = parseFloat(document.getElementById('purchase_wholesalePrice').value) || 0;
        const sellPrice = parseFloat(document.getElementById('purchase_sellPrice').value) || 0;
        const netTotal = (qty * buyPrice) - discount;
        carts.purchase.push({ code, name, qty, buyPrice, wholesalePrice, sellPrice, discount, netTotal });
        ['purchase_code', 'purchase_name', 'purchase_stock', 'purchase_buyPrice', 'purchase_wholesalePrice', 'purchase_sellPrice'].forEach(id => document.getElementById(id).value = '');
    } else {
        const price = parseFloat(document.getElementById(`${mode}_price`).value) || 0;
        const prod = products.find(p => p.code === code);
        const costPrice = prod ? prod.buyPrice : 0;
        const netTotal = (qty * price) - discount;
        carts[mode].push({ code, name, qty, price, costPrice, discount, netTotal });
        [`${mode}_code`, `${mode}_name`, `${mode}_stock`, `${mode}_price`].forEach(id => document.getElementById(id).value = '');
        if (mode === 'sale' && document.getElementById('sale_secretCost')) {
            document.getElementById('sale_secretCost').value = '';
        }
    }

    document.getElementById(`${mode}_qty`).value = 1;
    document.getElementById(`${mode}_discount`).value = 0;
    saveOpenCarts();
    renderCart(mode);
    if (mode === 'purchase') {
        document.getElementById('purchase_name').focus();
    } else {
        document.getElementById(`${mode}_code`).focus();
    }
}

function renderCart(mode) {
    const tbody = document.getElementById(`${mode}ItemsBody`);
    if (!tbody) return;
    tbody.innerHTML = '';

    carts[mode].forEach((item, idx) => {
        if (mode === 'purchase') {
            tbody.innerHTML += `<tr>
                <td>${item.code}</td>
                <td>${item.name}</td>
                <td>${item.qty}</td>
                <td>${item.buyPrice.toFixed(2)}</td>
                <td>${(item.wholesalePrice || 0).toFixed(2)}</td>
                <td>${item.sellPrice.toFixed(2)}</td>
                <td>${item.discount.toFixed(2)}</td>
                <td><strong>${item.netTotal.toFixed(2)}</strong></td>
                <td><button class="btn-primary" onclick="editPurchaseItem(${idx})"><i class="bi bi-pencil-square"></i> تعديل</button></td>
                <td><button class="btn-clear" onclick="removeCartItem('${mode}', ${idx})">X</button></td>
            </tr>`;
        } else {
            tbody.innerHTML += `<tr>
                <td>${item.code}</td>
                <td>${item.name}</td>
                <td>${item.qty}</td>
                <td>${item.price.toFixed(2)}</td>
                <td>${item.discount.toFixed(2)}</td>
                <td><strong>${item.netTotal.toFixed(2)}</strong></td>
                <td><button class="btn-clear" onclick="removeCartItem('${mode}', ${idx})">X</button></td>
            </tr>`;
        }
    });
    updateFooterTotals();
}

function editPurchaseItem(idx) {
    const item = carts.purchase[idx];
    if (!item) return;
    document.getElementById('purchase_code').value = item.code;
    document.getElementById('purchase_name').value = item.name;
    document.getElementById('purchase_qty').value = item.qty;
    document.getElementById('purchase_buyPrice').value = item.buyPrice;
    document.getElementById('purchase_wholesalePrice').value = item.wholesalePrice || 0;
    document.getElementById('purchase_sellPrice').value = item.sellPrice;
    document.getElementById('purchase_discount').value = item.discount;
    carts.purchase.splice(idx, 1);
    saveOpenCarts();
    renderCart('purchase');
    document.getElementById('purchase_name').focus();
    document.getElementById('purchase_name').select();
}

function removeCartItem(mode, idx) {
    carts[mode].splice(idx, 1);
    saveOpenCarts();
    renderCart(mode);
}

function clearCurrentCart() {
    const mode = tabToMode[currentTab];
    const pageNum = document.getElementById(`${mode}Ledger`).value.trim();
    const invType = modeToTypeMap[mode];
    const savedIndex = invoices.findIndex(inv => inv.type === invType && String(inv.ledger) === pageNum);

    if (savedIndex !== -1) {
        if (!confirm(`⚠️ هل تريد حذف الفاتورة رقم (${pageNum}) من (${invType}) نهائياً وعكس تأثيرها على المخزن والخزينة والحسابات؟`)) return;

        const savedInv = invoices[savedIndex];

        savedInv.items.forEach(item => {
            const prod = products.find(p => p.code === item.code);
            const buyCost = prod ? prod.buyPrice : (item.costPrice || item.buyPrice || 0);

            if (mode === 'purchase') {
                if (prod) prod.stockMain -= item.qty;
            } else if (mode === 'sale') {
                if (prod) prod.stockMain += item.qty;
                monthlyProfit -= (item.netTotal - (item.qty * buyCost));
            } else if (mode === 'saleReturn') {
                if (prod) prod.stockMain -= item.qty;
                monthlyProfit += (item.netTotal - (item.qty * buyCost));
            } else if (mode === 'purchaseReturn') {
                if (prod) prod.stockMain += item.qty;
            }
        });

        if (mode === 'saleReturn') {
            totalReturnsAmount = Math.max(0, totalReturnsAmount - savedInv.total);
        }

        if (savedInv.method && savedInv.method !== 'credit' && savedInv.paid > 0) {
            if (mode === 'purchase' || mode === 'saleReturn') {
                treasury[savedInv.method] += savedInv.paid;
            } else if (mode === 'sale' || mode === 'purchaseReturn') {
                treasury[savedInv.method] -= savedInv.paid;
            }
        }

        if (savedInv.remaining > 0) {
            const party = parties.find(p => p.name === savedInv.partyName && p.type === savedInv.partyType);
            if (party) party.balance -= savedInv.remaining;
        } else if (savedInv.method === 'credit' && (mode === 'saleReturn' || mode === 'purchaseReturn')) {
            const party = parties.find(p => p.name === savedInv.partyName && p.type === savedInv.partyType);
            if (party) party.balance += savedInv.total;
        }

        invoices.splice(savedIndex, 1);
        carts[mode] = [];
        document.getElementById(`${mode}Party`).value = '';
        if (document.getElementById(`${mode}Paid`)) document.getElementById(`${mode}Paid`).value = '';
        localStorage.removeItem(`erp_draft_${mode}_${pageNum}`);
        saveAll();
        renderCart(mode);
        alert(`✅ تم حذف الفاتورة رقم (${pageNum}) وعكس جميع حساباتها بنجاح!`);
    } else {
        if (!carts[mode].length && !document.getElementById(`${mode}Party`).value.trim()) return;
        if (!confirm('هل تريد مسح بيانات هذه الفاتورة المفتوحة؟')) return;
        carts[mode] = [];
        document.getElementById(`${mode}Party`).value = '';
        if (document.getElementById(`${mode}Paid`)) document.getElementById(`${mode}Paid`).value = '';
        localStorage.removeItem(`erp_draft_${mode}_${pageNum}`);
        saveOpenCarts();
        saveOpenHeaders();
        renderCart(mode);
    }
}

function updateFooterTotals() {
    const mode = tabToMode[currentTab];
    const items = carts[mode] || [];
    let total = 0, totalDiscount = 0;
    items.forEach(item => {
        total += item.netTotal;
        totalDiscount += item.discount;
    });
    document.getElementById('footerCount').innerText = items.length;
    document.getElementById('footerDiscount').innerText = totalDiscount.toFixed(2);
    document.getElementById('footerTotal').innerText = total.toFixed(2);
}

function getOrCreateParty(nameInput, partyType, defaultCashName) {
    const cleanName = nameInput.trim() || defaultCashName;
    if (cleanName === defaultCashName) return null;
    let party = parties.find(p => p.name === cleanName && p.type === partyType);
    if (!party) {
        party = { id: Date.now(), name: cleanName, type: partyType, phone: '-', balance: 0, payments: [] };
        parties.push(party);
    }
    return party;
}
function saveCurrentInvoice() {
    const mode = tabToMode[currentTab];
    const items = carts[mode];
    if (!items.length) return alert('⚠️ الفاتورة فارغة!');

    let total = 0;
    items.forEach(i => total += i.netTotal);
    const date = new Date().toLocaleDateString('ar-EG');
    const ledger = document.getElementById(`${mode}Ledger`).value.trim() || '1';

    if (mode === 'purchase') {
        const rawName = document.getElementById('purchaseParty').value;
        const party = getOrCreateParty(rawName, 'supplier', 'مورد نقدي');
        const partyName = party ? party.name : 'مورد نقدي';
        const warehouse = document.getElementById('purchaseWarehouse').value;
        const method = document.getElementById('purchasePayment').value;
        const paidInput = document.getElementById('purchasePaid').value;
        const paid = method === 'credit' ? 0 : (paidInput !== '' ? parseFloat(paidInput) : total);
        const remaining = total - paid;

        if (remaining > 0 && !party) return alert('⚠️ اكتب اسم المورد لتسجيل المبلغ الآجل!');

        items.forEach(i => {
            let p = products.find(prod => prod.code === i.code);
            if (!p) {
                p = {
                    code: i.code,
                    name: i.name,
                    partyName: partyName,
                    ledger: ledger,
                    buyPrice: i.buyPrice,
                    wholesalePrice: i.wholesalePrice || i.sellPrice,
                    sellPrice: i.sellPrice,
                    stockMain: 0,
                    stockSub: 0
                };
                products.push(p);
            }
            if (warehouse === 'main') p.stockMain += i.qty;
            else p.stockSub += i.qty;
            p.name = i.name;
            p.partyName = partyName;
            p.ledger = ledger;
            p.buyPrice = i.buyPrice;
            p.wholesalePrice = i.wholesalePrice || i.sellPrice;
            p.sellPrice = i.sellPrice;
        });

        if (paid > 0 && method !== 'credit') {
            treasury[method] -= paid;
            treasury.transactions.unshift({ date, type: 'صرف مشتريات', method, amount: paid, note: `شراء من ${partyName} (فاتورة ${ledger})` });
        }
        if (remaining > 0 && party) party.balance += remaining;
        invoices.unshift({ id: Date.now(), type: 'مشتريات', partyName, partyType: 'supplier', ledger, items: [...items], total, paid, remaining, method, date });

    } else if (mode === 'sale') {
        const rawName = document.getElementById('saleParty').value;
        const party = getOrCreateParty(rawName, 'customer', 'عميل نقدي');
        const partyName = party ? party.name : 'عميل نقدي';
        const warehouse = document.getElementById('saleWarehouse').value;
        const method = document.getElementById('salePayment').value;
        const paidInput = document.getElementById('salePaid').value;
        const paid = method === 'credit' ? 0 : (paidInput !== '' ? parseFloat(paidInput) : total);
        const remaining = total - paid;

        if (remaining > 0 && !party) return alert('⚠️ اكتب اسم العميل لتسجيل المبلغ الآجل!');

        let invoiceProfit = 0;
        items.forEach(i => {
            const p = products.find(prod => prod.code === i.code);
            const buyCost = p ? p.buyPrice : (i.costPrice || 0);
            if (p) { if (warehouse === 'main') p.stockMain -= i.qty; else p.stockSub -= i.qty; }
            invoiceProfit += i.netTotal - (i.qty * buyCost);
        });

        monthlyProfit += invoiceProfit;

        if (paid > 0 && method !== 'credit') {
            treasury[method] += paid;
            treasury.transactions.unshift({ date, type: 'وارد مبيعات', method, amount: paid, note: `مبيعات لـ ${partyName} (فاتورة ${ledger})` });
        }
        if (remaining > 0 && party) party.balance += remaining;
        invoices.unshift({ id: Date.now(), type: 'مبيعات', partyName, partyType: 'customer', ledger, items: [...items], total, paid, remaining, method, date });

    } else if (mode === 'saleReturn') {
        const rawName = document.getElementById('saleReturnParty').value;
        const party = getOrCreateParty(rawName, 'customer', 'عميل نقدي');
        const partyName = party ? party.name : 'عميل نقدي';
        const warehouse = document.getElementById('saleReturnWarehouse').value;
        const method = document.getElementById('saleReturnPayment').value;

        let returnedProfit = 0;
        items.forEach(i => {
            const p = products.find(prod => prod.code === i.code);
            const buyCost = p ? p.buyPrice : (i.costPrice || 0);
            if (p) { if (warehouse === 'main') p.stockMain += i.qty; else p.stockSub += i.qty; }
            returnedProfit += i.netTotal - (i.qty * buyCost);
        });

        monthlyProfit -= returnedProfit;
        totalReturnsAmount += total;

        if (method !== 'credit') {
            treasury[method] -= total;
            treasury.transactions.unshift({ date, type: 'مرتجع مبيعات', method, amount: total, note: `مرتجع من ${partyName} (فاتورة ${ledger})` });
        } else if (party) {
            party.balance -= total;
        }
        invoices.unshift({ id: Date.now(), type: 'مرتجع مبيعات', partyName, partyType: 'customer', ledger, items: [...items], total, paid: total, remaining: 0, method, date });

    } else if (mode === 'purchaseReturn') {
        const rawName = document.getElementById('purchaseReturnParty').value;
        const party = getOrCreateParty(rawName, 'supplier', 'مورد نقدي');
        const partyName = party ? party.name : 'مورد نقدي';
        const warehouse = document.getElementById('purchaseReturnWarehouse').value;
        const method = document.getElementById('purchaseReturnPayment').value;

        items.forEach(i => {
            const p = products.find(prod => prod.code === i.code);
            if (p) { if (warehouse === 'main') p.stockMain -= i.qty; else p.stockSub -= i.qty; }
        });

        if (method !== 'credit') {
            treasury[method] += total;
            treasury.transactions.unshift({ date, type: 'مرتجع مشتريات', method, amount: total, note: `مرتجع إلى ${partyName} (فاتورة ${ledger})` });
        } else if (party) {
            party.balance -= total;
        }
        invoices.unshift({ id: Date.now(), type: 'مرتجع مشتريات', partyName, partyType: 'supplier', ledger, items: [...items], total, paid: total, remaining: 0, method, date });
    }

    const invType = modeToTypeMap[mode];
    const existingIdx = invoices.findIndex((inv, index) => index > 0 && inv.type === invType && String(inv.ledger) === String(ledger));
    if (existingIdx !== -1) {
        invoices.splice(existingIdx, 1);
    }

    saveAll();
    renderCart(mode);
    alert(`✅ تم حفظ وترحيل الفاتورة رقم (${ledger}) بنجاح، وتحديث الخزينة وصافي الربح تلقائياً!`);
}

function editInventoryItem(code) {
    const prod = products.find(p => p.code === code);
    if (!prod) return;

    const newName = prompt('اسم الصنف:', prod.name);
    if (newName === null) return;
    const newBuy = parseFloat(prompt('سعر الشراء:', prod.buyPrice));
    const newWholesale = parseFloat(prompt('سعر الجملة:', prod.wholesalePrice || prod.sellPrice));
    const newSell = parseFloat(prompt('سعر البيع (قطاعي):', prod.sellPrice));
    const newMain = parseInt(prompt('رصيد المخزن الرئيسي:', prod.stockMain));
    const newSub = parseInt(prompt('رصيد المخزن الفرعي:', prod.stockSub));

    if (newName.trim()) prod.name = newName.trim();
    if (!isNaN(newBuy)) prod.buyPrice = newBuy;
    if (!isNaN(newWholesale)) prod.wholesalePrice = newWholesale;
    if (!isNaN(newSell)) prod.sellPrice = newSell;
    if (!isNaN(newMain)) prod.stockMain = newMain;
    if (!isNaN(newSub)) prod.stockSub = newSub;

    saveAll();
    alert('✅ تم تعديل بيانات الصنف في المخزن بنجاح!');
}

function deleteInventoryItem(code) {
    const prod = products.find(p => p.code === code);
    if (!prod) return;
    if (confirm(`هل أنت متأكد من حذف الصنف "${prod.name}" (كود: ${code}) من المخزن نهائياً؟`)) {
        products = products.filter(p => p.code !== code);
        saveAll();
    }
}
let currentModalPartyId = null;

function addParty(type) {
    const prefix = type === 'customer' ? 'cust' : 'supp';
    const name = document.getElementById(`${prefix}Name`).value.trim();
    const phone = document.getElementById(`${prefix}Phone`).value.trim();
    const balance = parseFloat(document.getElementById(`${prefix}Balance`).value) || 0;
    if (!name) return alert('أدخل الاسم أولاً');
    parties.push({ id: Date.now(), name, type, phone, balance, payments: [] });
    [`${prefix}Name`, `${prefix}Phone`, `${prefix}Balance`].forEach(id => document.getElementById(id).value = '');
    saveAll();
}

function deleteParty(id) {
    const party = parties.find(p => p.id === id);
    if (!party) return;
    if (confirm(`هل أنت متأكد من حذف حساب "${party.name}" نهائياً؟`)) {
        parties = parties.filter(p => p.id !== id);
        saveAll();
    }
}

function settleParty(id) {
    const party = parties.find(p => p.id === id);
    const amount = parseFloat(prompt(`أدخل المبلغ المسدد/المحصل لـ (${party.name}):`));
    if (!amount || amount <= 0) return;
    const method = prompt('طريقة الدفع؟ اكتب: cash أو vodafone أو instapay', 'cash');
    if (!['cash', 'vodafone', 'instapay'].includes(method)) return alert('طريقة دفع غير صحيحة');

    party.balance -= amount;
    const date = new Date().toLocaleDateString('ar-EG');
    if (!party.payments) party.payments = [];
    party.payments.unshift({ date, amount, method });

    if (party.type === 'customer') {
        treasury[method] += amount;
        treasury.transactions.unshift({ date, type: 'تحصيل آجل', method, amount, note: `تحصيل من العميل ${party.name}` });
    } else {
        treasury[method] -= amount;
        treasury.transactions.unshift({ date, type: 'سداد آجل', method, amount, note: `سداد للمورد ${party.name}` });
    }
    saveAll();
}

function showPartyDetails(id) {
    currentModalPartyId = id;
    if (document.getElementById('modalPageSearch')) {
        document.getElementById('modalPageSearch').value = '';
    }
    filterPartyStatementByPage();
    document.getElementById('partyModal').style.display = 'flex';
}

function filterPartyStatementByPage() {
    const party = parties.find(p => p.id === currentModalPartyId);
    if (!party) return;

    const pageSearch = document.getElementById('modalPageSearch') ? document.getElementById('modalPageSearch').value.trim() : '';
    let partyInvoices = invoices.filter(inv => inv.partyName === party.name && inv.partyType === party.type);

    if (pageSearch) {
        partyInvoices = partyInvoices.filter(inv => String(inv.ledger) === pageSearch);
    }

    const methodNames = { cash: 'كاش', vodafone: 'فودافون كاش', instapay: 'إنستا باي', credit: 'آجل' };

    let totalDeals = 0, totalPaid = 0;
    partyInvoices.forEach(inv => {
        totalDeals += inv.total;
        totalPaid += inv.paid;
    });
    if (!pageSearch && party.payments) {
        party.payments.forEach(pay => totalPaid += pay.amount);
    }

    document.getElementById('modalPartyTitle').innerText = `كشف حساب ${party.type === 'customer' ? 'العميل' : 'المورد'}: ${party.name}`;
    document.getElementById('modalPartySummary').innerHTML = `
        <span>الهاتف: ${party.phone || '-'}</span>
        <span>إجمالي التعاملات: ${totalDeals.toFixed(2)} ج.م</span>
        <span>إجمالي المسدد: ${totalPaid.toFixed(2)} ج.م</span>
        <span style="color:#dc2626;">الرصيد المتبقي: ${party.balance.toFixed(2)} ج.م</span>
    `;

    const itemsSectionTitle = party.type === 'supplier' ? 'البنود والأصناف المشتراة من هذا المورد:' : 'البنود والأصناف المباعة لهذا العميل:';
    let html = `<h4><i class="bi bi-box-seam"></i> ${itemsSectionTitle} ${pageSearch ? `(فاتورة رقم ${pageSearch})` : ''}</h4>`;

    let allItemsRows = '';
    partyInvoices.forEach(inv => {
        inv.items.forEach(item => {
            const unitPrice = item.buyPrice !== undefined ? item.buyPrice : (item.price || 0);
            allItemsRows += `<tr>
                <td>${inv.date}</td>
                <td><span style="color:#1e3a8a;font-weight:bold;">${inv.ledger || '1'}</span></td>
                <td>${inv.type}</td>
                <td>${item.code || '-'}</td>
                <td><strong>${item.name}</strong></td>
                <td>${item.qty}</td>
                <td>${unitPrice.toFixed(2)}</td>
                <td>${(item.discount || 0).toFixed(2)}</td>
                <td><strong>${item.netTotal.toFixed(2)}</strong></td>
            </tr>`;
        });
    });

    if (!allItemsRows) {
        html += '<p style="color:#64748b; margin-bottom:15px;">لا توجد بنود مسجلة لهذا الحساب.</p>';
    } else {
        html += `<table style="margin-bottom:20px;">
            <thead>
                <tr>
                    <th>التاريخ</th>
                    <th>الفاتورة</th>
                    <th>نوع الحركة</th>
                    <th>الكود</th>
                    <th>اسم الصنف</th>
                    <th>الكمية</th>
                    <th>السعر</th>
                    <th>الخصم</th>
                    <th>الصافي</th>
                </tr>
            </thead>
            <tbody>${allItemsRows}</tbody>
        </table>`;
    }

    html += `<h4><i class="bi bi-receipt"></i> ملخص الفواتير:</h4>`;
    if (!partyInvoices.length) {
        html += '<p style="color:#64748b; margin-bottom:15px;">لا توجد فواتير مطابقة لهذا البحث.</p>';
    } else {
        html += `<table style="margin-bottom:18px;">
            <thead>
                <tr><th>النوع</th><th>رقم الفاتورة</th><th>التاريخ</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th></tr>
            </thead><tbody>`;
        partyInvoices.forEach(inv => {
            html += `<tr>
                <td><strong>${inv.type}</strong></td>
                <td><span style="color:#1e3a8a;font-weight:bold;">${inv.ledger || '1'}</span></td>
                <td>${inv.date}</td>
                <td>${inv.total.toFixed(2)}</td>
                <td>${inv.paid.toFixed(2)}</td>
                <td style="color:#dc2626;font-weight:bold;">${inv.remaining.toFixed(2)}</td>
            </tr>`;
        });
        html += '</tbody></table>';
    }

    if (!pageSearch && party.payments && party.payments.length) {
        html += '<h4><i class="bi bi-cash-coin"></i> سجل دفعات التحصيل / السداد النقدي:</h4><table><thead><tr><th>التاريخ</th><th>طريقة الدفع</th><th>المبلغ</th></tr></thead><tbody>';
        party.payments.forEach(pay => {
            html += `<tr><td>${pay.date}</td><td>${methodNames[pay.method] || pay.method}</td><td><strong>${pay.amount.toFixed(2)} ج.م</strong></td></tr>`;
        });
        html += '</tbody></table>';
    }

    document.getElementById('modalPartyDetails').innerHTML = html;
}

function resetCurrentPartyStatement() {
    const party = parties.find(p => p.id === currentModalPartyId);
    if (!party) return;

    if (!confirm(`⚠️ تنبيه: هل تريد تصفير كشف حساب (${party.name}) بالكامل (إجمالي التعاملات + المسدد + الرصيد المتبقي) ليصبح 0.00 ج.م؟`)) return;

    party.balance = 0;
    party.payments = [];
    invoices = invoices.filter(inv => !(inv.partyName === party.name && inv.partyType === party.type));

    saveAll();
    filterPartyStatementByPage();
    alert(`✅ تم تصفير كشف حساب "${party.name}" بنجاح وأصبحت جميع الأرصدة 0.00 ج.م!`);
}

function closeModal() {
    document.getElementById('partyModal').style.display = 'none';
}

function printPartyStatement() {
    const title = document.getElementById('modalPartyTitle').innerText;
    const summary = document.getElementById('modalPartySummary').innerHTML;
    const details = document.getElementById('modalPartyDetails').innerHTML;
    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `${getPrintHeaderHtml()}<div style="text-align:center;margin-bottom:15px;"><h2>${title}</h2><p>${summary}</p></div>${details}`;
    window.print();
}
function resetAllTreasuryAndProfit() {
    if (!confirm('⚠️ تنبيه: هل تريد عمل ريفرش شامل لتصفير (الكاش + فودافون كاش + إنستا باي + إجمالي المرتجعات + صافي الربح الفعلي + سجل حركات الخزينة) لبداية دورة 30 يوم جديدة؟')) return;

    treasury = {
        cash: 0,
        vodafone: 0,
        instapay: 0,
        transactions: []
    };
    monthlyProfit = 0;
    totalReturnsAmount = 0;

    saveAll();
    alert('✅ تم تصفير الخزينة والمرتجعات وصافي الربح الفعلي بنجاح، وبدأت دورة الـ 30 يوماً الجديدة من الصفر!');
}

function resetMonthlyProfit() {
    if (confirm('هل تريد تصفير صافي الربح الفعلي والمرتجعات لبدء حساب شهر جديد من الصفر؟')) {
        monthlyProfit = 0;
        totalReturnsAmount = 0;
        saveAll();
    }
}

function addTreasuryTransaction() {
    const type = document.getElementById('transType').value;
    const method = document.getElementById('transMethod').value;
    const amount = parseFloat(document.getElementById('transAmount').value) || 0;
    const note = document.getElementById('transNote').value.trim() || 'حركة يدوية';
    if (amount <= 0) return alert('أدخل مبلغاً صحيحاً');

    treasury[method] += (type === 'in' ? amount : -amount);
    if (type === 'out') monthlyProfit -= amount;

    treasury.transactions.unshift({ date: new Date().toLocaleDateString('ar-EG'), type: type === 'in' ? 'إيداع' : 'مصروفات', method, amount, note });
    document.getElementById('transAmount').value = '';
    document.getElementById('transNote').value = '';
    saveAll();
}

function deleteTreasuryTransaction(idx) {
    const trans = treasury.transactions[idx];
    if (!trans) return;

    if (!confirm(`هل تريد حذف هذه الحركة (${trans.type} - ${trans.amount} ج.م) وعكس تأثيرها المالي؟`)) return;

    const inflowTypes = ['وارد مبيعات', 'إيداع', 'تحصيل آجل', 'مرتجع مشتريات'];
    const outflowTypes = ['صرف مشتريات', 'مصروفات', 'صرف', 'مرتجع مبيعات', 'سداد آجل', 'سلفة عامل', 'صرف راتب'];

    if (inflowTypes.includes(trans.type)) {
        treasury[trans.method] -= trans.amount;
    } else if (outflowTypes.includes(trans.type)) {
        treasury[trans.method] += trans.amount;
    }

    if (trans.type === 'مصروفات' || trans.type === 'صرف راتب') {
        monthlyProfit += trans.amount;
    }

    treasury.transactions.splice(idx, 1);
    saveAll();
}

function addEmployee() {
    const name = document.getElementById('empName').value.trim();
    const baseSalary = parseFloat(document.getElementById('empSalary').value) || 0;
    if (!name || baseSalary <= 0) return alert('أدخل اسم العامل والمرتب');
    employees.push({ id: Date.now(), name, baseSalary, absences: 0, advances: 0 });
    document.getElementById('empName').value = '';
    document.getElementById('empSalary').value = '';
    saveAll();
}

function empAction(id, action) {
    const emp = employees.find(e => e.id === id);
    if (!emp) return;

    if (action === 'absence') emp.absences += 1;
    else if (action === 'advance') {
        const val = parseFloat(prompt('أدخل قيمة السلفة:')) || 0;
        if (val > 0) {
            emp.advances += val;
            treasury.cash -= val;
            treasury.transactions.unshift({ date: new Date().toLocaleDateString('ar-EG'), type: 'سلفة عامل', method: 'cash', amount: val, note: `سلفة لـ ${emp.name}` });
        }
    } else if (action === 'pay') {
        const net = emp.baseSalary - (emp.absences * (emp.baseSalary / 30)) - emp.advances;
        if (confirm(`صرف صافي راتب (${net.toFixed(2)} ج.م) لـ ${emp.name}؟`)) {
            treasury.cash -= net;
            monthlyProfit -= net;
            treasury.transactions.unshift({ date: new Date().toLocaleDateString('ar-EG'), type: 'صرف راتب', method: 'cash', amount: net, note: `راتب ${emp.name}` });
            emp.absences = 0; emp.advances = 0;
        }
    } else if (action === 'delete') {
        if (confirm(`⚠️ هل أنت متأكد من حذف العامل "${emp.name}" نهائياً؟`)) {
            employees = employees.filter(e => e.id !== id);
        }
    }
    saveAll();
}

function exportBackup() {
    const blob = new Blob([JSON.stringify({ products, invoices, parties, treasury, employees, monthlyProfit, totalReturnsAmount })], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ERP_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
}

function importBackup(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        const data = JSON.parse(e.target.result);
        products = data.products || [];
        invoices = data.invoices || [];
        parties = data.parties || [];
        treasury = data.treasury || { cash: 0, vodafone: 0, instapay: 0, transactions: [] };
        employees = data.employees || [];
        monthlyProfit = data.monthlyProfit || 0;
        totalReturnsAmount = data.totalReturnsAmount || 0;
        saveAll();
        alert('✅ تم استعادة النسخة الاحتياطية بنجاح!');
    };
    reader.readAsText(file);
}
function renderAll() {
    filterInventory();
    renderItemHistory();

    const customers = parties.filter(p => p.type === 'customer');
    document.getElementById('customersBody').innerHTML = customers.map(p => `
        <tr>
            <td><strong>${p.name}</strong></td>
            <td>${p.phone}</td>
            <td><strong>${p.balance.toFixed(2)}</strong></td>
            <td><button class="btn-save" style="padding:6px 12px;font-size:0.85rem;" onclick="showPartyDetails(${p.id})"><i class="bi bi-folder2-open"></i> فتح الحساب</button></td>
            <td><button class="btn-primary" onclick="settleParty(${p.id})">تحصيل</button></td>
            <td><button class="btn-clear" onclick="deleteParty(${p.id})"><i class="bi bi-trash"></i> حذف</button></td>
        </tr>`
    ).join('');

    const suppliers = parties.filter(p => p.type === 'supplier');
    document.getElementById('suppliersBody').innerHTML = suppliers.map(p => `
        <tr>
            <td><strong>${p.name}</strong></td>
            <td>${p.phone}</td>
            <td><strong>${p.balance.toFixed(2)}</strong></td>
            <td><button class="btn-save" style="padding:6px 12px;font-size:0.85rem;" onclick="showPartyDetails(${p.id})"><i class="bi bi-folder2-open"></i> فتح الحساب</button></td>
            <td><button class="btn-primary" onclick="settleParty(${p.id})">سداد</button></td>
            <td><button class="btn-clear" onclick="deleteParty(${p.id})"><i class="bi bi-trash"></i> حذف</button></td>
        </tr>`
    ).join('');

    document.getElementById('customersDatalist').innerHTML = customers.map(c => `<option value="${c.name}">`).join('');
    document.getElementById('suppliersDatalist').innerHTML = suppliers.map(s => `<option value="${s.name}">`).join('');
    document.getElementById('productsDatalist').innerHTML = products.map(p => `<option value="${p.name}">`).join('');

    document.getElementById('balCash').innerText = `${treasury.cash.toFixed(2)} ج.م`;
    document.getElementById('balVodafone').innerText = `${treasury.vodafone.toFixed(2)} ج.م`;
    document.getElementById('balInstapay').innerText = `${treasury.instapay.toFixed(2)} ج.م`;
    if (document.getElementById('totalReturnsDisplay')) {
        document.getElementById('totalReturnsDisplay').innerText = `${totalReturnsAmount.toFixed(2)} ج.م`;
    }
    document.getElementById('monthlyProfitDisplay').innerText = `${monthlyProfit.toFixed(2)} ج.م`;

    const methodNames = { cash: 'كاش', vodafone: 'فودافون كاش', instapay: 'إنستا باي' };
    document.getElementById('treasuryBody').innerHTML = treasury.transactions.map((t, idx) => `
        <tr>
            <td>${t.date}</td>
            <td>${t.type}</td>
            <td>${methodNames[t.method] || t.method}</td>
            <td>${t.amount.toFixed(2)}</td>
            <td>${t.note}</td>
            <td><button class="btn-clear" onclick="deleteTreasuryTransaction(${idx})"><i class="bi bi-trash"></i> حذف</button></td>
        </tr>`
    ).join('');

    document.getElementById('employeesBody').innerHTML = employees.map(e => {
        const net = e.baseSalary - (e.absences * (e.baseSalary / 30)) - e.advances;
        return `<tr>
            <td>${e.name}</td>
            <td>${e.baseSalary}</td>
            <td>${e.absences} يوم</td>
            <td>${e.advances}</td>
            <td><strong>${net.toFixed(2)}</strong></td>
            <td>
                <button class="btn-sm" onclick="empAction(${e.id}, 'absence')">غياب</button>
                <button class="btn-sm" onclick="empAction(${e.id}, 'advance')">سلفة</button>
                <button class="btn-sm" style="background:#16a34a;color:#fff" onclick="empAction(${e.id}, 'pay')">صرف راتب</button>
                <button class="btn-sm" style="background:#dc2626;color:#fff" onclick="empAction(${e.id}, 'delete')">حذف</button>
            </td>
        </tr>`;
    }).join('');
}

function switchInventoryView(view) {
    const stockSec = document.getElementById('invStockSection');
    const histSec = document.getElementById('invHistorySection');
    const btnStock = document.getElementById('btnInvStockView');
    const btnHist = document.getElementById('btnInvHistoryView');

    if (view === 'stock') {
        stockSec.style.display = 'block';
        histSec.style.display = 'none';
        btnStock.className = 'btn-save';
        btnHist.className = 'btn-primary';
        filterInventory();
    } else {
        stockSec.style.display = 'none';
        histSec.style.display = 'block';
        btnStock.className = 'btn-primary';
        btnHist.className = 'btn-save';
        renderItemHistory();
    }
}

function filterInventory() {
    const query = document.getElementById('inventorySearch').value.trim().toLowerCase();

    const filtered = products.filter(p => {
        return !query ||
            String(p.code).toLowerCase().includes(query) ||
            String(p.name).toLowerCase().includes(query);
    });

    document.getElementById('inventoryBody').innerHTML = filtered.map(p => {
        const totalQty = (p.stockMain || 0) + (p.stockSub || 0);
        const totalCost = totalQty * (p.buyPrice || 0);
        return `<tr>
            <td>${p.code}</td>
            <td><strong>${p.name}</strong></td>
            <td>${p.stockMain || 0}</td>
            <td>${p.stockSub || 0}</td>
            <td><strong style="color:#1e3a8a;">${totalQty}</strong></td>
            <td>${(p.buyPrice || 0).toFixed(2)}</td>
            <td>${(p.wholesalePrice || p.sellPrice || 0).toFixed(2)}</td>
            <td>${(p.sellPrice || 0).toFixed(2)}</td>
            <td><strong style="color:#16a34a;">${totalCost.toFixed(2)} ج.م</strong></td>
            <td><button class="btn-primary" onclick="editInventoryItem('${p.code}')"><i class="bi bi-pencil-square"></i> تعديل</button></td>
            <td><button class="btn-clear" onclick="deleteInventoryItem('${p.code}')"><i class="bi bi-trash"></i> حذف</button></td>
        </tr>`;
    }).join('');
}
function renderItemHistory() {
    const tbody = document.getElementById('itemHistoryBody');
    if (!tbody) return;

    const query = document.getElementById('itemHistorySearch').value.trim().toLowerCase();
    const typeFilter = document.getElementById('itemHistoryTypeFilter').value;

    let rows = [];
    invoices.forEach(inv => {
        if (typeFilter && inv.type !== typeFilter) return;

        inv.items.forEach((item, itemIdx) => {
            const matchText = !query ||
                String(item.name).toLowerCase().includes(query) ||
                String(item.code).toLowerCase().includes(query) ||
                String(inv.partyName).toLowerCase().includes(query);

            if (matchText) {
                const unitPrice = item.buyPrice !== undefined ? item.buyPrice : (item.price || 0);
                const badgeColor = inv.type === 'مشتريات' ? '#16a34a' : (inv.type === 'مبيعات' ? '#2563eb' : '#d97706');
                rows.push(`<tr>
                    <td>${inv.date}</td>
                    <td><span style="color:${badgeColor}; font-weight:bold;">${inv.type}</span></td>
                    <td><strong>${inv.ledger || '1'}</strong></td>
                    <td><strong>${inv.partyName}</strong></td>
                    <td>${item.code}</td>
                    <td>${item.name}</td>
                    <td><strong>${item.qty}</strong></td>
                    <td>${unitPrice.toFixed(2)}</td>
                    <td><strong>${item.netTotal.toFixed(2)}</strong></td>
                    <td class="no-print"><button class="btn-primary" onclick="editHistoryItem(${inv.id}, ${itemIdx})"><i class="bi bi-pencil-square"></i> تعديل</button></td>
                    <td class="no-print"><button class="btn-clear" onclick="deleteHistoryItem(${inv.id}, ${itemIdx})"><i class="bi bi-trash"></i> حذف</button></td>
                </tr>`);
            }
        });
    });

    tbody.innerHTML = rows.length ? rows.join('') : '<tr><td colspan="11" style="color:#64748b; padding:15px;">لا توجد حركات مسجلة مطابقة للبحث.</td></tr>';
}

function editHistoryItem(invId, itemIdx) {
    const inv = invoices.find(i => i.id === invId);
    if (!inv || !inv.items[itemIdx]) return;

    const item = inv.items[itemIdx];
    const oldQty = item.qty;
    const oldPrice = item.buyPrice !== undefined ? item.buyPrice : item.price;
    const oldNet = item.netTotal;

    const newQty = parseFloat(prompt(`تعديل الكمية لـ (${item.name}):`, oldQty));
    if (isNaN(newQty) || newQty <= 0) return;

    const newPrice = parseFloat(prompt(`تعديل السعر لـ (${item.name}):`, oldPrice));
    if (isNaN(newPrice) || newPrice < 0) return;

    const qtyDiff = newQty - oldQty;
    const newNet = (newQty * newPrice) - (item.discount || 0);
    const netDiff = newNet - oldNet;

    const prod = products.find(p => p.code === item.code);
    const buyCost = prod ? prod.buyPrice : (item.costPrice || item.buyPrice || 0);

    if (prod) {
        if (inv.type === 'مشتريات' || inv.type === 'مرتجع مبيعات') {
            prod.stockMain += qtyDiff;
            if (inv.type === 'مشتريات') prod.buyPrice = newPrice;
        } else if (inv.type === 'مبيعات' || inv.type === 'مرتجع مشتريات') {
            prod.stockMain -= qtyDiff;
        }
    }

    if (inv.type === 'مبيعات') {
        const oldProfit = oldNet - (oldQty * buyCost);
        const newProfit = newNet - (newQty * buyCost);
        monthlyProfit += (newProfit - oldProfit);
    } else if (inv.type === 'مرتجع مبيعات') {
        const oldRetProfit = oldNet - (oldQty * buyCost);
        const newRetProfit = newNet - (newQty * buyCost);
        monthlyProfit -= (newRetProfit - oldRetProfit);
        totalReturnsAmount += netDiff;
    }

    if (inv.method && inv.method !== 'credit') {
        if (inv.type === 'مبيعات' || inv.type === 'مرتجع مشتريات') {
            treasury[inv.method] += netDiff;
        } else if (inv.type === 'مشتريات' || inv.type === 'مرتجع مبيعات') {
            treasury[inv.method] -= netDiff;
        }
    } else if (inv.method === 'credit') {
        const party = parties.find(p => p.name === inv.partyName && p.type === inv.partyType);
        if (party) {
            if (inv.type === 'مبيعات' || inv.type === 'مشتريات') party.balance += netDiff;
            else party.balance -= netDiff;
        }
    }

    item.qty = newQty;
    if (item.buyPrice !== undefined) item.buyPrice = newPrice;
    else item.price = newPrice;
    item.netTotal = newNet;
    inv.total += netDiff;
    if (inv.method !== 'credit') inv.paid += netDiff;
    else inv.remaining += netDiff;

    saveAll();
    alert('✅ تم تعديل الحركة وتحديث المخزن والخزينة والأرباح بنجاح!');
}

function deleteHistoryItem(invId, itemIdx) {
    const invIndex = invoices.findIndex(i => i.id === invId);
    if (invIndex === -1) return;

    const inv = invoices[invIndex];
    const item = inv.items[itemIdx];
    if (!item) return;

    if (!confirm(`⚠️ هل تريد حذف حركة "${item.name}" (الكمية: ${item.qty}) من (${inv.type}) وعكس تأثيرها على المخزن والخزينة والأرباح؟`)) return;

    const prod = products.find(p => p.code === item.code);
    const buyCost = prod ? prod.buyPrice : (item.costPrice || item.buyPrice || 0);

    if (prod) {
        if (inv.type === 'مشتريات' || inv.type === 'مرتجع مبيعات') prod.stockMain -= item.qty;
        else if (inv.type === 'مبيعات' || inv.type === 'مرتجع مشتريات') prod.stockMain += item.qty;
    }

    if (inv.type === 'مبيعات') {
        monthlyProfit -= (item.netTotal - (item.qty * buyCost));
    } else if (inv.type === 'مرتجع مبيعات') {
        monthlyProfit += (item.netTotal - (item.qty * buyCost));
        totalReturnsAmount = Math.max(0, totalReturnsAmount - item.netTotal);
    }

    if (inv.method && inv.method !== 'credit') {
        if (inv.type === 'مبيعات' || inv.type === 'مرتجع مشتريات') treasury[inv.method] -= item.netTotal;
        else if (inv.type === 'مشتريات' || inv.type === 'مرتجع مبيعات') treasury[inv.method] += item.netTotal;
    } else if (inv.method === 'credit') {
        const party = parties.find(p => p.name === inv.partyName && p.type === inv.partyType);
        if (party) {
            if (inv.type === 'مبيعات' || inv.type === 'مشتريات') party.balance -= item.netTotal;
            else party.balance += item.netTotal;
        }
    }

    inv.items.splice(itemIdx, 1);
    inv.total -= item.netTotal;
    if (inv.method !== 'credit') inv.paid -= item.netTotal;
    else inv.remaining -= item.netTotal;

    if (inv.items.length === 0) {
        invoices.splice(invIndex, 1);
    }

    saveAll();
    alert('✅ تم حذف الحركة وعكس تأثيرها المالي والمخزني بنجاح!');
}
function getPrintHeaderHtml() {
    return `
        <div style="text-align:center; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 15px;">
            <h1 style="margin:0; font-size: 22px;">${COMPANY_INFO.name}</h1>
            <p style="margin:4px 0; font-size: 14px;">إدارة: <strong>${COMPANY_INFO.owner}</strong> | تليفون: <strong>${COMPANY_INFO.phone}</strong></p>
        </div>
    `;
}

function printItemHistory() {
    const tableHtml = document.getElementById('itemHistoryTableWrapper').innerHTML;
    const filterText = document.getElementById('itemHistoryTypeFilter').value || 'الكل';
    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `
        ${getPrintHeaderHtml()}
        <div style="text-align:center;margin-bottom:15px;">
            <h2 style="margin:0 0 5px 0;">تقرير حركة الأصناف في المخزن</h2>
            <p style="margin:0;">التاريخ: ${new Date().toLocaleString('ar-EG')} | نوع الحركة: <strong>${filterText}</strong></p>
        </div>
        ${tableHtml}`;
    window.print();
}

function printCurrentInvoice() {
    const mode = tabToMode[currentTab];
    const items = carts[mode];
    if (!items.length) return alert('⚠️ الفاتورة فارغة!');

    const titleMap = { sale: 'فاتورة مبيعات', purchase: 'فاتورة مشتريات', saleReturn: 'إشعار مرتجع مبيعات', purchaseReturn: 'إشعار مرتجع مشتريات' };
    const partyName = document.getElementById(`${mode}Party`).value.trim() || 'نقدي';
    const ledger = document.getElementById(`${mode}Ledger`).value.trim() || '1';
    const paySelect = document.getElementById(`${mode}Payment`);
    const paymentText = paySelect.options[paySelect.selectedIndex].text;
    let total = 0;

    const rowsHtml = items.map(i => {
        const price = mode === 'purchase' ? i.buyPrice : i.price;
        total += i.netTotal;
        return `<tr>
            <td style="border:1px solid #000;padding:6px;">${i.name}</td>
            <td style="border:1px solid #000;padding:6px;">${i.qty}</td>
            <td style="border:1px solid #000;padding:6px;">${price.toFixed(2)}</td>
            <td style="border:1px solid #000;padding:6px;">${i.discount.toFixed(2)}</td>
            <td style="border:1px solid #000;padding:6px;">${i.netTotal.toFixed(2)}</td>
        </tr>`;
    }).join('');

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `
        ${getPrintHeaderHtml()}
        <div style="text-align:center;margin-bottom:15px;">
            <h2 style="margin:0 0 5px 0;">${titleMap[mode]}</h2>
            <p style="margin:3px 0;">التاريخ: ${new Date().toLocaleString('ar-EG')} | رقم الفاتورة: <strong>${ledger}</strong></p>
            <p style="margin:3px 0;">الطرف: <strong>${partyName}</strong> | الدفع: <strong>${paymentText}</strong></p>
        </div>
        <table style="width:100%;border-collapse:collapse;text-align:center;">
            <thead>
                <tr style="background:#eee;">
                    <th style="border:1px solid #000;padding:6px;">الصنف</th>
                    <th style="border:1px solid #000;padding:6px;">الكمية</th>
                    <th style="border:1px solid #000;padding:6px;">السعر</th>
                    <th style="border:1px solid #000;padding:6px;">الخصم</th>
                    <th style="border:1px solid #000;padding:6px;">الصافي</th>
                </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
        </table>
        <h3 style="text-align:left;margin-top:15px;">الإجمالي الصافي: ${total.toFixed(2)} ج.م</h3>`;
    window.print();
}

['purchase', 'sale', 'saleReturn', 'purchaseReturn'].forEach(mode => {
    const invType = modeToTypeMap[mode];
    const typeInvoices = invoices.filter(inv => inv.type === invType);
    const maxPage = typeInvoices.reduce((max, inv) => Math.max(max, parseInt(inv.ledger) || 0), 0);

    const ledgerInput = document.getElementById(`${mode}Ledger`);
    const partyInput = document.getElementById(`${mode}Party`);
    const payInput = document.getElementById(`${mode}Payment`);
    const paidInput = document.getElementById(`${mode}Paid`);

    if (partyInput) partyInput.addEventListener('input', saveOpenHeaders);
    if (payInput) payInput.addEventListener('change', saveOpenHeaders);
    if (paidInput) paidInput.addEventListener('input', saveOpenHeaders);

    const savedPage = localStorage.getItem(`erp_open_page_${mode}`);
    const savedParty = localStorage.getItem(`erp_open_party_${mode}`);
    const savedPay = localStorage.getItem(`erp_open_pay_${mode}`);
    const savedPaid = localStorage.getItem(`erp_open_paid_${mode}`);

    if (ledgerInput) {
        const targetPage = savedPage || (maxPage > 0 ? String(maxPage) : '1');
        ledgerInput.value = targetPage;
        activePageNum[mode] = targetPage;
        loadPageToCart(mode);
        if (partyInput && savedParty) partyInput.value = savedParty;
        if (payInput && savedPay) payInput.value = savedPay;
        if (paidInput && savedPaid) paidInput.value = savedPaid;
    }
});

const savedBtn = document.querySelector(`.tab-btn[onclick*="'${currentTab}'"]`);
if (savedBtn && document.getElementById(currentTab)) {
    openTab(currentTab, savedBtn);
}

renderAll();
