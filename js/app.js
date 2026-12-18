// --- بيانات الشركة للطباعة ---
const COMPANY_INFO = {
    name: "محل الشرقاوى",
    owner: "نبيل الشرقاوي",
    phone: "01110185200 / 01009182214"
};

let products = JSON.parse(localStorage.getItem('erp_products')) || [];
let invoices = JSON.parse(localStorage.getItem('erp_invoices')) || [];
let parties = JSON.parse(localStorage.getItem('erp_parties')) || [];
let treasury = JSON.parse(localStorage.getItem('erp_treasury')) || { cash: 0, vodafone: 0, instapay: 0, transactions: [] };
let employees = JSON.parse(localStorage.getItem('erp_employees')) || [];
let wasteRecords = JSON.parse(localStorage.getItem('erp_waste_records')) || [];
let openingRecords = JSON.parse(localStorage.getItem('erp_opening_records')) || [];
let stockTransfers = JSON.parse(localStorage.getItem('erp_stock_transfers')) || [];

let currentTab = localStorage.getItem('erp_active_tab') || 'purchases';
let carts = JSON.parse(localStorage.getItem('erp_open_carts')) || { sale: [], purchase: [], saleReturn: [], purchaseReturn: [] };

let activePageNum = {
    purchase: localStorage.getItem('erp_open_page_purchase') || '1',
    sale: localStorage.getItem('erp_open_page_sale') || '1',
    saleReturn: localStorage.getItem('erp_open_page_saleReturn') || '1',
    purchaseReturn: localStorage.getItem('erp_open_page_purchaseReturn') || '1'
};

let maxAllowedPage = {
    purchase: parseInt(localStorage.getItem('erp_max_page_purchase')) || 1,
    sale: parseInt(localStorage.getItem('erp_max_page_sale')) || 1,
    saleReturn: parseInt(localStorage.getItem('erp_max_page_saleReturn')) || 1,
    purchaseReturn: parseInt(localStorage.getItem('erp_max_page_purchaseReturn')) || 1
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
function getMaxExistingLedger(mode) {
    const invType = modeToTypeMap[mode];
    const maxInv = invoices
        .filter(inv => inv.type === invType)
        .reduce((max, inv) => Math.max(max, parseInt(inv.ledger) || 0), 1);
    return Math.max(maxInv, maxAllowedPage[mode] || 1, 1);
}

function saveDraftForCurrentPage(mode) {
    const pageNum = activePageNum[mode];
    if (!pageNum) return;
    const draftKey = `erp_draft_${mode}_${pageNum}`;
    const draftData = {
        items: carts[mode] || [],
        party: document.getElementById(`${mode}Party`) ? document.getElementById(`${mode}Party`).value : '',
        payment: document.getElementById(`${mode}Payment`) ? document.getElementById(`${mode}Payment`).value : 'cash',
        paid: document.getElementById(`${mode}Paid`) ? document.getElementById(`${mode}Paid`).value : '',
        warehouse: document.getElementById(`${mode}Warehouse`) ? document.getElementById(`${mode}Warehouse`).value : 'main'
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
        localStorage.setItem(`erp_max_page_${mode}`, String(maxAllowedPage[mode]));
        saveDraftForCurrentPage(mode);
    });
}

function recalculateTreasuryFromTransactions() {
    let cash = 0;
    let vodafone = 0;
    let instapay = 0;

    const inflowTypes = ['وارد مبيعات', 'إيداع', 'تحصيل آجل', 'مرتجع مشتريات'];
    const outflowTypes = ['مرتجع مبيعات', 'مصروفات', 'صرف', 'سداد آجل', 'سلفة عامل', 'صرف راتب'];

    (treasury.transactions || []).forEach(t => {
        const amt = parseFloat(t.amount) || 0;
        let delta = 0;
        if (inflowTypes.includes(t.type)) delta = amt;
        else if (outflowTypes.includes(t.type)) delta = -amt;

        if (t.method === 'cash') cash += delta;
        else if (t.method === 'vodafone') vodafone += delta;
        else if (t.method === 'instapay') instapay += delta;
    });

    treasury.cash = cash < 0.005 ? 0 : cash;
    treasury.vodafone = vodafone < 0.005 ? 0 : vodafone;
    treasury.instapay = instapay < 0.005 ? 0 : instapay;
}

function saveAll() {
    recalculateTreasuryFromTransactions();
    localStorage.setItem('erp_products', JSON.stringify(products));
    localStorage.setItem('erp_invoices', JSON.stringify(invoices));
    localStorage.setItem('erp_parties', JSON.stringify(parties));
    localStorage.setItem('erp_treasury', JSON.stringify(treasury));
    localStorage.setItem('erp_employees', JSON.stringify(employees));
    localStorage.setItem('erp_waste_records', JSON.stringify(wasteRecords));
    localStorage.setItem('erp_opening_records', JSON.stringify(openingRecords));
    localStorage.setItem('erp_stock_transfers', JSON.stringify(stockTransfers));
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

function handleLedgerChange(mode) {
    const ledgerInput = document.getElementById(`${mode}Ledger`);
    if (!ledgerInput) return;

    const maxAllowed = getMaxExistingLedger(mode);
    ledgerInput.max = maxAllowed;

    let val = parseInt(ledgerInput.value);
    if (isNaN(val) || val < 1) return;

    if (val > maxAllowed) {
        val = maxAllowed;
        ledgerInput.value = val;
    }

    loadPageToCart(mode);
}

function loadPageToCart(mode) {
    saveDraftForCurrentPage(mode);
    const ledgerInput = document.getElementById(`${mode}Ledger`);
    const newPageNum = ledgerInput.value.trim();
    if (!newPageNum) return;

    activePageNum[mode] = newPageNum;
    localStorage.setItem(`erp_open_page_${mode}`, newPageNum);

    const invType = modeToTypeMap[mode];
    const savedInv = invoices.find(inv => inv.type === invType && String(inv.ledger).trim() === newPageNum);
    const savedDraft = JSON.parse(localStorage.getItem(`erp_draft_${mode}_${newPageNum}`));

    if (savedInv) {
        carts[mode] = JSON.parse(JSON.stringify(savedInv.items));
        document.getElementById(`${mode}Party`).value = savedInv.partyName.includes('نقدي') ? '' : savedInv.partyName;
        document.getElementById(`${mode}Payment`).value = savedInv.method || 'cash';
        if (document.getElementById(`${mode}Warehouse`)) {
            document.getElementById(`${mode}Warehouse`).value = savedInv.warehouse || 'main';
        }
        const paidEl = document.getElementById(`${mode}Paid`);
        if (paidEl) {
            if (savedInv.method === 'credit') {
                paidEl.value = savedInv.paid > 0 ? savedInv.paid : '';
            } else {
                paidEl.value = savedInv.paid.toFixed(2);
            }
        }
    } else if (savedDraft && savedDraft.items && savedDraft.items.length > 0) {
        carts[mode] = savedDraft.items;
        document.getElementById(`${mode}Party`).value = savedDraft.party || '';
        document.getElementById(`${mode}Payment`).value = savedDraft.payment || 'cash';
        if (document.getElementById(`${mode}Paid`)) document.getElementById(`${mode}Paid`).value = savedDraft.paid || '';
    } else {
        carts[mode] = [];
        document.getElementById(`${mode}Party`).value = savedDraft ? (savedDraft.party || '') : '';
        document.getElementById(`${mode}Payment`).value = 'cash';
        if (document.getElementById(`${mode}Paid`)) document.getElementById(`${mode}Paid`).value = '';
    }

    saveOpenCarts();
    saveOpenHeaders();
    renderCart(mode);
}

function startNewPage(mode) {
    saveDraftForCurrentPage(mode);
    const maxExisting = getMaxExistingLedger(mode);
    const nextPage = maxExisting + 1;

    maxAllowedPage[mode] = nextPage;
    localStorage.setItem(`erp_max_page_${mode}`, String(nextPage));

    const ledgerInput = document.getElementById(`${mode}Ledger`);
    ledgerInput.max = nextPage;
    ledgerInput.value = nextPage;

    activePageNum[mode] = String(nextPage);
    localStorage.setItem(`erp_open_page_${mode}`, String(nextPage));

    carts[mode] = [];
    document.getElementById(`${mode}Party`).value = '';
    document.getElementById(`${mode}Payment`).value = 'cash';
    if (document.getElementById(`${mode}Paid`)) document.getElementById(`${mode}Paid`).value = '';

    saveDraftForCurrentPage(mode);
    saveOpenCarts();
    saveOpenHeaders();
    renderCart(mode);
}
function syncAutoPaidAmount(mode) {
    const methodEl = document.getElementById(`${mode}Payment`);
    const paidEl = document.getElementById(`${mode}Paid`);
    if (!methodEl || !paidEl) return;

    const method = methodEl.value;
    const total = (carts[mode] || []).reduce((sum, item) => sum + item.netTotal, 0);

    if (method === 'credit') {
        paidEl.value = '';
    } else {
        paidEl.value = total > 0 ? total.toFixed(2) : '';
    }
}

function handlePaymentMethodChange(mode) {
    syncAutoPaidAmount(mode);
    saveOpenHeaders();
    if ((carts[mode] || []).length > 0) {
        syncCurrentInvoiceToSystem(mode);
    }
}

function handlePaidInputChange(mode) {
    saveOpenHeaders();
    if ((carts[mode] || []).length > 0) {
        syncCurrentInvoiceToSystem(mode);
    }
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
    if (nextTarget === 'SAVE_WASTE') return addWasteItem();
    if (nextTarget === 'SAVE_OPENING') return addOpeningStockItem();
    if (nextTarget === 'EXECUTE_TRANSFER') return executeStockTransfer();

    const nextEl = document.getElementById(nextTarget);
    if (nextEl) {
        nextEl.focus();
        if (typeof nextEl.select === 'function') nextEl.select();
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

    document.getElementById(`${mode}_qty`).value = '1';
    document.getElementById(`${mode}_discount`).value = '0';

    syncAutoPaidAmount(mode);
    syncCurrentInvoiceToSystem(mode);

    const focusTarget = mode === 'purchase' ? 'purchase_name' : `${mode}_code`;
    document.getElementById(focusTarget).focus();
}
function renderCart(mode) {
    const tbody = document.getElementById(`${mode}ItemsBody`);
    if (!tbody) return;
    tbody.innerHTML = (carts[mode] || []).map((item, index) => {
        if (mode === 'purchase') {
            return `<tr>
                <td>${item.code}</td>
                <td><strong>${item.name}</strong></td>
                <td>${item.qty}</td>
                <td>${item.buyPrice.toFixed(2)}</td>
                <td>${(item.wholesalePrice || item.sellPrice).toFixed(2)}</td>
                <td>${item.sellPrice.toFixed(2)}</td>
                <td>${item.discount.toFixed(2)}</td>
                <td><strong>${item.netTotal.toFixed(2)}</strong></td>
                <td><button class="btn-primary" style="padding:4px 8px;" onclick="editCartItem('${mode}', ${index})"><i class="bi bi-pencil-square"></i></button></td>
                <td><button class="btn-clear" style="padding:4px 8px;" onclick="removeCartItem('${mode}', ${index})"><i class="bi bi-trash"></i></button></td>
            </tr>`;
        } else {
            return `<tr>
                <td>${item.code}</td>
                <td><strong>${item.name}</strong></td>
                <td>${item.qty}</td>
                <td>${item.price.toFixed(2)}</td>
                <td>${item.discount.toFixed(2)}</td>
                <td><strong>${item.netTotal.toFixed(2)}</strong></td>
                <td><button class="btn-primary" style="padding:4px 8px;" onclick="editCartItem('${mode}', ${index})"><i class="bi bi-pencil-square"></i></button></td>
                <td><button class="btn-clear" style="padding:4px 8px;" onclick="removeCartItem('${mode}', ${index})"><i class="bi bi-trash"></i></button></td>
            </tr>`;
        }
    }).join('');
    updateFooterTotals();
}

function editCartItem(mode, index) {
    const item = carts[mode][index];
    if (!item) return;

    const newQty = parseFloat(prompt(`تعديل الكمية لـ (${item.name}):`, item.qty));
    if (isNaN(newQty) || newQty <= 0) return;

    if (mode === 'purchase') {
        const newBuy = parseFloat(prompt(`تعديل سعر الشراء لـ (${item.name}):`, item.buyPrice));
        if (isNaN(newBuy) || newBuy < 0) return;

        const newWholesale = parseFloat(prompt(`تعديل سعر الجملة لـ (${item.name}):`, item.wholesalePrice || item.sellPrice));
        if (isNaN(newWholesale) || newWholesale < 0) return;

        const newSell = parseFloat(prompt(`تعديل سعر البيع (قطاعي) لـ (${item.name}):`, item.sellPrice));
        if (isNaN(newSell) || newSell < 0) return;

        item.qty = newQty;
        item.buyPrice = newBuy;
        item.wholesalePrice = newWholesale;
        item.sellPrice = newSell;
        item.netTotal = (newQty * newBuy) - (item.discount || 0);
    } else {
        const newPrice = parseFloat(prompt(`تعديل السعر لـ (${item.name}):`, item.price));
        if (isNaN(newPrice) || newPrice < 0) return;
        item.qty = newQty;
        item.price = newPrice;
        item.netTotal = (newQty * newPrice) - (item.discount || 0);
    }

    syncAutoPaidAmount(mode);
    syncCurrentInvoiceToSystem(mode);
}

function purgeProductCompletely(code, itemName) {
    const cleanCode = String(code || '').trim().toLowerCase();
    const cleanName = String(itemName || '').trim().toLowerCase();
    if (!cleanCode && !cleanName) return;

    const isMatch = (it) => {
        const c = String(it.code || '').trim().toLowerCase();
        const n = String(it.name || '').trim().toLowerCase();
        return (cleanCode && c === cleanCode) || (cleanName && n === cleanName);
    };

    for (let i = invoices.length - 1; i >= 0; i--) {
        const inv = invoices[i];
        if (!inv.items.some(isMatch)) continue;

        revertInvoiceEffects(inv);
        inv.items = inv.items.filter(it => !isMatch(it));

        if (inv.items.length === 0) {
            invoices.splice(i, 1);
        } else {
            inv.total = inv.items.reduce((s, it) => s + it.netTotal, 0);
            if (inv.method !== 'credit') inv.paid = inv.total;
            if (inv.paid > inv.total) inv.paid = inv.total;
            inv.remaining = inv.total - inv.paid;

            const wh = inv.warehouse || 'main';
            inv.items.forEach(it => {
                const p = products.find(prod => String(prod.code).trim() === String(it.code).trim());
                if (!p) return;
                if (inv.type === 'مشتريات' || inv.type === 'مرتجع مبيعات') {
                    if (wh === 'main') p.stockMain += it.qty;
                    else p.stockSub += it.qty;
                } else {
                    if (wh === 'main') p.stockMain -= it.qty;
                    else p.stockSub -= it.qty;
                }
            });

            const paidMethod = inv.paidMethod || (inv.method === 'credit' ? 'cash' : inv.method);
            if (inv.paid > 0) {
                const invRef = `${inv.type}_${inv.ledger}`;
                if (inv.type === 'مشتريات') {
                    treasury.transactions.unshift({ date: inv.date, type: 'صرف مشتريات', method: paidMethod, amount: inv.paid, note: `شراء من ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
                } else if (inv.type === 'مبيعات') {
                    treasury.transactions.unshift({ date: inv.date, type: 'وارد مبيعات', method: paidMethod, amount: inv.paid, note: `مبيعات لـ ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
                } else if (inv.type === 'مرتجع مبيعات') {
                    treasury.transactions.unshift({ date: inv.date, type: 'مرتجع مبيعات', method: paidMethod, amount: inv.paid, note: `مرتجع مبيعات من ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
                } else if (inv.type === 'مرتجع مشتريات') {
                    treasury.transactions.unshift({ date: inv.date, type: 'مرتجع مشتريات', method: paidMethod, amount: inv.paid, note: `مرتجع مشتريات إلى ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
                }
            }

            if (inv.remaining > 0) {
                const party = parties.find(p => p.name === inv.partyName && p.type === inv.partyType);
                if (party) {
                    if (inv.type === 'مشتريات' || inv.type === 'مبيعات') party.balance += inv.remaining;
                    else party.balance -= inv.remaining;
                }
            }
        }
    }
    Object.keys(localStorage).forEach(key => {
        if (key.startsWith('erp_draft_')) {
            try {
                const d = JSON.parse(localStorage.getItem(key));
                if (d && Array.isArray(d.items)) {
                    d.items = d.items.filter(it => !isMatch(it));
                    localStorage.setItem(key, JSON.stringify(d));
                }
            } catch (e) {}
        }
    });

    products = products.filter(p => !isMatch(p));
    openingRecords = openingRecords.filter(o => !isMatch(o));
    wasteRecords = wasteRecords.filter(w => !isMatch(w));
    stockTransfers = stockTransfers.filter(t => !isMatch(t));

    ['purchase', 'sale', 'saleReturn', 'purchaseReturn'].forEach(m => {
        const invType = modeToTypeMap[m];
        const pg = String(activePageNum[m] || '1');
        const matchingInv = invoices.find(inv => inv.type === invType && String(inv.ledger).trim() === pg);
        carts[m] = matchingInv ? JSON.parse(JSON.stringify(matchingInv.items)) : (carts[m] || []).filter(it => !isMatch(it));
        syncAutoPaidAmount(m);
        renderCart(m);
    });

    recalculateTreasuryFromTransactions();
}

function removeCartItem(mode, index) {
    const item = carts[mode][index];
    if (!item) return;

    if (mode === 'purchase') {
        if (!confirm(`⚠️ حذف "${item.name}" من المشتريات سيحذفه نهائياً من المخزن والمبيعات والمرتجعات والخزينة والعملاء والموردين. هل أنت متأكد؟`)) return;
        purgeProductCompletely(item.code, item.name);
        saveAll();
        return;
    }

    carts[mode].splice(index, 1);
    syncAutoPaidAmount(mode);
    syncCurrentInvoiceToSystem(mode);
}

function revertInvoiceEffects(savedInv) {
    const wh = savedInv.warehouse || 'main';
    savedInv.items.forEach(item => {
        const prod = products.find(p => String(p.code).trim() === String(item.code).trim());
        if (!prod) return;
        if (savedInv.type === 'مشتريات' || savedInv.type === 'مرتجع مبيعات') {
            if (wh === 'main') prod.stockMain -= item.qty;
            else prod.stockSub -= item.qty;
        } else if (savedInv.type === 'مبيعات' || savedInv.type === 'مرتجع مشتريات') {
            if (wh === 'main') prod.stockMain += item.qty;
            else prod.stockSub += item.qty;
        }
    });

    const targetRef = `${savedInv.type}_${savedInv.ledger}`;
    const ledgerTag = `(فاتورة ${savedInv.ledger})`;
    const typeLabelMap = {
        'مشتريات': 'صرف مشتريات',
        'مبيعات': 'وارد مبيعات',
        'مرتجع مبيعات': 'مرتجع مبيعات',
        'مرتجع مشتريات': 'مرتجع مشتريات'
    };
    const expectedTransType = typeLabelMap[savedInv.type];

    treasury.transactions = (treasury.transactions || []).filter(t => {
        if (t.invRef === targetRef) return false;
        if (t.type === expectedTransType && String(t.note || '').includes(ledgerTag)) return false;
        return true;
    });

    if (savedInv.remaining !== 0 && savedInv.partyName) {
        const party = parties.find(p => p.name === savedInv.partyName && p.type === savedInv.partyType);
        if (party) {
            if (savedInv.type === 'مشتريات' || savedInv.type === 'مبيعات') {
                party.balance -= savedInv.remaining;
            } else {
                party.balance += savedInv.remaining;
            }
        }
    }

    recalculateTreasuryFromTransactions();
}
function syncCurrentInvoiceToSystem(mode) {
    const invType = modeToTypeMap[mode];
    const ledger = document.getElementById(`${mode}Ledger`).value.trim() || '1';
    const items = carts[mode] || [];

    const existingIdx = invoices.findIndex(inv => inv.type === invType && String(inv.ledger).trim() === ledger);
    let existingDate = new Date().toLocaleDateString('ar-EG');
    let existingId = Date.now();

    if (existingIdx !== -1) {
        existingDate = invoices[existingIdx].date;
        existingId = invoices[existingIdx].id;
        revertInvoiceEffects(invoices[existingIdx]);
        invoices.splice(existingIdx, 1);
    }

    if (!items.length) {
        localStorage.removeItem(`erp_draft_${mode}_${ledger}`);
        saveAll();
        renderCart(mode);
        return;
    }

    const total = items.reduce((sum, i) => sum + i.netTotal, 0);
    const warehouse = document.getElementById(`${mode}Warehouse`).value;
    const method = document.getElementById(`${mode}Payment`).value;
    const paidInputRaw = document.getElementById(`${mode}Paid`).value.trim();

    let paid = 0;
    if (method === 'credit') {
        paid = paidInputRaw !== '' ? Math.max(0, parseFloat(paidInputRaw) || 0) : 0;
    } else {
        paid = paidInputRaw !== '' ? Math.max(0, parseFloat(paidInputRaw) || 0) : total;
    }
    if (paid > total) paid = total;
    const remaining = total - paid;
    const paidMethod = method === 'credit' ? 'cash' : method;

    const isSupplierMode = (mode === 'purchase' || mode === 'purchaseReturn');
    const partyType = isSupplierMode ? 'supplier' : 'customer';
    const defaultCashName = isSupplierMode ? 'مورد نقدي' : 'عميل نقدي';
    const rawName = document.getElementById(`${mode}Party`).value;
    const party = getOrCreateParty(rawName, partyType, defaultCashName);
    const partyName = party ? party.name : defaultCashName;

    items.forEach(i => {
        let p = products.find(prod => prod.code === i.code);
        if (!p && mode === 'purchase') {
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
        if (p) {
            if (mode === 'purchase' || mode === 'saleReturn') {
                if (warehouse === 'main') p.stockMain += i.qty;
                else p.stockSub += i.qty;
            } else if (mode === 'sale' || mode === 'purchaseReturn') {
                if (warehouse === 'main') p.stockMain -= i.qty;
                else p.stockSub -= i.qty;
            }
            if (mode === 'purchase') {
                p.name = i.name;
                p.partyName = partyName;
                p.ledger = ledger;
                p.buyPrice = i.buyPrice;
                p.wholesalePrice = i.wholesalePrice || i.sellPrice;
                p.sellPrice = i.sellPrice;
            }
        }
    });

    const invRef = `${invType}_${ledger}`;
    if (paid > 0) {
        if (mode === 'purchase') {
            treasury.transactions.unshift({ date: existingDate, type: 'صرف مشتريات', method: paidMethod, amount: paid, note: `شراء من ${partyName} (فاتورة ${ledger})`, invRef });
        } else if (mode === 'sale') {
            treasury.transactions.unshift({ date: existingDate, type: 'وارد مبيعات', method: paidMethod, amount: paid, note: `مبيعات لـ ${partyName} (فاتورة ${ledger})`, invRef });
        } else if (mode === 'saleReturn') {
            treasury.transactions.unshift({ date: existingDate, type: 'مرتجع مبيعات', method: paidMethod, amount: paid, note: `مرتجع مبيعات من ${partyName} (فاتورة ${ledger})`, invRef });
        } else if (mode === 'purchaseReturn') {
            treasury.transactions.unshift({ date: existingDate, type: 'مرتجع مشتريات', method: paidMethod, amount: paid, note: `مرتجع مشتريات إلى ${partyName} (فاتورة ${ledger})`, invRef });
        }
    }

    if (remaining > 0 && party) {
        if (mode === 'purchase' || mode === 'sale') {
            party.balance += remaining;
        } else {
            party.balance -= remaining;
        }
    }

    invoices.unshift({
        id: existingId,
        type: invType,
        partyName,
        partyType,
        warehouse,
        ledger,
        items: JSON.parse(JSON.stringify(items)),
        total,
        paid,
        remaining,
        method,
        paidMethod,
        date: existingDate
    });

    saveAll();
    renderCart(mode);
}

function clearCurrentCart() {
    const mode = tabToMode[currentTab];
    if (!mode) return;
    const invType = modeToTypeMap[mode];
    const pageNum = document.getElementById(`${mode}Ledger`).value.trim() || '1';
    const savedIndex = invoices.findIndex(inv => inv.type === invType && String(inv.ledger).trim() === pageNum);

    if (savedIndex !== -1) {
        if (mode === 'purchase') {
            if (!confirm(`⚠️ حذف فاتورة المشتريات رقم (${pageNum}) سيحذف جميع أصنافها نهائياً من المخزن والمبيعات والمرتجعات والخزينة والعملاء والموردين. هل أنت متأكد؟`)) return;
            const itemsToPurge = [...invoices[savedIndex].items];
            itemsToPurge.forEach(it => purgeProductCompletely(it.code, it.name));
        } else {
            if (!confirm(`⚠️ هل تريد حذف الفاتورة رقم (${pageNum}) من (${invType}) نهائياً وعكس تأثيرها من الخزينة والمخزن؟`)) return;
            revertInvoiceEffects(invoices[savedIndex]);
            invoices.splice(savedIndex, 1);
        }
    } else {
        if (!carts[mode].length && !document.getElementById(`${mode}Party`).value.trim()) return;
        if (!confirm('هل تريد مسح بيانات هذه الفاتورة المفتوحة؟')) return;
    }

    carts[mode] = [];
    document.getElementById(`${mode}Party`).value = '';
    document.getElementById(`${mode}Payment`).value = 'cash';
    if (document.getElementById(`${mode}Paid`)) document.getElementById(`${mode}Paid`).value = '';
    localStorage.removeItem(`erp_draft_${mode}_${pageNum}`);

    saveAll();
    renderCart(mode);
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
// --- إدارة العملاء والموردين وكشف الحساب ---
let currentModalPartyId = null;

function addParty(type) {
    const prefix = type === 'customer' ? 'cust' : 'supp';
    const name = document.getElementById(`${prefix}Name`).value.trim();
    const phone = document.getElementById(`${prefix}Phone`).value.trim() || '-';
    const balance = parseFloat(document.getElementById(`${prefix}Balance`).value) || 0;

    if (!name) return alert('⚠️ أدخل الاسم أولاً!');
    parties.push({ id: Date.now(), name, type, phone, balance, payments: [] });

    document.getElementById(`${prefix}Name`).value = '';
    document.getElementById(`${prefix}Phone`).value = '';
    document.getElementById(`${prefix}Balance`).value = '';
    saveAll();
}

function settleParty(id) {
    const party = parties.find(p => p.id === id);
    if (!party) return;

    const actionText = party.type === 'customer' ? 'تحصيل من العميل' : 'سداد للمورد';
    const amount = parseFloat(prompt(`أدخل مبلغ ${actionText} (${party.name}) - المتبقي: ${party.balance.toFixed(2)} ج.م:`)) || 0;
    if (amount <= 0) return;

    const method = prompt('اختر طريقة الدفع: اكتب 1 للكاش | 2 لفودافون كاش | 3 لإنستا باي', '1');
    const methodMap = { '1': 'cash', '2': 'vodafone', '3': 'instapay' };
    const payMethod = methodMap[method] || 'cash';
    const date = new Date().toLocaleDateString('ar-EG');

    party.balance -= amount;
    if (!party.payments) party.payments = [];
    party.payments.unshift({ date, method: payMethod, amount });

    if (party.type === 'customer') {
        treasury[payMethod] += amount;
        treasury.transactions.unshift({ date, type: 'تحصيل آجل', method: payMethod, amount, note: `تحصيل من العميل ${party.name}` });
    } else {
        treasury[payMethod] -= amount;
        treasury.transactions.unshift({ date, type: 'سداد آجل', method: payMethod, amount, note: `سداد للمورد ${party.name}` });
    }

    saveAll();
}

function deleteParty(id) {
    const party = parties.find(p => p.id === id);
    if (!party) return;

    const msg = party.type === 'supplier'
        ? `⚠️ حذف المورد "${party.name}" سيحذف جميع فواتيره وأصنافه نهائياً من المشتريات والمخزن والمبيعات والخزينة. هل أنت متأكد؟`
        : `⚠️ حذف العميل "${party.name}" سيحذف فواتيره ويعكس تأثيرها من المبيعات والمخزن والخزينة. هل أنت متأكد؟`;

    if (!confirm(msg)) return;

    const partyInvoices = invoices.filter(inv => inv.partyName === party.name && inv.partyType === party.type);

    if (party.type === 'supplier') {
        partyInvoices.forEach(inv => {
            if (inv.type === 'مشتريات') {
                const itemsToPurge = [...inv.items];
                itemsToPurge.forEach(it => purgeProductCompletely(it.code, it.name));
            } else {
                revertInvoiceEffects(inv);
                invoices = invoices.filter(x => x.id !== inv.id);
            }
        });
    } else {
        partyInvoices.forEach(inv => {
            revertInvoiceEffects(inv);
            invoices = invoices.filter(x => x.id !== inv.id);
        });
    }

    ['purchase', 'sale', 'saleReturn', 'purchaseReturn'].forEach(m => {
        const invType = modeToTypeMap[m];
        const pg = String(activePageNum[m] || '1');
        const matchingInv = invoices.find(inv => inv.type === invType && String(inv.ledger).trim() === pg);
        carts[m] = matchingInv ? JSON.parse(JSON.stringify(matchingInv.items)) : [];
        if (!matchingInv && document.getElementById(`${m}Party`).value.trim() === party.name) {
            document.getElementById(`${m}Party`).value = '';
            if (document.getElementById(`${m}Paid`)) document.getElementById(`${m}Paid`).value = '';
        }
        syncAutoPaidAmount(m);
        renderCart(m);
    });

    parties = parties.filter(p => p.id !== id);
    saveAll();
}

function showPartyDetails(id) {
    currentModalPartyId = id;
    if (document.getElementById('modalPageSearch')) document.getElementById('modalPageSearch').value = '';
    if (document.getElementById('modalItemSearch')) document.getElementById('modalItemSearch').value = '';
    filterPartyStatementByPage();
    document.getElementById('partyModal').style.display = 'flex';
}
function filterPartyStatementByPage() {
    const party = parties.find(p => p.id === currentModalPartyId);
    if (!party) return;

    const pageSearch = document.getElementById('modalPageSearch') ? document.getElementById('modalPageSearch').value.trim() : '';
    const itemSearch = document.getElementById('modalItemSearch') ? document.getElementById('modalItemSearch').value.trim().toLowerCase() : '';

    let partyInvoices = invoices.filter(inv => inv.partyName === party.name && inv.partyType === party.type);

    if (pageSearch) {
        partyInvoices = partyInvoices.filter(inv => String(inv.ledger).trim() === pageSearch);
    }

    const methodNames = { cash: 'كاش', vodafone: 'فودافون كاش', instapay: 'إنستا باي', credit: 'آجل' };

    let totalMainDeals = 0;
    let totalReturns = 0;
    let totalPaid = 0;

    partyInvoices.forEach(inv => {
        if (itemSearch) {
            const matchingItemsSum = inv.items
                .filter(it => String(it.name).toLowerCase().includes(itemSearch) || String(it.code).toLowerCase().includes(itemSearch))
                .reduce((s, it) => s + it.netTotal, 0);
            if (inv.type === 'مبيعات' || inv.type === 'مشتريات') totalMainDeals += matchingItemsSum;
            else totalReturns += matchingItemsSum;
        } else {
            if (inv.type === 'مبيعات' || inv.type === 'مشتريات') totalMainDeals += inv.total;
            else totalReturns += inv.total;
            totalPaid += inv.paid;
        }
    });

    if (!pageSearch && !itemSearch && party.payments) {
        party.payments.forEach(pay => totalPaid += pay.amount);
    }

    document.getElementById('modalPartyTitle').innerText = `كشف حساب ${party.type === 'customer' ? 'العميل' : 'المورد'}: ${party.name}`;
    document.getElementById('modalPartyPhone').innerText = `رقم الهاتف: ${party.phone || '-'}`;

    const mainLabel = party.type === 'customer' ? 'إجمالي المبيعات' : 'إجمالي المشتريات';
    document.getElementById('modalPartySummary').innerHTML = `
        <span style="color:#1e3a8a;">${mainLabel}: ${totalMainDeals.toFixed(2)} ج.م</span>
        <span style="color:#ea580c;">إجمالي المرتجعات: ${totalReturns.toFixed(2)} ج.م</span>
        <span style="color:#16a34a;">إجمالي المسدد: ${totalPaid.toFixed(2)} ج.م</span>
        <span style="color:#dc2626;">الرصيد المتبقي: ${party.balance.toFixed(2)} ج.م</span>
    `;

    const itemsSectionTitle = party.type === 'supplier' ? 'البنود والأصناف المشتراة من هذا المورد:' : 'البنود والأصناف المباعة لهذا العميل:';
    let html = `<h4><i class="bi bi-box-seam"></i> ${itemsSectionTitle} ${pageSearch ? `(فاتورة رقم ${pageSearch})` : ''} ${itemSearch ? `(صنف: ${itemSearch})` : ''}</h4>`;

    let allItemsRows = '';
    partyInvoices.forEach(inv => {
        inv.items.forEach(item => {
            if (itemSearch && !String(item.name).toLowerCase().includes(itemSearch) && !String(item.code).toLowerCase().includes(itemSearch)) {
                return;
            }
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
        html += '<p style="color:#64748b; margin-bottom:15px;">لا توجد بنود مسجلة مطابقة للبحث.</p>';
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

    const filteredInvoicesForSummary = itemSearch
        ? partyInvoices.filter(inv => inv.items.some(it => String(it.name).toLowerCase().includes(itemSearch) || String(it.code).toLowerCase().includes(itemSearch)))
        : partyInvoices;

    html += `<h4><i class="bi bi-receipt"></i> ملخص الفواتير:</h4>`;
    if (!filteredInvoicesForSummary.length) {
        html += '<p style="color:#64748b; margin-bottom:15px;">لا توجد فواتير مطابقة لهذا البحث.</p>';
    } else {
        html += `<table style="margin-bottom:18px;">
            <thead>
                <tr><th>النوع</th><th>رقم الفاتورة</th><th>التاريخ</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th></tr>
            </thead><tbody>`;
        filteredInvoicesForSummary.forEach(inv => {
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

    if (!pageSearch && !itemSearch && party.payments && party.payments.length) {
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

    const msg = party.type === 'supplier'
        ? `⚠️ تنبيه: تصفير حساب المورد (${party.name}) سيحذف فواتير مشترياته وأصنافه نهائياً من المشتريات والمخزن والمبيعات والخزينة. هل أنت متأكد؟`
        : `⚠️ تنبيه: تصفير حساب العميل (${party.name}) سيحذف فواتيره ويعكس تأثيرها من المبيعات والمخزن والخزينة. هل أنت متأكد؟`;

    if (!confirm(msg)) return;

    const partyInvoices = invoices.filter(inv => inv.partyName === party.name && inv.partyType === party.type);

    if (party.type === 'supplier') {
        partyInvoices.forEach(inv => {
            if (inv.type === 'مشتريات') {
                const itemsToPurge = [...inv.items];
                itemsToPurge.forEach(it => purgeProductCompletely(it.code, it.name));
            } else {
                revertInvoiceEffects(inv);
                invoices = invoices.filter(x => x.id !== inv.id);
            }
        });
    } else {
        partyInvoices.forEach(inv => {
            revertInvoiceEffects(inv);
            invoices = invoices.filter(x => x.id !== inv.id);
        });
    }

    ['purchase', 'sale', 'saleReturn', 'purchaseReturn'].forEach(m => {
        const invType = modeToTypeMap[m];
        const pg = String(activePageNum[m] || '1');
        const matchingInv = invoices.find(inv => inv.type === invType && String(inv.ledger).trim() === pg);
        carts[m] = matchingInv ? JSON.parse(JSON.stringify(matchingInv.items)) : [];
        if (!matchingInv && document.getElementById(`${m}Party`).value.trim() === party.name) {
            document.getElementById(`${m}Party`).value = '';
            if (document.getElementById(`${m}Paid`)) document.getElementById(`${m}Paid`).value = '';
        }
        syncAutoPaidAmount(m);
        renderCart(m);
    });

    party.balance = 0;
    party.payments = [];

    saveAll();
    filterPartyStatementByPage();
    alert(`✅ تم تصفير كشف حساب "${party.name}" وعكس جميع بنوده من المشتريات والمخزن والخزينة بنجاح!`);
}

function resetCurrentPartyStatement() {
    const party = parties.find(p => p.id === currentModalPartyId);
    if (!party) return;

    if (!confirm(`⚠️ تنبيه: هل تريد تصفير كشف حساب (${party.name}) بالكامل ليصبح 0.00 ج.م؟`)) return;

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
    const phone = document.getElementById('modalPartyPhone').innerText;
    const summary = document.getElementById('modalPartySummary').innerHTML;
    const details = document.getElementById('modalPartyDetails').innerHTML;
    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `${getPrintHeaderHtml()}<div style="text-align:center;margin-bottom:15px;"><h2>${title}</h2><p style="font-weight:bold;margin:4px 0;">${phone}</p><p>${summary}</p></div>${details}`;
    window.print();
}

// --- قائمة النقدية المنسدلة وحسابات الخزينة والأرباح ---
function toggleCashBreakdown(e) {
    if (e) e.stopPropagation();
    const menu = document.getElementById('cashBreakdownDropdown');
    if (menu) menu.classList.toggle('open');
}

document.addEventListener('click', function() {
    const menu = document.getElementById('cashBreakdownDropdown');
    if (menu) menu.classList.remove('open');
});

function calculateFinancialSummary() {
    recalculateTreasuryFromTransactions();
    const totalCash = (treasury.cash || 0) + (treasury.vodafone || 0) + (treasury.instapay || 0);

    let grossSales = 0;
    let saleReturnsTotal = 0;
    let grossPurchases = 0;
    let purchaseReturnsTotal = 0;
    let salesGrossProfit = 0;

    invoices.forEach(inv => {
        if (inv.type === 'مبيعات') {
            grossSales += inv.total;
            inv.items.forEach(it => {
                const prod = products.find(p => p.code === it.code);
                const buyCost = it.costPrice !== undefined ? it.costPrice : (prod ? prod.buyPrice : 0);
                salesGrossProfit += it.netTotal - (it.qty * buyCost);
            });
        } else if (inv.type === 'مرتجع مبيعات') {
            saleReturnsTotal += inv.total;
            inv.items.forEach(it => {
                const prod = products.find(p => p.code === it.code);
                const buyCost = it.costPrice !== undefined ? it.costPrice : (prod ? prod.buyPrice : 0);
                salesGrossProfit -= it.netTotal - (it.qty * buyCost);
            });
        } else if (inv.type === 'مشتريات') {
            grossPurchases += inv.total;
        } else if (inv.type === 'مرتجع مشتريات') {
            purchaseReturnsTotal += inv.total;
        }
    });

    const netSales = grossSales - saleReturnsTotal;
    const netPurchases = grossPurchases - purchaseReturnsTotal;

    let manualAndSalaryExpenses = 0;
    (treasury.transactions || []).forEach(t => {
        if (t.type === 'مصروفات' || t.type === 'صرف راتب') {
            manualAndSalaryExpenses += t.amount;
        }
    });
    const wasteLoss = (wasteRecords || []).reduce((sum, w) => sum + (w.totalLoss || 0), 0);
    const totalExpenses = manualAndSalaryExpenses + wasteLoss;

    const actualNetProfit = netSales - netPurchases - totalExpenses;

    return {
        totalCash,
        netSales,
        totalExpenses,
        salesGrossProfit,
        actualNetProfit
    };
}

function resetAllTreasuryAndProfit() {
    if (!confirm('⚠️ تنبيه: هل تريد عمل ريفرش شامل لتصفير الخزينة وسجل الحركات لبداية دورة 30 يوم جديدة؟')) return;

    treasury = {
        cash: 0,
        vodafone: 0,
        instapay: 0,
        transactions: []
    };

    saveAll();
    alert('✅ تم تصفير الخزينة وسجل حركات الخزينة بنجاح!');
}

function addTreasuryTransaction() {
    const type = document.getElementById('transType').value;
    const method = document.getElementById('transMethod').value;
    const amount = parseFloat(document.getElementById('transAmount').value) || 0;
    const note = document.getElementById('transNote').value.trim() || 'حركة يدوية';
    if (amount <= 0) return alert('أدخل مبلغاً صحيحاً');

    treasury.transactions.unshift({
        date: new Date().toLocaleDateString('ar-EG'),
        type: type === 'in' ? 'إيداع' : 'مصروفات',
        method,
        amount,
        note
    });
    document.getElementById('transAmount').value = '';
    document.getElementById('transNote').value = '';
    saveAll();
}

function deleteTreasuryTransaction(idx) {
    const trans = treasury.transactions[idx];
    if (!trans) return;

    if (!confirm(`⚠️ هل تريد حذف هذه الحركة (${trans.type} - ${trans.amount} ج.م) وعكس تأثيرها من السيستم بالكامل؟`)) return;

    if (trans.invRef) {
        const [invType, invLedger] = trans.invRef.split('_');
        const invIdx = invoices.findIndex(inv => inv.type === invType && String(inv.ledger).trim() === String(invLedger).trim());

        if (invIdx !== -1) {
            const inv = invoices[invIdx];
            if (inv.type === 'مشتريات') {
                const itemsToPurge = [...inv.items];
                itemsToPurge.forEach(it => purgeProductCompletely(it.code, it.name));
                saveAll();
                return;
            } else {
                const modeKey = Object.keys(modeToTypeMap).find(k => modeToTypeMap[k] === inv.type);
                revertInvoiceEffects(inv);
                invoices.splice(invIdx, 1);

                if (modeKey && String(activePageNum[modeKey]) === String(inv.ledger)) {
                    carts[modeKey] = [];
                    document.getElementById(`${modeKey}Party`).value = '';
                    if (document.getElementById(`${modeKey}Paid`)) document.getElementById(`${modeKey}Paid`).value = '';
                    localStorage.removeItem(`erp_draft_${modeKey}_${inv.ledger}`);
                    renderCart(modeKey);
                }

                saveAll();
                return;
            }
        }
    }

    treasury.transactions.splice(idx, 1);
    saveAll();
}

// --- شؤون العمال ---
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
            treasury.transactions.unshift({ date: new Date().toLocaleDateString('ar-EG'), type: 'سلفة عامل', method: 'cash', amount: val, note: `سلفة لـ ${emp.name}` });
        }
    } else if (action === 'pay') {
        const net = emp.baseSalary - (e.absences * (emp.baseSalary / 30)) - emp.advances;
        if (confirm(`صرف صافي راتب (${net.toFixed(2)} ج.م) لـ ${emp.name}؟`)) {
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
    const blob = new Blob([JSON.stringify({ products, invoices, parties, treasury, employees, wasteRecords, openingRecords, stockTransfers })], { type: 'application/json' });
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
        wasteRecords = data.wasteRecords || [];
        openingRecords = data.openingRecords || [];
        stockTransfers = data.stockTransfers || [];
        saveAll();
        alert('✅ تم استعادة النسخة الاحتياطية بنجاح!');
    };
    reader.readAsText(file);
}
// --- التبديل بين أقسام المخزن (الأرصدة / الإهلاك / بضاعة أول المدة / حركة الأصناف) ---
function switchInventoryView(view) {
    const sections = {
        stock: document.getElementById('invStockSection'),
        waste: document.getElementById('invWasteSection'),
        opening: document.getElementById('invOpeningSection'),
        history: document.getElementById('invHistorySection')
    };
    const buttons = {
        stock: document.getElementById('btnInvStockView'),
        waste: document.getElementById('btnInvWasteView'),
        opening: document.getElementById('btnInvOpeningView'),
        history: document.getElementById('btnInvHistoryView')
    };

    Object.keys(sections).forEach(k => {
        if (sections[k]) sections[k].style.display = (k === view) ? 'block' : 'none';
        if (buttons[k]) buttons[k].className = (k === view) ? 'btn-save' : 'btn-primary';
    });

    if (view === 'stock') filterInventory();
    else if (view === 'waste') renderWasteRecords();
    else if (view === 'opening') renderOpeningRecords();
    else if (view === 'history') renderItemHistory();
}

// --- 1. إهلاك / هالك ---
function lookupWasteProduct() {
    const code = document.getElementById('waste_code').value.trim().toLowerCase();
    const warehouse = document.getElementById('wasteWarehouse').value;
    const prod = products.find(p => String(p.code).trim().toLowerCase() === code);

    if (prod) {
        document.getElementById('waste_name').value = prod.name;
        document.getElementById('waste_stock').value = warehouse === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
        document.getElementById('waste_cost').value = (prod.buyPrice || 0).toFixed(2);
    } else {
        document.getElementById('waste_stock').value = '0';
        document.getElementById('waste_cost').value = '';
    }
}

function lookupWasteProductByName() {
    const nameInput = document.getElementById('waste_name').value.trim().toLowerCase();
    const warehouse = document.getElementById('wasteWarehouse').value;
    const prod = products.find(p => String(p.name).trim().toLowerCase() === nameInput);

    if (prod) {
        document.getElementById('waste_code').value = prod.code;
        document.getElementById('waste_stock').value = warehouse === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
        document.getElementById('waste_cost').value = (prod.buyPrice || 0).toFixed(2);
    }
}

function addWasteItem() {
    const code = document.getElementById('waste_code').value.trim();
    const name = document.getElementById('waste_name').value.trim();
    const warehouse = document.getElementById('wasteWarehouse').value;
    const qty = parseFloat(document.getElementById('waste_qty').value) || 0;
    const note = document.getElementById('waste_note').value.trim() || 'إهلاك / تالف';

    const prod = products.find(p => String(p.code).trim() === code || String(p.name).trim().toLowerCase() === name.toLowerCase());
    if (!prod) return alert('⚠️ الصنف غير موجود في المخزن!');
    if (qty <= 0) return alert('⚠️ الكمية الهالكة يجب أن تكون أكبر من صفر!');

    const unitCost = prod.buyPrice || 0;
    const totalLoss = qty * unitCost;

    if (warehouse === 'main') prod.stockMain = (prod.stockMain || 0) - qty;
    else prod.stockSub = (prod.stockSub || 0) - qty;

    wasteRecords.unshift({
        id: Date.now(),
        date: new Date().toLocaleDateString('ar-EG'),
        warehouse,
        code: prod.code,
        name: prod.name,
        qty,
        unitCost,
        totalLoss,
        note
    });

    ['waste_code', 'waste_name', 'waste_stock', 'waste_cost', 'waste_note'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('waste_qty').value = '1';
    saveAll();
    document.getElementById('waste_code').focus();
}

function deleteWasteRecord(id) {
    const idx = wasteRecords.findIndex(w => w.id === id);
    if (idx === -1) return;
    const rec = wasteRecords[idx];
    if (!confirm(`⚠️ هل تريد حذف سجل الإهلاك لـ "${rec.name}" وإرجاع الكمية (${rec.qty}) للمخزن؟`)) return;

    const prod = products.find(p => p.code === rec.code);
    if (prod) {
        if (rec.warehouse === 'main') prod.stockMain += rec.qty;
        else prod.stockSub += rec.qty;
    }

    wasteRecords.splice(idx, 1);
    saveAll();
}

function renderWasteRecords() {
    const tbody = document.getElementById('wasteBody');
    if (!tbody) return;
    tbody.innerHTML = wasteRecords.length ? wasteRecords.map(w => `
        <tr>
            <td>${w.date}</td>
            <td>${w.warehouse === 'main' ? 'المخزن الرئيسي' : 'المخزن الفرعي (2)'}</td>
            <td>${w.code}</td>
            <td><strong>${w.name}</strong></td>
            <td style="color:#dc2626; font-weight:bold;">${w.qty}</td>
            <td>${w.unitCost.toFixed(2)}</td>
            <td><strong style="color:#dc2626;">${w.totalLoss.toFixed(2)} ج.م</strong></td>
            <td>${w.note}</td>
            <td><button class="btn-clear" onclick="deleteWasteRecord(${w.id})"><i class="bi bi-trash"></i> حذف</button></td>
        </tr>
    `).join('') : '<tr><td colspan="9" style="color:#64748b; padding:15px;">لا توجد سجلات إهلاك حتى الآن.</td></tr>';
}

// --- 2. بضاعة أول المدة ---
function handleOpeningNameInput() {
    const nameInput = document.getElementById('opening_name').value.trim();
    const warehouse = document.getElementById('openingWarehouse').value;

    if (!nameInput) {
        document.getElementById('opening_code').value = '';
        document.getElementById('opening_stock').value = '0';
        return;
    }

    const prod = products.find(p => String(p.name).trim().toLowerCase() === nameInput.toLowerCase());
    if (prod) {
        document.getElementById('opening_code').value = prod.code;
        document.getElementById('opening_stock').value = warehouse === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
        document.getElementById('opening_buyPrice').value = prod.buyPrice;
        document.getElementById('opening_wholesalePrice').value = prod.wholesalePrice || prod.sellPrice;
        document.getElementById('opening_sellPrice').value = prod.sellPrice;
        return;
    }

    document.getElementById('opening_code').value = generateNextProductCode();
    document.getElementById('opening_stock').value = '0';
}

function lookupOpeningProduct() {
    const code = document.getElementById('opening_code').value.trim().toLowerCase();
    const warehouse = document.getElementById('openingWarehouse').value;
    const prod = products.find(p => String(p.code).trim().toLowerCase() === code);

    if (prod) {
        document.getElementById('opening_name').value = prod.name;
        document.getElementById('opening_stock').value = warehouse === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
        document.getElementById('opening_buyPrice').value = prod.buyPrice;
        document.getElementById('opening_wholesalePrice').value = prod.wholesalePrice || prod.sellPrice;
        document.getElementById('opening_sellPrice').value = prod.sellPrice;
    } else {
        document.getElementById('opening_stock').value = '0';
    }
}
function addOpeningStockItem() {
    let code = document.getElementById('opening_code').value.trim();
    const name = document.getElementById('opening_name').value.trim();
    const warehouse = document.getElementById('openingWarehouse').value;
    const qty = parseFloat(document.getElementById('opening_qty').value) || 0;
    const buyPrice = parseFloat(document.getElementById('opening_buyPrice').value) || 0;
    const wholesalePrice = parseFloat(document.getElementById('opening_wholesalePrice').value) || 0;
    const sellPrice = parseFloat(document.getElementById('opening_sellPrice').value) || 0;

    if (!code && name) code = generateNextProductCode();
    if (!code || !name) return alert('⚠️ أدخل اسم الصنف أولاً!');
    if (qty <= 0) return alert('⚠️ الكمية يجب أن تكون أكبر من صفر!');

    let prod = products.find(p => p.code === code);
    if (!prod) {
        prod = {
            code,
            name,
            partyName: 'بضاعة أول المدة',
            ledger: '0',
            buyPrice,
            wholesalePrice: wholesalePrice || sellPrice,
            sellPrice,
            stockMain: 0,
            stockSub: 0
        };
        products.push(prod);
    }

    if (warehouse === 'main') prod.stockMain += qty;
    else prod.stockSub += qty;

    prod.name = name;
    prod.buyPrice = buyPrice;
    prod.wholesalePrice = wholesalePrice || sellPrice;
    prod.sellPrice = sellPrice;

    openingRecords.unshift({
        id: Date.now(),
        date: new Date().toLocaleDateString('ar-EG'),
        warehouse,
        code,
        name,
        qty,
        buyPrice,
        wholesalePrice: wholesalePrice || sellPrice,
        sellPrice,
        totalValue: qty * buyPrice
    });

    ['opening_code', 'opening_name', 'opening_stock', 'opening_buyPrice', 'opening_wholesalePrice', 'opening_sellPrice'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('opening_qty').value = '1';
    saveAll();
    document.getElementById('opening_name').focus();
}

function deleteOpeningRecord(id) {
    const idx = openingRecords.findIndex(o => o.id === id);
    if (idx === -1) return;
    const rec = openingRecords[idx];
    if (!confirm(`⚠️ حذف "${rec.name}" من بضاعة أول المدة سيحذفه نهائياً من المخزن والمبيعات والمرتجعات والخزينة والعملاء. هل أنت متأكد؟`)) return;

    purgeProductCompletely(rec.code, rec.name);
    openingRecords = openingRecords.filter(o => o.id !== id);
    saveAll();
}


function renderOpeningRecords() {
    const tbody = document.getElementById('openingStockBody');
    if (!tbody) return;
    tbody.innerHTML = openingRecords.length ? openingRecords.map(o => {
        const prod = products.find(p => String(p.code).trim() === String(o.code).trim());
        const currentQty = prod
            ? (o.warehouse === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0))
            : o.qty;
        const currentTotalValue = currentQty * (o.buyPrice || 0);

        return `
        <tr>
            <td>${o.date}</td>
            <td>${o.warehouse === 'main' ? 'المخزن الرئيسي' : 'المخزن الفرعي (2)'}</td>
            <td>${o.code}</td>
            <td><strong>${o.name}</strong></td>
            <td style="color:#15803d; font-weight:bold;">${currentQty}</td>
            <td>${o.buyPrice.toFixed(2)}</td>
            <td>${o.wholesalePrice.toFixed(2)}</td>
            <td>${o.sellPrice.toFixed(2)}</td>
            <td><strong>${currentTotalValue.toFixed(2)} ج.م</strong></td>
            <td><button class="btn-clear" onclick="deleteOpeningRecord(${o.id})"><i class="bi bi-trash"></i> حذف</button></td>
        </tr>
    `;
    }).join('') : '<tr><td colspan="10" style="color:#64748b; padding:15px;">لا توجد أصناف مسجلة في بضاعة أول المدة.</td></tr>';
}


// --- 3. تحويلات المخزن (بين الرئيسي والفرعي) ---
function syncTransferWarehouses(changedSide) {
    const fromEl = document.getElementById('transferFrom');
    const toEl = document.getElementById('transferTo');
    if (changedSide === 'from') {
        toEl.value = fromEl.value === 'main' ? 'sub' : 'main';
    } else {
        fromEl.value = toEl.value === 'main' ? 'sub' : 'main';
    }
    lookupTransferProduct();
}

function lookupTransferProduct() {
    const code = document.getElementById('transfer_code').value.trim().toLowerCase();
    const fromWh = document.getElementById('transferFrom').value;
    const prod = products.find(p => String(p.code).trim().toLowerCase() === code);

    if (prod) {
        document.getElementById('transfer_name').value = prod.name;
        document.getElementById('transfer_stock').value = fromWh === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
    } else {
        document.getElementById('transfer_stock').value = '0';
    }
}

function lookupTransferProductByName() {
    const nameInput = document.getElementById('transfer_name').value.trim().toLowerCase();
    const fromWh = document.getElementById('transferFrom').value;
    const prod = products.find(p => String(p.name).trim().toLowerCase() === nameInput);

    if (prod) {
        document.getElementById('transfer_code').value = prod.code;
        document.getElementById('transfer_stock').value = fromWh === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
    }
}

function executeStockTransfer() {
    const fromWh = document.getElementById('transferFrom').value;
    const toWh = document.getElementById('transferTo').value;
    const code = document.getElementById('transfer_code').value.trim();
    const name = document.getElementById('transfer_name').value.trim();
    const qty = parseFloat(document.getElementById('transfer_qty').value) || 0;

    if (fromWh === toWh) return alert('⚠️ لا يمكن التحويل إلى نفس المخزن!');
    const prod = products.find(p => String(p.code).trim() === code || String(p.name).trim().toLowerCase() === name.toLowerCase());
    if (!prod) return alert('⚠️ الصنف غير موجود في المخزن!');
    if (qty <= 0) return alert('⚠️ الكمية المحولة يجب أن تكون أكبر من صفر!');

    const available = fromWh === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
    if (qty > available) {
        return alert(`⚠️ الكمية المطلوبة (${qty}) أكبر من الرصيد المتاح في المخزن (${available})!`);
    }

    if (fromWh === 'main') {
        prod.stockMain -= qty;
        prod.stockSub = (prod.stockSub || 0) + qty;
    } else {
        prod.stockSub -= qty;
        prod.stockMain = (prod.stockMain || 0) + qty;
    }

    stockTransfers.unshift({
        id: Date.now(),
        date: new Date().toLocaleDateString('ar-EG'),
        fromWh,
        toWh,
        code: prod.code,
        name: prod.name,
        qty
    });

    ['transfer_code', 'transfer_name', 'transfer_stock'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('transfer_qty').value = '1';
    saveAll();
    document.getElementById('transfer_code').focus();
}

function deleteStockTransfer(id) {
    const idx = stockTransfers.findIndex(t => t.id === id);
    if (idx === -1) return;
    const tr = stockTransfers[idx];
    if (!confirm(`⚠️ هل تريد إلغاء تحويل "${tr.name}" (الكمية: ${tr.qty}) وإرجاعها للمخزن الأصلي؟`)) return;

    const prod = products.find(p => p.code === tr.code);
    if (prod) {
        if (tr.fromWh === 'main') {
            prod.stockMain += tr.qty;
            prod.stockSub -= tr.qty;
        } else {
            prod.stockSub += tr.qty;
            prod.stockMain -= tr.qty;
        }
    }

    stockTransfers.splice(idx, 1);
    saveAll();
}

function renderStockTransfers() {
    const tbody = document.getElementById('transfersBody');
    if (!tbody) return;
    const whNames = { main: 'المخزن الرئيسي', sub: 'المخزن الفرعي (2)' };
    tbody.innerHTML = stockTransfers.length ? stockTransfers.map(t => `
        <tr>
            <td>${t.date}</td>
            <td><strong>${whNames[t.fromWh] || t.fromWh}</strong></td>
            <td><strong style="color:#16a34a;">${whNames[t.toWh] || t.toWh}</strong></td>
            <td>${t.code}</td>
            <td><strong>${t.name}</strong></td>
            <td><strong style="color:#1e3a8a;">${t.qty}</strong></td>
            <td><button class="btn-clear" onclick="deleteStockTransfer(${t.id})"><i class="bi bi-arrow-counterclockwise"></i> عكس التحويل</button></td>
        </tr>
    `).join('') : '<tr><td colspan="7" style="color:#64748b; padding:15px;">لا توجد تحويلات مسجلة بين المخازن.</td></tr>';
}
// --- تحديث جميع الجداول والشاشات ---
function renderAll() {
    filterInventory();
    renderWasteRecords();
    renderOpeningRecords();
    renderItemHistory();
    renderStockTransfers();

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

    const fin = calculateFinancialSummary();
    document.getElementById('totalLiquidityDisplay').innerText = `${fin.totalCash.toFixed(2)} ج.م`;
    document.getElementById('balCash').innerText = `${(treasury.cash || 0).toFixed(2)} ج.م`;
    document.getElementById('balVodafone').innerText = `${(treasury.vodafone || 0).toFixed(2)} ج.م`;
    document.getElementById('balInstapay').innerText = `${(treasury.instapay || 0).toFixed(2)} ج.م`;
    document.getElementById('totalSalesDisplay').innerText = `${fin.netSales.toFixed(2)} ج.م`;
    document.getElementById('totalExpensesDisplay').innerText = `${fin.totalExpenses.toFixed(2)} ج.م`;
    document.getElementById('salesProfitDisplay').innerText = `${fin.salesGrossProfit.toFixed(2)} ج.م`;
    document.getElementById('monthlyProfitDisplay').innerText = `${fin.actualNetProfit.toFixed(2)} ج.م`;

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

function filterInventory() {
    const searchEl = document.getElementById('inventorySearch');
    const query = searchEl ? searchEl.value.trim().toLowerCase() : '';

    const filtered = products.filter(p => {
        return !query ||
            String(p.code).toLowerCase().includes(query) ||
            String(p.name).toLowerCase().includes(query);
    });

    const tbody = document.getElementById('inventoryBody');
    if (!tbody) return;
    tbody.innerHTML = filtered.map(p => {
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

function editInventoryItem(code) {
    const prod = products.find(p => String(p.code) === String(code));
    if (!prod) return;

    const newName = prompt('تعديل اسم الصنف:', prod.name);
    if (!newName) return;
    const newMain = parseFloat(prompt('رصيد المخزن الرئيسي:', prod.stockMain || 0));
    if (isNaN(newMain)) return;
    const newSub = parseFloat(prompt('رصيد المخزن الفرعي:', prod.stockSub || 0));
    if (isNaN(newSub)) return;
    const newBuy = parseFloat(prompt('سعر الشراء:', prod.buyPrice || 0));
    if (isNaN(newBuy)) return;
    const newWholesale = parseFloat(prompt('سعر الجملة:', prod.wholesalePrice || prod.sellPrice || 0));
    if (isNaN(newWholesale)) return;
    const newSell = parseFloat(prompt('سعر البيع (قطاعي):', prod.sellPrice || 0));
    if (isNaN(newSell)) return;

    prod.name = newName.trim();
    prod.stockMain = newMain;
    prod.stockSub = newSub;
    prod.buyPrice = newBuy;
    prod.wholesalePrice = newWholesale;
    prod.sellPrice = newSell;
    saveAll();
}

function deleteInventoryItem(code) {
    const prod = products.find(p => String(p.code) === String(code));
    if (!prod) return;
    if (!confirm(`⚠️ حذف "${prod.name}" من المخزن سيحذفه نهائياً من المشتريات والمبيعات والمرتجعات والخزينة وحسابات العملاء والموردين. هل أنت متأكد؟`)) return;

    purgeProductCompletely(prod.code, prod.name);
    saveAll();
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
    const newQty = parseFloat(prompt(`تعديل الكمية لـ (${item.name}):`, item.qty));
    if (isNaN(newQty) || newQty <= 0) return;

    const oldPrice = item.buyPrice !== undefined ? item.buyPrice : item.price;
    const newPrice = parseFloat(prompt(`تعديل السعر لـ (${item.name}):`, oldPrice));
    if (isNaN(newPrice) || newPrice < 0) return;

    const modeKey = Object.keys(modeToTypeMap).find(k => modeToTypeMap[k] === inv.type);
    revertInvoiceEffects(inv);

    item.qty = newQty;
    if (item.buyPrice !== undefined) item.buyPrice = newPrice;
    else item.price = newPrice;
    item.netTotal = (newQty * newPrice) - (item.discount || 0);

    inv.total = inv.items.reduce((s, it) => s + it.netTotal, 0);
    if (inv.method !== 'credit') inv.paid = inv.total;
    if (inv.paid > inv.total) inv.paid = inv.total;
    inv.remaining = inv.total - inv.paid;

    const wh = inv.warehouse || 'main';
    inv.items.forEach(it => {
        const p = products.find(prod => prod.code === it.code);
        if (!p) return;
        if (inv.type === 'مشتريات' || inv.type === 'مرتجع مبيعات') {
            if (wh === 'main') p.stockMain += it.qty;
            else p.stockSub += it.qty;
        } else {
            if (wh === 'main') p.stockMain -= it.qty;
            else p.stockSub -= it.qty;
        }
    });

    const paidMethod = inv.paidMethod || (inv.method === 'credit' ? 'cash' : inv.method);
    if (inv.paid > 0) {
        const invRef = `${inv.type}_${inv.ledger}`;
        if (inv.type === 'مشتريات') {
            treasury.transactions.unshift({ date: inv.date, type: 'صرف مشتريات', method: paidMethod, amount: inv.paid, note: `شراء من ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
        } else if (inv.type === 'مبيعات') {
            treasury.transactions.unshift({ date: inv.date, type: 'وارد مبيعات', method: paidMethod, amount: inv.paid, note: `مبيعات لـ ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
        } else if (inv.type === 'مرتجع مبيعات') {
            treasury.transactions.unshift({ date: inv.date, type: 'مرتجع مبيعات', method: paidMethod, amount: inv.paid, note: `مرتجع مبيعات من ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
        } else if (inv.type === 'مرتجع مشتريات') {
            treasury.transactions.unshift({ date: inv.date, type: 'مرتجع مشتريات', method: paidMethod, amount: inv.paid, note: `مرتجع مشتريات إلى ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
        }
    }

    if (inv.remaining > 0) {
        const party = parties.find(p => p.name === inv.partyName && p.type === inv.partyType);
        if (party) {
            if (inv.type === 'مشتريات' || inv.type === 'مبيعات') party.balance += inv.remaining;
            else party.balance -= inv.remaining;
        }
    }

    if (modeKey && String(activePageNum[modeKey]) === String(inv.ledger)) {
        carts[modeKey] = JSON.parse(JSON.stringify(inv.items));
        syncAutoPaidAmount(modeKey);
        renderCart(modeKey);
    }

    saveAll();
    alert('✅ تم تعديل الحركة وتحديث المخزن والخزينة والأرباح بنجاح!');
}
function deleteHistoryItem(invId, itemIdx) {
    const invIndex = invoices.findIndex(i => i.id === invId);
    if (invIndex === -1) return;

    const inv = invoices[invIndex];
    const item = inv.items[itemIdx];
    if (!item) return;

    if (inv.type === 'مشتريات') {
        if (!confirm(`⚠️ حذف "${item.name}" من المشتريات سيحذفه نهائياً من المخزن والمبيعات والمرتجعات والخزينة وحسابات العملاء والموردين. هل أنت متأكد؟`)) return;
        purgeProductCompletely(item.code, item.name);
        saveAll();
        alert('✅ تم حذف الصنف نهائياً من جميع الأقسام!');
        return;
    }

    if (!confirm(`⚠️ هل تريد حذف حركة "${item.name}" (الكمية: ${item.qty}) من (${inv.type}) وعكس تأثيرها على الخزينة والمخزن؟`)) return;

    const modeKey = Object.keys(modeToTypeMap).find(k => modeToTypeMap[k] === inv.type);
    revertInvoiceEffects(inv);

    inv.items.splice(itemIdx, 1);

    if (inv.items.length === 0) {
        invoices.splice(invIndex, 1);
        if (modeKey && String(activePageNum[modeKey]) === String(inv.ledger)) {
            carts[modeKey] = [];
            syncAutoPaidAmount(modeKey);
            renderCart(modeKey);
        }
    } else {
        inv.total = inv.items.reduce((s, it) => s + it.netTotal, 0);
        if (inv.method !== 'credit') inv.paid = inv.total;
        if (inv.paid > inv.total) inv.paid = inv.total;
        inv.remaining = inv.total - inv.paid;

        const wh = inv.warehouse || 'main';
        inv.items.forEach(it => {
            const p = products.find(prod => prod.code === it.code);
            if (!p) return;
            if (inv.type === 'مشتريات' || inv.type === 'مرتجع مبيعات') {
                if (wh === 'main') p.stockMain += it.qty;
                else p.stockSub += it.qty;
            } else {
                if (wh === 'main') p.stockMain -= it.qty;
                else p.stockSub -= it.qty;
            }
        });

        const paidMethod = inv.paidMethod || (inv.method === 'credit' ? 'cash' : inv.method);
        if (inv.paid > 0) {
            const invRef = `${inv.type}_${inv.ledger}`;
            if (inv.type === 'مشتريات') {
                treasury.transactions.unshift({ date: inv.date, type: 'صرف مشتريات', method: paidMethod, amount: inv.paid, note: `شراء من ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
            } else if (inv.type === 'مبيعات') {
                treasury.transactions.unshift({ date: inv.date, type: 'وارد مبيعات', method: paidMethod, amount: inv.paid, note: `مبيعات لـ ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
            } else if (inv.type === 'مرتجع مبيعات') {
                treasury.transactions.unshift({ date: inv.date, type: 'مرتجع مبيعات', method: paidMethod, amount: inv.paid, note: `مرتجع مبيعات من ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
            } else if (inv.type === 'مرتجع مشتريات') {
                treasury.transactions.unshift({ date: inv.date, type: 'مرتجع مشتريات', method: paidMethod, amount: inv.paid, note: `مرتجع مشتريات إلى ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
            }
        }

        if (inv.remaining > 0) {
            const party = parties.find(p => p.name === inv.partyName && p.type === inv.partyType);
            if (party) {
                if (inv.type === 'مشتريات' || inv.type === 'مبيعات') party.balance += inv.remaining;
                else party.balance -= inv.remaining;
            }
        }

        if (modeKey && String(activePageNum[modeKey]) === String(inv.ledger)) {
            carts[modeKey] = JSON.parse(JSON.stringify(inv.items));
            syncAutoPaidAmount(modeKey);
            renderCart(modeKey);
        }
    }

    saveAll();
    alert('✅ تم حذف الحركة وعكس تأثيرها المالي والمخزني بنجاح!');
}

// --- دوال الطباعة ---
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
    if (!mode) return alert('⚠️ افتح تبويب فاتورة للطباعة!');
    const items = carts[mode] || [];
    if (!items.length) return alert('⚠️ الفاتورة فارغة!');

    const titleMap = {
        sale: 'فاتورة مبيعات',
        purchase: 'فاتورة مشتريات',
        saleReturn: 'إشعار مرتجع مبيعات',
        purchaseReturn: 'إشعار مرتجع مشتريات'
    };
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
            <td style="border:1px solid #000;padding:6px;">${(i.discount || 0).toFixed(2)}</td>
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

// --- تهيئة البيانات عند فتح التطبيق ---
['purchase', 'sale', 'saleReturn', 'purchaseReturn'].forEach(mode => {
    const ledgerInput = document.getElementById(`${mode}Ledger`);
    const partyInput = document.getElementById(`${mode}Party`);
    const payInput = document.getElementById(`${mode}Payment`);
    const paidInput = document.getElementById(`${mode}Paid`);

    if (partyInput) {
        const syncPartyLive = () => {
            saveOpenHeaders();
            if ((carts[mode] || []).length > 0) {
                syncCurrentInvoiceToSystem(mode);
            }
        };
        partyInput.addEventListener('input', syncPartyLive);
        partyInput.addEventListener('change', syncPartyLive);
        partyInput.addEventListener('blur', syncPartyLive);
    }

    const maxExisting = getMaxExistingLedger(mode);
    maxAllowedPage[mode] = maxExisting;

    const savedPage = localStorage.getItem(`erp_open_page_${mode}`);
    const savedParty = localStorage.getItem(`erp_open_party_${mode}`);
    const savedPay = localStorage.getItem(`erp_open_pay_${mode}`);
    const savedPaid = localStorage.getItem(`erp_open_paid_${mode}`);

    if (ledgerInput) {
        let targetPage = savedPage ? parseInt(savedPage) : maxExisting;
        if (isNaN(targetPage) || targetPage < 1) targetPage = 1;
        if (targetPage > maxExisting) targetPage = maxExisting;

        ledgerInput.max = maxExisting;
        ledgerInput.value = targetPage;
        activePageNum[mode] = String(targetPage);
        loadPageToCart(mode);

        if (partyInput && savedParty && !partyInput.value) partyInput.value = savedParty;
        if (payInput && savedPay) payInput.value = savedPay;
        if (paidInput && savedPaid && payInput.value === 'credit') paidInput.value = savedPaid;
    }
});

const savedBtn = document.querySelector(`.tab-btn[onclick*="'${currentTab}'"]`);
if (savedBtn && document.getElementById(currentTab)) {
    openTab(currentTab, savedBtn);
}

renderAll();


// --- تقسيم جدول حركات الخزينة إلى أقسام (بدون تغيير أي حسابات) ---
let currentTreasuryFilter = 'all';

function setTreasuryFilter(filterKey, btn) {
    currentTreasuryFilter = filterKey;
    document.querySelectorAll('.tr-filter-btn').forEach(b => {
        b.className = (b.getAttribute('data-filter') === filterKey) ? 'btn-save tr-filter-btn' : 'btn-primary tr-filter-btn';
    });
    renderTreasuryTableOnly();
}





function renderTreasuryTableOnly() {
    const tbody = document.getElementById('treasuryBody');
    if (!tbody) return;

    const methodNames = { cash: 'كاش', vodafone: 'فودافون كاش', instapay: 'إنستا باي' };
    const filterRules = {
        all: () => true,
        sales: (t) => t.type === 'وارد مبيعات' || t.type === 'تحصيل آجل',
        purchases: (t) => t.type === 'صرف مشتريات' || t.type === 'سداد آجل',
        saleReturns: (t) => t.type === 'مرتجع مبيعات',
        purchaseReturns: (t) => t.type === 'مرتجع مشتريات',
        expenses: (t) => t.type === 'مصروفات' || t.type === 'صرف' || t.type === 'سلفة عامل' || t.type === 'صرف راتب',
        deposits: (t) => t.type === 'إيداع'
    };

    const rule = filterRules[currentTreasuryFilter] || filterRules.all;
    let sectionSum = 0;
    let rowsHtml = '';

    (treasury.transactions || []).forEach((t, originalIdx) => {
        if (!rule(t)) return;
        sectionSum += (parseFloat(t.amount) || 0);
        rowsHtml += `
            <tr>
                <td>${t.date}</td>
                <td><strong>${t.type}</strong></td>
                <td>${methodNames[t.method] || t.method}</td>
                <td><strong>${(parseFloat(t.amount) || 0).toFixed(2)}</strong></td>
                <td>${t.note}</td>
                <td><button class="btn-clear" onclick="deleteTreasuryTransaction(${originalIdx})"><i class="bi bi-trash"></i> حذف</button></td>
            </tr>`;
    });

    tbody.innerHTML = rowsHtml || '<tr><td colspan="6" style="color:#64748b; padding:15px;">لا توجد حركات مسجلة في هذا القسم.</td></tr>';

    const sumBadge = document.getElementById('treasurySectionTotal');
    if (sumBadge) {
        sumBadge.innerText = `إجمالي القسم: ${sectionSum.toFixed(2)} ج.م`;
    }
}

const _originalRenderAll = renderAll;
renderAll = function() {
    _originalRenderAll();
    renderTreasuryTableOnly();
};

renderTreasuryTableOnly();


// --- تشغيل قائمة الموبايل (زرار الـ 3 شرط) ---
function toggleMobileNav() {
    const nav = document.getElementById('mainNavTabs');
    const btn = document.getElementById('mobileMenuBtn');
    if (nav) nav.classList.toggle('mobile-open');
    if (btn) btn.classList.toggle('active');
}

const _originalOpenTab = openTab;
openTab = function(tabId, btn) {
    _originalOpenTab(tabId, btn);
    const nav = document.getElementById('mainNavTabs');
    const menuBtn = document.getElementById('mobileMenuBtn');
    if (nav) nav.classList.remove('mobile-open');
    if (menuBtn) menuBtn.classList.remove('active');
};



// --- تفعيل خصم الفاتورة الإجمالي (نقدي ج.م + نسبة %) في المشتريات والمبيعات والمرتجعات ---
function getInvoiceDiscountDetails(mode) {
    const items = carts[mode] || [];
    const itemsSubtotal = items.reduce((s, it) => s + (parseFloat(it.netTotal) || 0), 0);
    const itemsLineDiscount = items.reduce((s, it) => s + (parseFloat(it.discount) || 0), 0);

    const cashEl = document.getElementById(`${mode}InvDiscCash`);
    const pctEl = document.getElementById(`${mode}InvDiscPct`);

    const invDiscCash = cashEl ? (parseFloat(cashEl.value) || 0) : 0;
    const invDiscPct = pctEl ? (parseFloat(pctEl.value) || 0) : 0;
    const invDiscPctValue = itemsSubtotal * (invDiscPct / 100);

    const totalExtraDiscount = invDiscCash + invDiscPctValue;
    const finalNetTotal = Math.max(0, itemsSubtotal - totalExtraDiscount);

    return {
        itemsSubtotal,
        itemsLineDiscount,
        invDiscCash,
        invDiscPct,
        invDiscPctValue,
        totalDiscount: itemsLineDiscount + totalExtraDiscount,
        finalNetTotal
    };
}

function handleInvoiceDiscountChange(mode) {
    syncAutoPaidAmount(mode);
    saveOpenHeaders();
    if ((carts[mode] || []).length > 0) {
        syncCurrentInvoiceToSystem(mode);
    } else {
        updateFooterTotals();
    }
}

syncAutoPaidAmount = function(mode) {
    const methodEl = document.getElementById(`${mode}Payment`);
    const paidEl = document.getElementById(`${mode}Paid`);
    if (!methodEl || !paidEl) return;

    const method = methodEl.value;
    const { finalNetTotal } = getInvoiceDiscountDetails(mode);

    if (method === 'credit') {
        paidEl.value = '';
    } else {
        paidEl.value = finalNetTotal > 0 ? finalNetTotal.toFixed(2) : '';
    }
};

updateFooterTotals = function() {
    const mode = tabToMode[currentTab];
    if (!mode) return;
    const items = carts[mode] || [];
    const { totalDiscount, finalNetTotal } = getInvoiceDiscountDetails(mode);

    document.getElementById('footerCount').innerText = items.length;
    document.getElementById('footerDiscount').innerText = totalDiscount.toFixed(2);
    document.getElementById('footerTotal').innerText = finalNetTotal.toFixed(2);
};

const _prevSaveDraftForCurrentPage = saveDraftForCurrentPage;
saveDraftForCurrentPage = function(mode) {
    _prevSaveDraftForCurrentPage(mode);
    const pageNum = activePageNum[mode];
    if (!pageNum) return;
    const draftKey = `erp_draft_${mode}_${pageNum}`;
    try {
        const d = JSON.parse(localStorage.getItem(draftKey)) || {};
        d.invDiscCash = document.getElementById(`${mode}InvDiscCash`) ? document.getElementById(`${mode}InvDiscCash`).value : '0';
        d.invDiscPct = document.getElementById(`${mode}InvDiscPct`) ? document.getElementById(`${mode}InvDiscPct`).value : '0';
        localStorage.setItem(draftKey, JSON.stringify(d));
    } catch (e) {}
};

const _prevLoadPageToCart = loadPageToCart;
loadPageToCart = function(mode) {
    const ledgerInput = document.getElementById(`${mode}Ledger`);
    const newPageNum = ledgerInput ? ledgerInput.value.trim() : '1';
    const invType = modeToTypeMap[mode];
    const savedInv = invoices.find(inv => inv.type === invType && String(inv.ledger).trim() === newPageNum);
    const savedDraft = JSON.parse(localStorage.getItem(`erp_draft_${mode}_${newPageNum}`));

    const cashEl = document.getElementById(`${mode}InvDiscCash`);
    const pctEl = document.getElementById(`${mode}InvDiscPct`);

    if (savedInv) {
        if (cashEl) cashEl.value = savedInv.invDiscCash || 0;
        if (pctEl) pctEl.value = savedInv.invDiscPct || 0;
    } else if (savedDraft) {
        if (cashEl) cashEl.value = savedDraft.invDiscCash || 0;
        if (pctEl) pctEl.value = savedDraft.invDiscPct || 0;
    } else {
        if (cashEl) cashEl.value = 0;
        if (pctEl) pctEl.value = 0;
    }

    _prevLoadPageToCart(mode);
};

const _prevStartNewPage = startNewPage;
startNewPage = function(mode) {
    if (document.getElementById(`${mode}InvDiscCash`)) document.getElementById(`${mode}InvDiscCash`).value = '0';
    if (document.getElementById(`${mode}InvDiscPct`)) document.getElementById(`${mode}InvDiscPct`).value = '0';
    _prevStartNewPage(mode);
};
syncCurrentInvoiceToSystem = function(mode) {
    const invType = modeToTypeMap[mode];
    const ledger = document.getElementById(`${mode}Ledger`).value.trim() || '1';
    const items = carts[mode] || [];

    const existingIdx = invoices.findIndex(inv => inv.type === invType && String(inv.ledger).trim() === ledger);
    let existingDate = new Date().toLocaleDateString('ar-EG');
    let existingId = Date.now();

    if (existingIdx !== -1) {
        existingDate = invoices[existingIdx].date;
        existingId = invoices[existingIdx].id;
        revertInvoiceEffects(invoices[existingIdx]);
        invoices.splice(existingIdx, 1);
    }

    if (!items.length) {
        localStorage.removeItem(`erp_draft_${mode}_${ledger}`);
        saveAll();
        renderCart(mode);
        return;
    }

    const { itemsSubtotal, invDiscCash, invDiscPct, invDiscPctValue, finalNetTotal } = getInvoiceDiscountDetails(mode);
    const total = finalNetTotal;

    const warehouse = document.getElementById(`${mode}Warehouse`).value;
    const method = document.getElementById(`${mode}Payment`).value;
    const paidInputRaw = document.getElementById(`${mode}Paid`).value.trim();

    let paid = 0;
    if (method === 'credit') {
        paid = paidInputRaw !== '' ? Math.max(0, parseFloat(paidInputRaw) || 0) : 0;
    } else {
        paid = paidInputRaw !== '' ? Math.max(0, parseFloat(paidInputRaw) || 0) : total;
    }
    if (paid > total) paid = total;
    const remaining = total - paid;
    const paidMethod = method === 'credit' ? 'cash' : method;

    const isSupplierMode = (mode === 'purchase' || mode === 'purchaseReturn');
    const partyType = isSupplierMode ? 'supplier' : 'customer';
    const defaultCashName = isSupplierMode ? 'مورد نقدي' : 'عميل نقدي';
    const rawName = document.getElementById(`${mode}Party`).value;
    const party = getOrCreateParty(rawName, partyType, defaultCashName);
    const partyName = party ? party.name : defaultCashName;

    items.forEach(i => {
        let p = products.find(prod => prod.code === i.code);
        if (!p && mode === 'purchase') {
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
        if (p) {
            if (mode === 'purchase' || mode === 'saleReturn') {
                if (warehouse === 'main') p.stockMain += i.qty;
                else p.stockSub += i.qty;
            } else if (mode === 'sale' || mode === 'purchaseReturn') {
                if (warehouse === 'main') p.stockMain -= i.qty;
                else p.stockSub -= i.qty;
            }
            if (mode === 'purchase') {
                p.name = i.name;
                p.partyName = partyName;
                p.ledger = ledger;
                p.buyPrice = i.buyPrice;
                p.wholesalePrice = i.wholesalePrice || i.sellPrice;
                p.sellPrice = i.sellPrice;
            }
        }
    });

    const invRef = `${invType}_${ledger}`;
    if (paid > 0) {
        if (mode === 'purchase') {
            treasury.transactions.unshift({ date: existingDate, type: 'صرف مشتريات', method: paidMethod, amount: paid, note: `شراء من ${partyName} (فاتورة ${ledger})`, invRef });
        } else if (mode === 'sale') {
            treasury.transactions.unshift({ date: existingDate, type: 'وارد مبيعات', method: paidMethod, amount: paid, note: `مبيعات لـ ${partyName} (فاتورة ${ledger})`, invRef });
        } else if (mode === 'saleReturn') {
            treasury.transactions.unshift({ date: existingDate, type: 'مرتجع مبيعات', method: paidMethod, amount: paid, note: `مرتجع مبيعات من ${partyName} (فاتورة ${ledger})`, invRef });
        } else if (mode === 'purchaseReturn') {
            treasury.transactions.unshift({ date: existingDate, type: 'مرتجع مشتريات', method: paidMethod, amount: paid, note: `مرتجع مشتريات إلى ${partyName} (فاتورة ${ledger})`, invRef });
        }
    }

    if (remaining > 0 && party) {
        if (mode === 'purchase' || mode === 'sale') {
            party.balance += remaining;
        } else {
            party.balance -= remaining;
        }
    }

    invoices.unshift({
        id: existingId,
        type: invType,
        partyName,
        partyType,
        warehouse,
        ledger,
        items: JSON.parse(JSON.stringify(items)),
        itemsSubtotal,
        invDiscCash,
        invDiscPct,
        invDiscPctValue,
        total,
        paid,
        remaining,
        method,
        paidMethod,
        date: existingDate
    });

    saveAll();
    renderCart(mode);
};

printCurrentInvoice = function() {
    const mode = tabToMode[currentTab];
    if (!mode) return alert('⚠️ افتح تبويب فاتورة للطباعة!');
    const items = carts[mode] || [];
    if (!items.length) return alert('⚠️ الفاتورة فارغة!');

    const titleMap = {
        sale: 'فاتورة مبيعات',
        purchase: 'فاتورة مشتريات',
        saleReturn: 'إشعار مرتجع مبيعات',
        purchaseReturn: 'إشعار مرتجع مشتريات'
    };
    const partyName = document.getElementById(`${mode}Party`).value.trim() || 'نقدي';
    const ledger = document.getElementById(`${mode}Ledger`).value.trim() || '1';
    const paySelect = document.getElementById(`${mode}Payment`);
    const paymentText = paySelect.options[paySelect.selectedIndex].text;

    const { itemsSubtotal, invDiscCash, invDiscPct, invDiscPctValue, finalNetTotal } = getInvoiceDiscountDetails(mode);

    const rowsHtml = items.map(i => {
        const price = mode === 'purchase' ? i.buyPrice : i.price;
        return `<tr>
            <td style="border:1px solid #000;padding:6px;">${i.name}</td>
            <td style="border:1px solid #000;padding:6px;">${i.qty}</td>
            <td style="border:1px solid #000;padding:6px;">${price.toFixed(2)}</td>
            <td style="border:1px solid #000;padding:6px;">${(i.discount || 0).toFixed(2)}</td>
            <td style="border:1px solid #000;padding:6px;">${i.netTotal.toFixed(2)}</td>
        </tr>`;
    }).join('');

    let discountSummaryHtml = '';
    if (invDiscCash > 0 || invDiscPct > 0) {
        discountSummaryHtml = `
            <p style="text-align:left;margin:6px 0;">إجمالي الأصناف: <strong>${itemsSubtotal.toFixed(2)} ج.م</strong></p>
            ${invDiscCash > 0 ? `<p style="text-align:left;margin:4px 0;color:#b91c1c;">خصم فاتورة نقدي: <strong>-${invDiscCash.toFixed(2)} ج.م</strong></p>` : ''}
            ${invDiscPct > 0 ? `<p style="text-align:left;margin:4px 0;color:#b91c1c;">خصم فاتورة نسبة (${invDiscPct}%): <strong>-${invDiscPctValue.toFixed(2)} ج.م</strong></p>` : ''}
        `;
    }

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
        ${discountSummaryHtml}
        <h3 style="text-align:left;margin-top:10px;">الإجمالي الصافي النهائي: ${finalNetTotal.toFixed(2)} ج.م</h3>`;
    window.print();
};

updateFooterTotals();

// --- إخفاء منطقة الطباعة تماماً على الشاشة ومسحها تلقائياً بعد الطباعة أو Cancel ---
(function setupCleanPrint() {
    const style = document.createElement('style');
    style.innerHTML = `
        @media screen {
            #printArea { display: none !important; }
        }
        @media print {
            #printArea { display: block !important; }
        }
    `;
    document.head.appendChild(style);

    window.addEventListener('afterprint', function() {
        const area = document.getElementById('printArea');
        if (area) area.innerHTML = '';
    });
})();

// --- 1. طباعة الباركود (بدون السعر) في المشتريات والمخزن وبضاعة أول المدة ---
function printProductBarcode(code, name, defaultQty) {
    const cleanCode = String(code || '').trim();
    const cleanName = String(name || '').trim();
    if (!cleanCode) return alert('⚠️ لا يوجد كود لهذا الصنف!');

    const copiesInput = prompt(`أدخل عدد استيكرات الباركود المطلوب طباعتها للصنف (${cleanName}):`, defaultQty > 0 ? defaultQty : 1);
    if (copiesInput === null) return;
    const copies = Math.min(500, Math.max(1, parseInt(copiesInput) || 1));

    let stickersHtml = '';
    for (let i = 0; i < copies; i++) {
        stickersHtml += `
            <div style="display:inline-block; width:48mm; height:28mm; border:1px dashed #999; margin:2mm; padding:2mm; text-align:center; vertical-align:top; page-break-inside:avoid; font-family:Tahoma, sans-serif;">
                <div style="font-size:9px; font-weight:bold; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${COMPANY_INFO.name}</div>
                <div style="font-size:10px; font-weight:bold; margin:1px 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${cleanName}</div>
                <svg class="barcode-svg" jsbarcode-format="CODE128" jsbarcode-value="${cleanCode}" jsbarcode-width="1.4" jsbarcode-height="26" jsbarcode-fontsize="11" jsbarcode-margin="0"></svg>
            </div>
        `;
    }

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `<div style="text-align:center; direction:rtl;">${stickersHtml}</div>`;

    if (typeof JsBarcode === 'function') {
        try {
            JsBarcode('.barcode-svg').init();
        } catch (e) {
            console.error(e);
        }
    }

    setTimeout(() => window.print(), 150);
}

// تحديث جدول المشتريات لإضافة زرار الباركود جنب الحذف
const _prevRenderCartForBarcode = renderCart;
renderCart = function(mode) {
    if (mode !== 'purchase') return _prevRenderCartForBarcode(mode);
    const tbody = document.getElementById('purchaseItemsBody');
    if (!tbody) return;
    tbody.innerHTML = (carts.purchase || []).map((item, index) => `
        <tr>
            <td>${item.code}</td>
            <td><strong>${item.name}</strong></td>
            <td>${item.qty}</td>
            <td>${item.buyPrice.toFixed(2)}</td>
            <td>${(item.wholesalePrice || item.sellPrice).toFixed(2)}</td>
            <td>${item.sellPrice.toFixed(2)}</td>
            <td>${item.discount.toFixed(2)}</td>
            <td><strong>${item.netTotal.toFixed(2)}</strong></td>
            <td><button class="btn-primary" style="padding:4px 8px;" onclick="editCartItem('purchase', ${index})"><i class="bi bi-pencil-square"></i></button></td>
            <td><button class="btn-save" style="padding:4px 8px;" title="طباعة باركود" onclick="printProductBarcode('${item.code}', '${String(item.name).replace(/'/g, "\\'")}', ${item.qty})"><i class="bi bi-upc-scan"></i></button></td>
            <td><button class="btn-clear" style="padding:4px 8px;" onclick="removeCartItem('purchase', ${index})"><i class="bi bi-trash"></i></button></td>
        </tr>
    `).join('');
    updateFooterTotals();
};

// تحديث جدول بيانات الأصناف في المخزن لإضافة زرار الباركود جنب الحذف
filterInventory = function() {
    const searchEl = document.getElementById('inventorySearch');
    const query = searchEl ? searchEl.value.trim().toLowerCase() : '';

    const filtered = products.filter(p => {
        return !query ||
            String(p.code).toLowerCase().includes(query) ||
            String(p.name).toLowerCase().includes(query);
    });

    const tbody = document.getElementById('inventoryBody');
    if (!tbody) return;
    tbody.innerHTML = filtered.map(p => {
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
            <td><button class="btn-save" onclick="printProductBarcode('${p.code}', '${String(p.name).replace(/'/g, "\\'")}', ${totalQty})"><i class="bi bi-upc-scan"></i> باركود</button></td>
            <td><button class="btn-clear" onclick="deleteInventoryItem('${p.code}')"><i class="bi bi-trash"></i> حذف</button></td>
        </tr>`;
    }).join('');
};

// تحديث جدول بضاعة أول المدة لإضافة زرار الباركود جنب الحذف
renderOpeningRecords = function() {
    const tbody = document.getElementById('openingStockBody');
    if (!tbody) return;
    tbody.innerHTML = openingRecords.length ? openingRecords.map(o => {
        const prod = products.find(p => String(p.code).trim() === String(o.code).trim());
        const currentQty = prod
            ? (o.warehouse === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0))
            : o.qty;
        const currentTotalValue = currentQty * (o.buyPrice || 0);

        return `
        <tr>
            <td>${o.date}</td>
            <td>${o.warehouse === 'main' ? 'المخزن الرئيسي' : 'المخزن الفرعي (2)'}</td>
            <td>${o.code}</td>
            <td><strong>${o.name}</strong></td>
            <td style="color:#15803d; font-weight:bold;">${currentQty}</td>
            <td>${o.buyPrice.toFixed(2)}</td>
            <td>${o.wholesalePrice.toFixed(2)}</td>
            <td>${o.sellPrice.toFixed(2)}</td>
            <td><strong>${currentTotalValue.toFixed(2)} ج.م</strong></td>
            <td><button class="btn-save" onclick="printProductBarcode('${o.code}', '${String(o.name).replace(/'/g, "\\'")}', ${currentQty})"><i class="bi bi-upc-scan"></i> باركود</button></td>
            <td><button class="btn-clear" onclick="deleteOpeningRecord(${o.id})"><i class="bi bi-trash"></i> حذف</button></td>
        </tr>
    `;
    }).join('') : '<tr><td colspan="11" style="color:#64748b; padding:15px;">لا توجد أصناف مسجلة في بضاعة أول المدة.</td></tr>';
};

// --- 2. إضافة الإيداعات لمعادلة صافي الربح الفعلي ---
calculateFinancialSummary = function() {
    recalculateTreasuryFromTransactions();
    const totalCash = (treasury.cash || 0) + (treasury.vodafone || 0) + (treasury.instapay || 0);

    let grossSales = 0;
    let saleReturnsTotal = 0;
    let grossPurchases = 0;
    let purchaseReturnsTotal = 0;
    let salesGrossProfit = 0;

    invoices.forEach(inv => {
        if (inv.type === 'مبيعات') {
            grossSales += inv.total;
            inv.items.forEach(it => {
                const prod = products.find(p => p.code === it.code);
                const buyCost = it.costPrice !== undefined ? it.costPrice : (prod ? prod.buyPrice : 0);
                salesGrossProfit += it.netTotal - (it.qty * buyCost);
            });
        } else if (inv.type === 'مرتجع مبيعات') {
            saleReturnsTotal += inv.total;
            inv.items.forEach(it => {
                const prod = products.find(p => p.code === it.code);
                const buyCost = it.costPrice !== undefined ? it.costPrice : (prod ? prod.buyPrice : 0);
                salesGrossProfit -= it.netTotal - (it.qty * buyCost);
            });
        } else if (inv.type === 'مشتريات') {
            grossPurchases += inv.total;
        } else if (inv.type === 'مرتجع مشتريات') {
            purchaseReturnsTotal += inv.total;
        }
    });

    const netSales = grossSales - saleReturnsTotal;
    const netPurchases = grossPurchases - purchaseReturnsTotal;

    let manualAndSalaryExpenses = 0;
    let totalDeposits = 0;
    (treasury.transactions || []).forEach(t => {
        if (t.type === 'مصروفات' || t.type === 'صرف راتب') {
            manualAndSalaryExpenses += (parseFloat(t.amount) || 0);
        } else if (t.type === 'إيداع') {
            totalDeposits += (parseFloat(t.amount) || 0);
        }
    });

    const wasteLoss = (wasteRecords || []).reduce((sum, w) => sum + (w.totalLoss || 0), 0);
    const totalExpenses = manualAndSalaryExpenses + wasteLoss;

    // صافي الربح الفعلي = (صافي المبيعات + إجمالي الإيداعات) - صافي المشتريات - إجمالي المصاريف
    const actualNetProfit = (netSales + totalDeposits) - netPurchases - totalExpenses;

    return {
        totalCash,
        netSales,
        totalExpenses,
        salesGrossProfit,
        actualNetProfit
    };
};
// --- 3. محضر جرد المخازن (العجز والزيادة وتسميعها في المخزن والخزينة والأرباح) ---
let auditRecords = JSON.parse(localStorage.getItem('erp_audit_records')) || [];

const _prevSwitchInventoryView = switchInventoryView;
switchInventoryView = function(view) {
    const auditSec = document.getElementById('invAuditSection');
    const auditBtn = document.getElementById('btnInvAuditView');
    if (auditSec) auditSec.style.display = (view === 'audit') ? 'block' : 'none';
    if (auditBtn) auditBtn.className = (view === 'audit') ? 'btn-save' : 'btn-primary';

    if (view === 'audit') {
        ['invStockSection', 'invWasteSection', 'invOpeningSection', 'invHistorySection'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.display = 'none';
        });
        ['btnInvStockView', 'btnInvWasteView', 'btnInvOpeningView', 'btnInvHistoryView'].forEach(id => {
            const btn = document.getElementById(id);
            if (btn) btn.className = 'btn-primary';
        });
        renderInventoryAuditTable();
        renderAuditHistory();
        return;
    }

    _prevSwitchInventoryView(view);
};

function renderInventoryAuditTable() {
    const tbody = document.getElementById('auditTableBody');
    if (!tbody) return;

    const wh = document.getElementById('auditWarehouseSelect') ? document.getElementById('auditWarehouseSelect').value : 'main';
    const query = document.getElementById('auditSearchInput') ? document.getElementById('auditSearchInput').value.trim().toLowerCase() : '';

    const filtered = products.filter(p => !query || String(p.code).toLowerCase().includes(query) || String(p.name).toLowerCase().includes(query));

    tbody.innerHTML = filtered.length ? filtered.map(p => {
        const bookQty = wh === 'main' ? (p.stockMain || 0) : (p.stockSub || 0);
        const buyPrice = p.buyPrice || 0;
        return `
            <tr data-audit-code="${p.code}">
                <td>${p.code}</td>
                <td><strong>${p.name}</strong></td>
                <td>${buyPrice.toFixed(2)}</td>
                <td><strong>${bookQty}</strong></td>
                <td>
                    <input type="number" class="audit-actual-input" data-code="${p.code}" data-book="${bookQty}" data-cost="${buyPrice}" value="${bookQty}" min="0" style="width:95px; text-align:center;" oninput="recalcAuditRow('${p.code}')">
                </td>
                <td id="audit_diff_${p.code}" style="font-weight:bold; color:#64748b;">متطابق (0)</td>
                <td id="audit_val_${p.code}" style="font-weight:bold; color:#64748b;">0.00 ج.م</td>
                <td>
                    <button type="button" class="btn-primary" style="padding:5px 10px; font-size:0.82rem;" onclick="applySingleItemAudit('${p.code}')">اعتماد</button>
                </td>
            </tr>
        `;
    }).join('') : '<tr><td colspan="8" style="color:#64748b; padding:15px;">لا توجد أصناف في المخزن لجردها.</td></tr>';

    updateAuditSummaryTotals();
}

function recalcAuditRow(code) {
    const input = document.querySelector(`.audit-actual-input[data-code="${code}"]`);
    if (!input) return;

    const bookQty = parseFloat(input.getAttribute('data-book')) || 0;
    const cost = parseFloat(input.getAttribute('data-cost')) || 0;
    const actualQty = parseFloat(input.value);

    const diffCell = document.getElementById(`audit_diff_${code}`);
    const valCell = document.getElementById(`audit_val_${code}`);
    if (!diffCell || !valCell) return;

    if (isNaN(actualQty)) {
        diffCell.innerText = 'متطابق (0)';
        diffCell.style.color = '#64748b';
        valCell.innerText = '0.00 ج.م';
        valCell.style.color = '#64748b';
        updateAuditSummaryTotals();
        return;
    }

    const diff = actualQty - bookQty;
    const moneyDiff = Math.abs(diff) * cost;

    if (diff < 0) {
        diffCell.innerText = `عجز (${diff})`;
        diffCell.style.color = '#dc2626';
        valCell.innerText = `-${moneyDiff.toFixed(2)} ج.م`;
        valCell.style.color = '#dc2626';
    } else if (diff > 0) {
        diffCell.innerText = `زيادة (+${diff})`;
        diffCell.style.color = '#16a34a';
        valCell.innerText = `+${moneyDiff.toFixed(2)} ج.م`;
        valCell.style.color = '#16a34a';
    } else {
        diffCell.innerText = 'متطابق (0)';
        diffCell.style.color = '#64748b';
        valCell.innerText = '0.00 ج.م';
        valCell.style.color = '#64748b';
    }

    updateAuditSummaryTotals();
}

function updateAuditSummaryTotals() {
    let totalShortage = 0;
    let totalSurplus = 0;

    document.querySelectorAll('.audit-actual-input').forEach(inp => {
        const bookQty = parseFloat(inp.getAttribute('data-book')) || 0;
        const cost = parseFloat(inp.getAttribute('data-cost')) || 0;
        const actualQty = parseFloat(inp.value);
        if (isNaN(actualQty)) return;

        const diff = actualQty - bookQty;
        if (diff < 0) totalShortage += Math.abs(diff) * cost;
        else if (diff > 0) totalSurplus += diff * cost;
    });

    const netDiff = totalSurplus - totalShortage;
    const shEl = document.getElementById('auditTotalShortage');
    const suEl = document.getElementById('auditTotalSurplus');
    const netEl = document.getElementById('auditNetDiff');

    if (shEl) shEl.innerText = `${totalShortage.toFixed(2)} ج.م`;
    if (suEl) suEl.innerText = `${totalSurplus.toFixed(2)} ج.م`;
    if (netEl) {
        netEl.innerText = `${netDiff >= 0 ? '+' : ''}${netDiff.toFixed(2)} ج.م`;
        netEl.style.color = netDiff < 0 ? '#dc2626' : (netDiff > 0 ? '#16a34a' : '#1e3a8a');
    }
}
function processSingleAuditSettlement(code, actualQty, wh) {
    const prod = products.find(p => String(p.code) === String(code));
    if (!prod) return false;

    const bookQty = wh === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
    const diff = actualQty - bookQty;
    if (diff === 0) return false;

    const cost = prod.buyPrice || 0;
    const moneyDiff = Math.abs(diff) * cost;
    const dateStr = new Date().toLocaleDateString('ar-EG');
    const whLabel = wh === 'main' ? 'المخزن الرئيسي' : 'المخزن الفرعي (2)';

    if (wh === 'main') prod.stockMain = actualQty;
    else prod.stockSub = actualQty;

    if (diff < 0) {
        if (moneyDiff > 0) {
            treasury.transactions.unshift({
                date: dateStr,
                type: 'مصروفات',
                method: 'cash',
                amount: moneyDiff,
                note: `عجز جرد مخزن (${whLabel}) - صنف: ${prod.name} (عجز ${Math.abs(diff)})`
            });
        }
        auditRecords.unshift({
            id: Date.now() + Math.random(),
            date: dateStr,
            warehouse: whLabel,
            code: prod.code,
            name: prod.name,
            bookQty,
            actualQty,
            status: `عجز (${diff})`,
            isShortage: true,
            moneyDiff
        });
    } else {
        if (moneyDiff > 0) {
            treasury.transactions.unshift({
                date: dateStr,
                type: 'إيداع',
                method: 'cash',
                amount: moneyDiff,
                note: `زيادة جرد مخزن (${whLabel}) - صنف: ${prod.name} (زيادة +${diff})`
            });
        }
        auditRecords.unshift({
            id: Date.now() + Math.random(),
            date: dateStr,
            warehouse: whLabel,
            code: prod.code,
            name: prod.name,
            bookQty,
            actualQty,
            status: `زيادة (+${diff})`,
            isShortage: false,
            moneyDiff
        });
    }

    localStorage.setItem('erp_audit_records', JSON.stringify(auditRecords));
    return true;
}

function applySingleItemAudit(code) {
    const input = document.querySelector(`.audit-actual-input[data-code="${code}"]`);
    if (!input) return;

    const actualQty = parseFloat(input.value);
    if (isNaN(actualQty) || actualQty < 0) return alert('⚠️ أدخل كمية فعلية صحيحة!');

    const bookQty = parseFloat(input.getAttribute('data-book')) || 0;
    if (actualQty === bookQty) return alert('ℹ️ الرصيد الفعلي مطابق للدفتري، لا يوجد عجز أو زيادة.');

    const wh = document.getElementById('auditWarehouseSelect').value;
    if (!confirm('هل تريد اعتماد تسوية الجرد لهذا الصنف وتعديل المخزن والخزينة؟')) return;

    processSingleAuditSettlement(code, actualQty, wh);
    saveAll();
    renderInventoryAuditTable();
    renderAuditHistory();
    alert('✅ تم اعتماد تسوية الجرد وتحديث المخزن والخزينة بنجاح!');
}

function applyAllInventoryAudit() {
    const wh = document.getElementById('auditWarehouseSelect').value;
    const inputs = Array.from(document.querySelectorAll('.audit-actual-input'));
    let changedCount = 0;

    inputs.forEach(inp => {
        const bookQty = parseFloat(inp.getAttribute('data-book')) || 0;
        const actualQty = parseFloat(inp.value);
        if (!isNaN(actualQty) && actualQty >= 0 && actualQty !== bookQty) {
            changedCount++;
        }
    });

    if (changedCount === 0) return alert('ℹ️ جميع الأصناف مطابقة للرصيد الدفتري، لا توجد فروقات لتسويتها.');
    if (!confirm(`⚠️ هل تريد اعتماد تسوية الجرد لـ (${changedCount}) صنف وتحديث أرصدة المخزن والخزينة والأرباح؟`)) return;

    inputs.forEach(inp => {
        const code = inp.getAttribute('data-code');
        const bookQty = parseFloat(inp.getAttribute('data-book')) || 0;
        const actualQty = parseFloat(inp.value);
        if (!isNaN(actualQty) && actualQty >= 0 && actualQty !== bookQty) {
            processSingleAuditSettlement(code, actualQty, wh);
        }
    });

    saveAll();
    renderInventoryAuditTable();
    renderAuditHistory();
    alert(`✅ تم اعتماد محضر الجرد بالكامل (${changedCount} صنف) وتحديث المخزن والخزينة والأرباح!`);
}
function renderAuditHistory() {
    const tbody = document.getElementById('auditHistoryBody');
    if (!tbody) return;

    tbody.innerHTML = auditRecords.length ? auditRecords.map(a => {
        const statusColor = a.isShortage ? '#dc2626' : '#16a34a';
        const sign = a.isShortage ? '-' : '+';
        return `
            <tr>
                <td>${a.date}</td>
                <td>${a.warehouse}</td>
                <td>${a.code}</td>
                <td><strong>${a.name}</strong></td>
                <td>${a.bookQty}</td>
                <td><strong>${a.actualQty}</strong></td>
                <td style="color:${statusColor}; font-weight:bold;">${a.status}</td>
                <td style="color:${statusColor}; font-weight:bold;">${sign}${a.moneyDiff.toFixed(2)} ج.م</td>
            </tr>
        `;
    }).join('') : '<tr><td colspan="8" style="color:#64748b; padding:15px;">لا توجد محاضر جرد معتمدة سابقة.</td></tr>';
}

function printInventoryAudit() {
    const whSelect = document.getElementById('auditWarehouseSelect');
    const whText = whSelect ? whSelect.options[whSelect.selectedIndex].text : 'المخزن الرئيسي';
    const shText = document.getElementById('auditTotalShortage') ? document.getElementById('auditTotalShortage').innerText : '0.00 ج.م';
    const suText = document.getElementById('auditTotalSurplus') ? document.getElementById('auditTotalSurplus').innerText : '0.00 ج.م';
    const netText = document.getElementById('auditNetDiff') ? document.getElementById('auditNetDiff').innerText : '0.00 ج.م';

    let rowsHtml = '';
    document.querySelectorAll('.audit-actual-input').forEach(inp => {
        const code = inp.getAttribute('data-code');
        const prod = products.find(p => String(p.code) === String(code));
        if (!prod) return;
        const bookQty = parseFloat(inp.getAttribute('data-book')) || 0;
        const actualQty = parseFloat(inp.value) || 0;
        const diffCell = document.getElementById(`audit_diff_${code}`);
        const valCell = document.getElementById(`audit_val_${code}`);
        const diffText = diffCell ? diffCell.innerText : 'متطابق (0)';
        const valText = valCell ? valCell.innerText : '0.00 ج.م';

        rowsHtml += `
            <tr>
                <td style="border:1px solid #000; padding:6px;">${code}</td>
                <td style="border:1px solid #000; padding:6px;">${prod.name}</td>
                <td style="border:1px solid #000; padding:6px;">${bookQty}</td>
                <td style="border:1px solid #000; padding:6px;">${actualQty}</td>
                <td style="border:1px solid #000; padding:6px;">${diffText}</td>
                <td style="border:1px solid #000; padding:6px;">${valText}</td>
            </tr>
        `;
    });

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `
        ${getPrintHeaderHtml()}
        <div style="text-align:center; margin-bottom:15px;">
            <h2 style="margin:0 0 5px 0;">محضر جرد المخازن</h2>
            <p style="margin:3px 0;">المخزن: <strong>${whText}</strong> | التاريخ: ${new Date().toLocaleString('ar-EG')}</p>
            <p style="margin:3px 0;">إجمالي العجز: <strong>${shText}</strong> | إجمالي الزيادة: <strong>${suText}</strong> | صافي الفرق: <strong>${netText}</strong></p>
        </div>
        <table style="width:100%; border-collapse:collapse; text-align:center;">
            <thead>
                <tr style="background:#eee;">
                    <th style="border:1px solid #000; padding:6px;">الكود</th>
                    <th style="border:1px solid #000; padding:6px;">الصنف</th>
                    <th style="border:1px solid #000; padding:6px;">الدفتري</th>
                    <th style="border:1px solid #000; padding:6px;">الفعلي</th>
                    <th style="border:1px solid #000; padding:6px;">الفرق</th>
                    <th style="border:1px solid #000; padding:6px;">القيمة</th>
                </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
        </table>
    `;
    window.print();
}

renderAll();


// --- 1. تعديل العملاء والموردين ---
function editParty(id) {
    const party = parties.find(p => p.id === id);
    if (!party) return;

    const oldName = party.name;
    const newName = prompt(`تعديل اسم ${party.type === 'customer' ? 'العميل' : 'المورد'}:`, party.name);
    if (!newName || !newName.trim()) return;

    const newPhone = prompt('تعديل رقم الهاتف:', party.phone || '-');
    if (newPhone === null) return;

    const newBalance = parseFloat(prompt('تعديل الرصيد المتبقي (ج.م):', party.balance || 0));
    if (isNaN(newBalance)) return;

    const trimmedName = newName.trim();
    party.name = trimmedName;
    party.phone = newPhone.trim() || '-';
    party.balance = newBalance;

    // تحديث الاسم في جميع الفواتير السابقة إذا تغير
    if (oldName !== trimmedName) {
        invoices.forEach(inv => {
            if (inv.partyName === oldName && inv.partyType === party.type) {
                inv.partyName = trimmedName;
            }
        });
    }

    saveAll();
    alert(`✅ تم تعديل بيانات "${trimmedName}" بنجاح!`);
}

// --- 2. متوسط سعر الشراء (التكلفة) في المشتريات والمخزن ---
function getProductAvgCost(prod) {
    if (!prod) return 0;
    return prod.avgCost !== undefined ? (parseFloat(prod.avgCost) || 0) : (parseFloat(prod.buyPrice) || 0);
}

// عرض متوسط التكلفة في شريط المشتريات عند البحث بالاسم أو الكود
const _prevHandlePurchaseNameInput = handlePurchaseNameInput;
handlePurchaseNameInput = function() {
    _prevHandlePurchaseNameInput();
    const code = document.getElementById('purchase_code') ? document.getElementById('purchase_code').value.trim() : '';
    const prod = products.find(p => String(p.code).trim() === code);
    const avgEl = document.getElementById('purchase_avgCost');
    if (avgEl) {
        avgEl.value = prod ? getProductAvgCost(prod).toFixed(2) : '0.00';
    }
};

const _prevLookupProduct = lookupProduct;
lookupProduct = function(mode) {
    _prevLookupProduct(mode);
    if (mode === 'purchase') {
        const code = document.getElementById('purchase_code').value.trim();
        const prod = products.find(p => String(p.code).trim() === code);
        const avgEl = document.getElementById('purchase_avgCost');
        if (avgEl) {
            avgEl.value = prod ? getProductAvgCost(prod).toFixed(2) : '0.00';
        }
    }
};

// حساب متوسط التكلفة المرجح عند إضافة صنف في المشتريات
const _prevAddEntryToCart = addEntryToCart;
addEntryToCart = function(mode) {
    if (mode === 'purchase') {
        const code = document.getElementById('purchase_code').value.trim() || generateNextProductCode();
        const qty = parseFloat(document.getElementById('purchase_qty').value) || 0;
        const buyPrice = parseFloat(document.getElementById('purchase_buyPrice').value) || 0;

        const prod = products.find(p => String(p.code).trim() === code);
        const oldQty = prod ? Math.max(0, (prod.stockMain || 0) + (prod.stockSub || 0)) : 0;
        const oldAvg = prod ? getProductAvgCost(prod) : buyPrice;

        const newAvgCost = (oldQty + qty) > 0
            ? ((oldQty * oldAvg) + (qty * buyPrice)) / (oldQty + qty)
            : buyPrice;

        _prevAddEntryToCart(mode);

        if (carts.purchase.length > 0) {
            carts.purchase[carts.purchase.length - 1].avgCost = newAvgCost;
            syncCurrentInvoiceToSystem('purchase');
        }
        if (document.getElementById('purchase_avgCost')) {
            document.getElementById('purchase_avgCost').value = '0.00';
        }
        return;
    }

    _prevAddEntryToCart(mode);
};

// تحديث جدول المشتريات لإظهار عمود متوسط التكلفة
const _prevRenderCartWithAvg = renderCart;
renderCart = function(mode) {
    if (mode !== 'purchase') return _prevRenderCartWithAvg(mode);
    const tbody = document.getElementById('purchaseItemsBody');
    if (!tbody) return;
    tbody.innerHTML = (carts.purchase || []).map((item, index) => {
        const prod = products.find(p => String(p.code).trim() === String(item.code).trim());
        const itemAvg = item.avgCost !== undefined ? item.avgCost : (prod ? getProductAvgCost(prod) : item.buyPrice);
        return `
            <tr>
                <td>${item.code}</td>
                <td><strong>${item.name}</strong></td>
                <td>${item.qty}</td>
                <td>${item.buyPrice.toFixed(2)}</td>
                <td style="color:#0369a1; font-weight:bold;">${itemAvg.toFixed(2)}</td>
                <td>${(item.wholesalePrice || item.sellPrice).toFixed(2)}</td>
                <td>${item.sellPrice.toFixed(2)}</td>
                <td>${item.discount.toFixed(2)}</td>
                <td><strong>${item.netTotal.toFixed(2)}</strong></td>
                <td><button class="btn-primary" style="padding:4px 8px;" onclick="editCartItem('purchase', ${index})"><i class="bi bi-pencil-square"></i></button></td>
                <td><button class="btn-save" style="padding:4px 8px;" title="طباعة باركود" onclick="printProductBarcode('${item.code}', '${String(item.name).replace(/'/g, "\\'")}', ${item.qty})"><i class="bi bi-upc-scan"></i></button></td>
                <td><button class="btn-clear" style="padding:4px 8px;" onclick="removeCartItem('purchase', ${index})"><i class="bi bi-trash"></i></button></td>
            </tr>
        `;
    }).join('');
    updateFooterTotals();
};
// --- 3. ربط متوسط التكلفة بالمخزن وجداول العملاء والموردين وبضاعة أول المدة ---
const _prevSyncCurrentInvoiceToSystem = syncCurrentInvoiceToSystem;
syncCurrentInvoiceToSystem = function(mode) {
    _prevSyncCurrentInvoiceToSystem(mode);
    if (mode === 'purchase') {
        (carts.purchase || []).forEach(it => {
            const p = products.find(prod => String(prod.code).trim() === String(it.code).trim());
            if (p && it.avgCost !== undefined) {
                p.avgCost = it.avgCost;
            }
        });
        saveAll();
    }
};

// تحديث جدول المخزن لإظهار عمود متوسط التكلفة وحساب القيمة عليه
filterInventory = function() {
    const searchEl = document.getElementById('inventorySearch');
    const query = searchEl ? searchEl.value.trim().toLowerCase() : '';

    const filtered = products.filter(p => {
        return !query ||
            String(p.code).toLowerCase().includes(query) ||
            String(p.name).toLowerCase().includes(query);
    });

    const tbody = document.getElementById('inventoryBody');
    if (!tbody) return;
    tbody.innerHTML = filtered.map(p => {
        const totalQty = (p.stockMain || 0) + (p.stockSub || 0);
        const avgCost = getProductAvgCost(p);
        const totalCost = totalQty * avgCost;
        return `<tr>
            <td>${p.code}</td>
            <td><strong>${p.name}</strong></td>
            <td>${p.stockMain || 0}</td>
            <td>${p.stockSub || 0}</td>
            <td><strong style="color:#1e3a8a;">${totalQty}</strong></td>
            <td>${(p.buyPrice || 0).toFixed(2)}</td>
            <td style="color:#0369a1; font-weight:bold;">${avgCost.toFixed(2)}</td>
            <td>${(p.wholesalePrice || p.sellPrice || 0).toFixed(2)}</td>
            <td>${(p.sellPrice || 0).toFixed(2)}</td>
            <td><strong style="color:#16a34a;">${totalCost.toFixed(2)} ج.م</strong></td>
            <td><button class="btn-primary" onclick="editInventoryItem('${p.code}')"><i class="bi bi-pencil-square"></i> تعديل</button></td>
            <td><button class="btn-save" onclick="printProductBarcode('${p.code}', '${String(p.name).replace(/'/g, "\\'")}', ${totalQty})"><i class="bi bi-upc-scan"></i> باركود</button></td>
            <td><button class="btn-clear" onclick="deleteInventoryItem('${p.code}')"><i class="bi bi-trash"></i> حذف</button></td>
        </tr>`;
    }).join('');
};

// ضمان عدم تأثير بضاعة أول المدة على الخزينة أو الأرباح عند إضافتها، وتسميعها فقط عند البيع
const _prevAddOpeningStockItem = addOpeningStockItem;
addOpeningStockItem = function() {
    const code = document.getElementById('opening_code').value.trim() || generateNextProductCode();
    const qty = parseFloat(document.getElementById('opening_qty').value) || 0;
    const buyPrice = parseFloat(document.getElementById('opening_buyPrice').value) || 0;

    const prod = products.find(p => String(p.code).trim() === code);
    const oldQty = prod ? Math.max(0, (prod.stockMain || 0) + (prod.stockSub || 0)) : 0;
    const oldAvg = prod ? getProductAvgCost(prod) : buyPrice;
    const newAvgCost = (oldQty + qty) > 0
        ? ((oldQty * oldAvg) + (qty * buyPrice)) / (oldQty + qty)
        : buyPrice;

    _prevAddOpeningStockItem();

    const updatedProd = products.find(p => String(p.code).trim() === code);
    if (updatedProd) {
        updatedProd.avgCost = newAvgCost;
        saveAll();
    }
};

// حساب ربح المبيعات على أساس متوسط التكلفة (بما فيها بضاعة أول المدة عند بيعها)
calculateFinancialSummary = function() {
    recalculateTreasuryFromTransactions();
    const totalCash = (treasury.cash || 0) + (treasury.vodafone || 0) + (treasury.instapay || 0);

    let grossSales = 0;
    let saleReturnsTotal = 0;
    let grossPurchases = 0;
    let purchaseReturnsTotal = 0;
    let salesGrossProfit = 0;

    invoices.forEach(inv => {
        if (inv.type === 'مبيعات') {
            grossSales += inv.total;
            inv.items.forEach(it => {
                const prod = products.find(p => String(p.code).trim() === String(it.code).trim());
                const unitCost = prod ? getProductAvgCost(prod) : (it.costPrice || 0);
                salesGrossProfit += it.netTotal - (it.qty * unitCost);
            });
        } else if (inv.type === 'مرتجع مبيعات') {
            saleReturnsTotal += inv.total;
            inv.items.forEach(it => {
                const prod = products.find(p => String(p.code).trim() === String(it.code).trim());
                const unitCost = prod ? getProductAvgCost(prod) : (it.costPrice || 0);
                salesGrossProfit -= it.netTotal - (it.qty * unitCost);
            });
        } else if (inv.type === 'مشتريات') {
            grossPurchases += inv.total;
        } else if (inv.type === 'مرتجع مشتريات') {
            purchaseReturnsTotal += inv.total;
        }
    });

    const netSales = grossSales - saleReturnsTotal;
    const netPurchases = grossPurchases - purchaseReturnsTotal;

    let manualAndSalaryExpenses = 0;
    let totalDeposits = 0;
    (treasury.transactions || []).forEach(t => {
        if (t.type === 'مصروفات' || t.type === 'صرف راتب') {
            manualAndSalaryExpenses += (parseFloat(t.amount) || 0);
        } else if (t.type === 'إيداع') {
            totalDeposits += (parseFloat(t.amount) || 0);
        }
    });

    const wasteLoss = (wasteRecords || []).reduce((sum, w) => sum + (w.totalLoss || 0), 0);
    const totalExpenses = manualAndSalaryExpenses + wasteLoss;

    const actualNetProfit = (netSales + totalDeposits) - netPurchases - totalExpenses;

    return {
        totalCash,
        netSales,
        totalExpenses,
        salesGrossProfit,
        actualNetProfit
    };
};

// تحديث جداول العملاء والموردين لإضافة زرار التعديل
const _prevRenderAllWithPartyEdit = renderAll;
renderAll = function() {
    _prevRenderAllWithPartyEdit();

    const customers = parties.filter(p => p.type === 'customer');
    const custBody = document.getElementById('customersBody');
    if (custBody) {
        custBody.innerHTML = customers.map(p => `
            <tr>
                <td><strong>${p.name}</strong></td>
                <td>${p.phone}</td>
                <td><strong>${p.balance.toFixed(2)}</strong></td>
                <td><button class="btn-save" style="padding:6px 12px;font-size:0.85rem;" onclick="showPartyDetails(${p.id})"><i class="bi bi-folder2-open"></i> فتح الحساب</button></td>
                <td><button class="btn-primary" onclick="settleParty(${p.id})">تحصيل</button></td>
                <td><button class="btn-primary" style="background:#0284c7;" onclick="editParty(${p.id})"><i class="bi bi-pencil-square"></i> تعديل</button></td>
                <td><button class="btn-clear" onclick="deleteParty(${p.id})"><i class="bi bi-trash"></i> حذف</button></td>
            </tr>`
        ).join('');
    }

    const suppliers = parties.filter(p => p.type === 'supplier');
    const suppBody = document.getElementById('suppliersBody');
    if (suppBody) {
        suppBody.innerHTML = suppliers.map(p => `
            <tr>
                <td><strong>${p.name}</strong></td>
                <td>${p.phone}</td>
                <td><strong>${p.balance.toFixed(2)}</strong></td>
                <td><button class="btn-save" style="padding:6px 12px;font-size:0.85rem;" onclick="showPartyDetails(${p.id})"><i class="bi bi-folder2-open"></i> فتح الحساب</button></td>
                <td><button class="btn-primary" onclick="settleParty(${p.id})">سداد</button></td>
                <td><button class="btn-primary" style="background:#0284c7;" onclick="editParty(${p.id})"><i class="bi bi-pencil-square"></i> تعديل</button></td>
                <td><button class="btn-clear" onclick="deleteParty(${p.id})"><i class="bi bi-trash"></i> حذف</button></td>
            </tr>`
        ).join('');
    }
};

renderAll();


// --- إصلاح حساب (ربح المبيعات) و (صافي الربح الفعلي) بدقة محاسبية ثابتة ---

// 1. تثبيت سعر التكلفة والربح داخل كل بند في المبيعات ومرتجع المبيعات لحظة إضافته
const _prevAddEntryToCartFixedProfit = addEntryToCart;
addEntryToCart = function(mode) {
    let frozenCost = 0;
    if (mode === 'sale' || mode === 'saleReturn') {
        const code = document.getElementById(`${mode}_code`).value.trim();
        const name = document.getElementById(`${mode}_name`).value.trim();
        const prod = products.find(p => String(p.code).trim() === code || String(p.name).trim().toLowerCase() === name.toLowerCase());

        if (mode === 'saleReturn') {
            // في مرتجع المبيعات: نبحث عن آخر فاتورة بيع لهذا الصنف لنأخذ نفس تكلفته وقت البيع، وإلا نأخذ متوسط التكلفة الحالي
            const partyName = document.getElementById('saleReturnParty') ? document.getElementById('saleReturnParty').value.trim() : '';
            const lastSaleWithParty = invoices.find(inv => inv.type === 'مبيعات' && inv.partyName === partyName && inv.items.some(it => String(it.code).trim() === code));
            const lastAnySale = invoices.find(inv => inv.type === 'مبيعات' && inv.items.some(it => String(it.code).trim() === code));
            const refInv = lastSaleWithParty || lastAnySale;

            if (refInv) {
                const refItem = refInv.items.find(it => String(it.code).trim() === code);
                frozenCost = refItem && refItem.costPrice !== undefined ? (parseFloat(refItem.costPrice) || 0) : getProductAvgCost(prod);
            } else {
                frozenCost = prod ? getProductAvgCost(prod) : 0;
            }
        } else {
            frozenCost = prod ? getProductAvgCost(prod) : 0;
        }
    }

    _prevAddEntryToCartFixedProfit(mode);

    if ((mode === 'sale' || mode === 'saleReturn') && carts[mode] && carts[mode].length > 0) {
        const lastIdx = carts[mode].length - 1;
        const addedItem = carts[mode][lastIdx];
        addedItem.costPrice = frozenCost;
        addedItem.itemProfit = addedItem.netTotal - (addedItem.qty * frozenCost);
        syncCurrentInvoiceToSystem(mode);
    }
};

// تحديث حساب ربح البند عند تعديل الكمية أو السعر في المبيعات أو مرتجع المبيعات
const _prevEditCartItemFixedProfit = editCartItem;
editCartItem = function(mode, index) {
    _prevEditCartItemFixedProfit(mode, index);
    if ((mode === 'sale' || mode === 'saleReturn') && carts[mode] && carts[mode][index]) {
        const it = carts[mode][index];
        const unitCost = parseFloat(it.costPrice) || 0;
        it.itemProfit = it.netTotal - (it.qty * unitCost);
        syncCurrentInvoiceToSystem(mode);
    }
};

// 2. تثبيت التكلفة القديمة لأي فواتير سابقة لم يكن محفوظاً بها تكلفة ثابتة حتى لا تتغير مستقبلاً
(function freezeLegacySalesCosts() {
    let updated = false;
    (invoices || []).forEach(inv => {
        if (inv.type === 'مبيعات' || inv.type === 'مرتجع مبيعات') {
            (inv.items || []).forEach(it => {
                if (it.costPrice === undefined || it.itemProfit === undefined) {
                    const prod = products.find(p => String(p.code).trim() === String(it.code).trim());
                    const cost = it.costPrice !== undefined ? (parseFloat(it.costPrice) || 0) : getProductAvgCost(prod);
                    it.costPrice = cost;
                    it.itemProfit = (parseFloat(it.netTotal) || 0) - ((parseFloat(it.qty) || 0) * cost);
                    updated = true;
                }
            });
        }
    });
    if (updated) {
        localStorage.setItem('erp_invoices', JSON.stringify(invoices));
    }
})();

// 3. إعادة تعريف دالة الحسابات المالية بالقواعد الصارمة المطلوبة
calculateFinancialSummary = function() {
    recalculateTreasuryFromTransactions();
    const totalCash = (treasury.cash || 0) + (treasury.vodafone || 0) + (treasury.instapay || 0);

    let grossSales = 0;
    let saleReturnsTotal = 0;
    let salesGrossProfit = 0;

    (invoices || []).forEach(inv => {
        if (inv.type === 'مبيعات') {
            grossSales += (parseFloat(inv.total) || 0);

            // جمع ربح كل بند بتكلفته الثابتة المحفوظة لحظة البيع
            let invItemsProfit = 0;
            (inv.items || []).forEach(it => {
                const unitCost = parseFloat(it.costPrice) || 0;
                const lineProfit = it.itemProfit !== undefined
                    ? (parseFloat(it.itemProfit) || 0)
                    : ((parseFloat(it.netTotal) || 0) - ((parseFloat(it.qty) || 0) * unitCost));
                invItemsProfit += lineProfit;
            });

            // خصم أي خصم إضافي على إجمالي الفاتورة (نقدي ج.م + نسبة %) من ربح الفاتورة
            const extraInvDiscount = (parseFloat(inv.invDiscCash) || 0) + (parseFloat(inv.invDiscPctValue) || 0);
            salesGrossProfit += (invItemsProfit - extraInvDiscount);

        } else if (inv.type === 'مرتجع مبيعات') {
            saleReturnsTotal += (parseFloat(inv.total) || 0);

            // خصم ربح القطع المرتجعة بنفس تكلفتها وقت البيع
            let retItemsProfit = 0;
            (inv.items || []).forEach(it => {
                const unitCost = parseFloat(it.costPrice) || 0;
                const lineProfit = it.itemProfit !== undefined
                    ? (parseFloat(it.itemProfit) || 0)
                    : ((parseFloat(it.netTotal) || 0) - ((parseFloat(it.qty) || 0) * unitCost));
                retItemsProfit += lineProfit;
            });

            const extraRetDiscount = (parseFloat(inv.invDiscCash) || 0) + (parseFloat(inv.invDiscPctValue) || 0);
            salesGrossProfit -= (retItemsProfit - extraRetDiscount);
        }
    });

    const netSales = grossSales - saleReturnsTotal;

    // المصروفات التشغيلية فقط (مصروفات الخزينة + الرواتب + الإهلاك/التالف)
    // بدون المشتريات أو بضاعة أول المدة أو الإيداعات أو المسحوبات الشخصية
    let operatingExpenses = 0;
    (treasury.transactions || []).forEach(t => {
        if (t.type === 'مصروفات' || t.type === 'صرف راتب') {
            operatingExpenses += (parseFloat(t.amount) || 0);
        }
    });

    const wasteLoss = (wasteRecords || []).reduce((sum, w) => sum + (parseFloat(w.totalLoss) || 0), 0);
    const totalExpenses = operatingExpenses + wasteLoss;

    // المعادلة الوحيدة لصافي الربح الفعلي = (ربح المبيعات - المصروفات التشغيلية فقط)
    const actualNetProfit = salesGrossProfit - totalExpenses;

    return {
        totalCash,
        netSales,
        totalExpenses,
        salesGrossProfit,
        actualNetProfit
    };
};

renderAll();

/////////////////////////////////////////////////////دى بتخلى المشتريات تسمع فى النقديه

// --- خصم المشتريات المدفوعة من إجمالي النقدية (الدرج / فودافون / إنستا) دون التأثير على الأرباح ---
recalculateTreasuryFromTransactions = function() {
    let cash = 0;
    let vodafone = 0;
    let instapay = 0;

    // الحركات التي تزيد النقدية
    const inflowTypes = ['وارد مبيعات', 'إيداع', 'تحصيل آجل', 'مرتجع مشتريات'];
    // الحركات التي تخصم من النقدية (بما فيها صرف المشتريات)
    const outflowTypes = ['صرف مشتريات', 'مرتجع مبيعات', 'مصروفات', 'صرف', 'سداد آجل', 'سلفة عامل', 'صرف راتب'];

    (treasury.transactions || []).forEach(t => {
        const amt = parseFloat(t.amount) || 0;
        let delta = 0;
        if (inflowTypes.includes(t.type)) delta = amt;
        else if (outflowTypes.includes(t.type)) delta = -amt;

        if (t.method === 'cash') cash += delta;
        else if (t.method === 'vodafone') vodafone += delta;
        else if (t.method === 'instapay') instapay += delta;
    });

    treasury.cash = cash < 0.005 ? 0 : cash;
    treasury.vodafone = vodafone < 0.005 ? 0 : vodafone;
    treasury.instapay = instapay < 0.005 ? 0 : instapay;
};

saveAll();

// --- تفعيل خصم المشتريات من إجمالي النقدية بدقة (مع التصفير التلقائي فقط عند خلو الجدول) ---
recalculateTreasuryFromTransactions = function() {
    let cash = 0;
    let vodafone = 0;
    let instapay = 0;

    if (!treasury.transactions || treasury.transactions.length === 0) {
        treasury.cash = 0;
        treasury.vodafone = 0;
        treasury.instapay = 0;
        return;
    }

    const inflowTypes = ['وارد مبيعات', 'إيداع', 'تحصيل آجل', 'مرتجع مشتريات'];
    const outflowTypes = ['صرف مشتريات', 'مرتجع مبيعات', 'مصروفات', 'صرف', 'سداد آجل', 'سلفة عامل', 'صرف راتب'];

    treasury.transactions.forEach(t => {
        const amt = parseFloat(t.amount) || 0;
        let delta = 0;
        if (inflowTypes.includes(t.type)) delta = amt;
        else if (outflowTypes.includes(t.type)) delta = -amt;

        if (t.method === 'cash') cash += delta;
        else if (t.method === 'vodafone') vodafone += delta;
        else if (t.method === 'instapay') instapay += delta;
    });

    treasury.cash = Math.abs(cash) < 0.005 ? 0 : cash;
    treasury.vodafone = Math.abs(vodafone) < 0.005 ? 0 : vodafone;
    treasury.instapay = Math.abs(instapay) < 0.005 ? 0 : instapay;
};

saveAll();


// --- إصلاح طباعة الباركود لإظهار خطوط الباركود ورقم الكود بوضوح تام في كل استيكر ---
printProductBarcode = function(code, name, defaultQty) {
    const cleanCode = String(code || '').trim();
    const cleanName = String(name || '').trim();
    if (!cleanCode) return alert('⚠️ لا يوجد كود لهذا الصنف!');

    const copiesInput = prompt(`أدخل عدد استيكرات الباركود المطلوب طباعتها للصنف (${cleanName}):`, defaultQty > 0 ? defaultQty : 1);
    if (copiesInput === null) return;
    const copies = Math.min(500, Math.max(1, parseInt(copiesInput) || 1));

    // رسم الباركود في SVG مؤقت على الشاشة لضمان توليده بالكامل قبل النسخ
    let barcodeInnerSvg = '';
    if (typeof JsBarcode === 'function') {
        try {
            const tempSvg = document.createElementNS('http://w3.org', 'svg');
            JsBarcode(tempSvg, cleanCode, {
                format: 'CODE128',
                width: 1.5,
                height: 28,
                displayValue: false,
                margin: 0
            });
            barcodeInnerSvg = tempSvg.outerHTML;
        } catch (e) {
            console.error(e);
        }
    }

    let stickersHtml = '';
    for (let i = 0; i < copies; i++) {
        stickersHtml += `
            <div style="display:inline-block; width:50mm; height:30mm; border:1px dashed #999; margin:2mm; padding:2mm; text-align:center; vertical-align:top; page-break-inside:avoid; font-family:Tahoma, Arial, sans-serif; box-sizing:border-box;">
                <div style="font-size:9px; font-weight:bold; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${COMPANY_INFO.name}</div>
                <div style="font-size:10px; font-weight:bold; margin:1px 0 2px 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${cleanName}</div>
                <div style="display:flex; justify-content:center; align-items:center; overflow:hidden;">${barcodeInnerSvg}</div>
                <div style="font-size:11px; font-weight:bold; letter-spacing:1.5px; margin-top:1px; color:#000;">${cleanCode}</div>
            </div>
        `;
    }

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `<div style="text-align:center; direction:rtl;">${stickersHtml}</div>`;

    setTimeout(() => window.print(), 100);
};
// --- إصلاح ظهور وتشغيل زرار الباركود وزرار الحذف في جدول المشتريات ---
function printPurchaseRowBarcode(index) {
    const item = (carts.purchase || [])[index];
    if (!item) return;
    printProductBarcode(item.code, item.name, item.qty);
}

renderCart = function(mode) {
    if (mode !== 'purchase') {
        const tbody = document.getElementById(`${mode}ItemsBody`);
        if (!tbody) return;
        tbody.innerHTML = (carts[mode] || []).map((item, index) => `
            <tr>
                <td>${item.code}</td>
                <td><strong>${item.name}</strong></td>
                <td>${item.qty}</td>
                <td>${item.price.toFixed(2)}</td>
                <td>${item.discount.toFixed(2)}</td>
                <td><strong>${item.netTotal.toFixed(2)}</strong></td>
                <td><button class="btn-primary" style="padding:4px 8px;" onclick="editCartItem('${mode}', ${index})"><i class="bi bi-pencil-square"></i></button></td>
                <td><button class="btn-clear" style="padding:4px 8px;" onclick="removeCartItem('${mode}', ${index})"><i class="bi bi-trash"></i></button></td>
            </tr>
        `).join('');
        updateFooterTotals();
        return;
    }

    const tbody = document.getElementById('purchaseItemsBody');
    if (!tbody) return;
    tbody.innerHTML = (carts.purchase || []).map((item, index) => {
        const prod = products.find(p => String(p.code).trim() === String(item.code).trim());
        const itemAvg = item.avgCost !== undefined ? item.avgCost : (prod ? getProductAvgCost(prod) : item.buyPrice);
        return `
            <tr>
                <td>${item.code}</td>
                <td><strong>${item.name}</strong></td>
                <td>${item.qty}</td>
                <td>${item.buyPrice.toFixed(2)}</td>
                <td style="color:#0369a1; font-weight:bold;">${itemAvg.toFixed(2)}</td>
                <td>${(item.wholesalePrice || item.sellPrice).toFixed(2)}</td>
                <td>${item.sellPrice.toFixed(2)}</td>
                <td>${item.discount.toFixed(2)}</td>
                <td><strong>${item.netTotal.toFixed(2)}</strong></td>
                <td><button class="btn-primary" style="padding:4px 8px;" onclick="editCartItem('purchase', ${index})"><i class="bi bi-pencil-square"></i></button></td>
                <td><button class="btn-save" style="padding:4px 8px;" title="طباعة باركود" onclick="printPurchaseRowBarcode(${index})"><i class="bi bi-upc-scan"></i></button></td>
                <td><button class="btn-clear" style="padding:4px 8px;" onclick="removeCartItem('purchase', ${index})"><i class="bi bi-trash"></i></button></td>
            </tr>
        `;
    }).join('');
    updateFooterTotals();
};

renderCart('purchase');
// //////////////////////////////////////////////////////////////////
// --- مولد باركود حقيقي (Code 128B) مدمج بالكامل بدون أي مكتبات خارجية أو إنترنت ---
function generateCode128Svg(text) {
    const CODE128_PATTERNS = [
        "11011001100","11001101100","11001100110","10010011000","10010001100","10001001100","10011001000","10011000100","10001100100","11001001000",
        "11001000100","11000100100","10110011100","10011011100","10011001110","10111001100","10011101100","10011100110","11001110010","11001011100",
        "11001001110","11011100100","11001110100","11101101110","11101001100","11100101100","11100100110","11101100100","11100110100","11100110010",
        "11011011000","11011000110","11000110110","10100011000","10001011000","10001000110","10110001000","10001101000","10001100010","11010001000",
        "11000101000","11000100010","10110111000","10110001110","10001101110","10111011000","10111000110","10001110110","11101110110","11010001110",
        "11000101110","11011101000","11011100010","11011101110","11101011000","11101000110","11100010110","11101101000","11101100010","11100011010",
        "11101111010","11001000010","11110001010","10100110000","10100001100","10010110000","10010000110","10000101100","10000100110","10110010000",
        "10110000100","10011010000","10011000010","10000110100","10000110010","11000010010","11001010000","11110111010","11000010100","10001111010",
        "10100111100","10010111100","10010011110","10111100100","10011110100","10011110010","11110100100","11110010100","11110010010","11011011110",
        "11011110110","11110110110","10101111000","10100011110","10001011110","10111101000","10111100010","11110101000","11110100010","10111011110",
        "10111101110","11101011110","11110101110","11010000100","11010010000","11010011100","1100011101011"
    ];

    const str = String(text || '').trim();
    if (!str) return '';

  let codes = new Array(1);
codes[0] = 104;

    let checksum = 104;

    for (let i = 0; i < str.length; i++) {
        let charCode = str.charCodeAt(i);
        let val = (charCode >= 32 && charCode <= 126) ? (charCode - 32) : 16;
        codes.push(val);
        checksum += val * (i + 1);
    }

    codes.push(checksum % 103);
    codes.push(106); // Stop pattern

    const binary = codes.map(c => CODE128_PATTERNS[c] || '').join('');
    const barWidth = 1.4;
    const height = 28;
    const totalWidth = binary.length * barWidth;

    let rects = '';
    for (let i = 0; i < binary.length; i++) {
        if (binary[i] === '1') {
            rects += `<rect x="${(i * barWidth).toFixed(2)}" y="0" width="${barWidth}" height="${height}" fill="#000"/>`;
        }
    }

    return `<svg xmlns="http://w3.org" width="${totalWidth.toFixed(0)}" height="${height}" viewBox="0 0 ${totalWidth.toFixed(2)} ${height}">${rects}</svg>`;
}

printProductBarcode = function(code, name, defaultQty) {
    const cleanCode = String(code || '').trim();
    const cleanName = String(name || '').trim();
    if (!cleanCode) return alert('⚠️ لا يوجد كود لهذا الصنف!');

    const copiesInput = prompt(`أدخل عدد استيكرات الباركود المطلوب طباعتها للصنف (${cleanName}):`, defaultQty > 0 ? defaultQty : 1);
    if (copiesInput === null) return;
    const copies = Math.min(500, Math.max(1, parseInt(copiesInput) || 1));

    const barcodeSvg = generateCode128Svg(cleanCode);

    let stickersHtml = '';
    for (let i = 0; i < copies; i++) {
        stickersHtml += `
            <div style="display:inline-block; width:50mm; height:30mm; border:1px dashed #999; margin:2mm; padding:2mm; text-align:center; vertical-align:top; page-break-inside:avoid; font-family:Tahoma, Arial, sans-serif; box-sizing:border-box;">
                <div style="font-size:9px; font-weight:bold; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${COMPANY_INFO.name}</div>
                <div style="font-size:10px; font-weight:bold; margin:1px 0 2px 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${cleanName}</div>
                <div style="display:flex; justify-content:center; align-items:center; overflow:hidden;">${barcodeSvg}</div>
                <div style="font-size:11px; font-weight:bold; letter-spacing:1.5px; margin-top:1px; color:#000;">${cleanCode}</div>
            </div>
        `;
    }

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `<div style="text-align:center; direction:rtl;">${stickersHtml}</div>`;

    setTimeout(() => window.print(), 100);
};
// //////////////////////////////////////

// --- تفعيل (خصم / تنزيل من الفاتورة) و (إضافة / سلفة على الحساب) في العملاء والموردين ---
function adjustPartyBalance(id, action) {
    const party = parties.find(p => p.id === id);
    if (!party) return;

    const isCustomer = party.type === 'customer';
    const title = action === 'deduct'
        ? (isCustomer ? `خصم وتنزيل مبلغ من حساب العميل (${party.name})` : `خصم وتنزيل مبلغ من حساب المورد (${party.name})`)
        : (isCustomer ? `إضافة / سلفة مبلغ على حساب العميل (${party.name})` : `إضافة مبلغ مستحق للمورد (${party.name})`);

    const amount = parseFloat(prompt(`${title}\nالرصيد الحالي: ${party.balance.toFixed(2)} ج.م\n\nأدخل المبلغ:`)) || 0;
    if (amount <= 0) return;

    let payMethod = null;
    if (action === 'add') {
        const methodChoice = prompt(
            'هل تم صرف/استلام المبلغ من الخزينة؟\n' +
            '0 = تسجيل على الحساب فقط (بدون خزينة)\n' +
            '1 = كاش (درج النقدية)\n' +
            '2 = فودافون كاش\n' +
            '3 = إنستا باي',
            '0'
        );
        if (methodChoice === null) return;
        const methodMap = { '1': 'cash', '2': 'vodafone', '3': 'instapay' };
        payMethod = methodMap[methodChoice.trim()] || null;
    }

    const defaultNote = action === 'deduct' ? 'خصم وتنزيل من الحساب' : 'سلفة / مبلغ مضاف على الحساب';
    const noteInput = prompt('اكتب بيان / سبب الحركة:', defaultNote);
    if (noteInput === null) return;
    const noteText = noteInput.trim() || defaultNote;
    const date = new Date().toLocaleDateString('ar-EG');

    if (!party.payments) party.payments = [];

    if (action === 'deduct') {
        party.balance = (parseFloat(party.balance) || 0) - amount;
        party.payments.unshift({
            date,
            method: 'خصم وتنزيل',
            amount: amount,
            entryType: 'discount',
            note: noteText
        });
    } else {
        party.balance = (parseFloat(party.balance) || 0) + amount;
        party.payments.unshift({
            date,
            method: payMethod || 'إضافة / سلفة',
            amount: amount,
            entryType: 'addition',
            note: noteText
        });

        if (payMethod) {
            if (isCustomer) {
                treasury.transactions.unshift({
                    date,
                    type: 'صرف',
                    method: payMethod,
                    amount,
                    note: `${noteText} - للعميل: ${party.name}`
                });
            } else {
                treasury.transactions.unshift({
                    date,
                    type: 'إيداع',
                    method: payMethod,
                    amount,
                    note: `${noteText} - من المورد: ${party.name}`
                });
            }
        }
    }

    saveAll();
    alert(`✅ تم تحديث حساب "${party.name}" بنجاح!\nالرصيد المتبقي الآن: ${party.balance.toFixed(2)} ج.م`);
}
filterPartyStatementByPage = function() {
    const party = parties.find(p => p.id === currentModalPartyId);
    if (!party) return;

    const pageSearch = document.getElementById('modalPageSearch') ? document.getElementById('modalPageSearch').value.trim() : '';
    const itemSearch = document.getElementById('modalItemSearch') ? document.getElementById('modalItemSearch').value.trim().toLowerCase() : '';

    let partyInvoices = invoices.filter(inv => inv.partyName === party.name && inv.partyType === party.type);

    if (pageSearch) {
        partyInvoices = partyInvoices.filter(inv => String(inv.ledger).trim() === pageSearch);
    }

    const methodNames = { cash: 'كاش', vodafone: 'فودافون كاش', instapay: 'إنستا باي', credit: 'آجل' };

    let totalMainDeals = 0;
    let totalReturns = 0;
    let totalPaid = 0;

    partyInvoices.forEach(inv => {
        if (itemSearch) {
            const matchingItemsSum = inv.items
                .filter(it => String(it.name).toLowerCase().includes(itemSearch) || String(it.code).toLowerCase().includes(itemSearch))
                .reduce((s, it) => s + it.netTotal, 0);
            if (inv.type === 'مبيعات' || inv.type === 'مشتريات') totalMainDeals += matchingItemsSum;
            else totalReturns += matchingItemsSum;
        } else {
            if (inv.type === 'مبيعات' || inv.type === 'مشتريات') totalMainDeals += inv.total;
            else totalReturns += inv.total;
            totalPaid += inv.paid;
        }
    });

    if (!pageSearch && !itemSearch && party.payments) {
        party.payments.forEach(pay => {
            const val = Math.abs(parseFloat(pay.amount) || 0);
            if (pay.entryType === 'discount') {
                totalMainDeals -= val;
            } else if (pay.entryType === 'addition' || pay.isAddition) {
                totalMainDeals += val;
            } else {
                totalPaid += val;
            }
        });
    }

    document.getElementById('modalPartyTitle').innerText = `كشف حساب ${party.type === 'customer' ? 'العميل' : 'المورد'}: ${party.name}`;
    document.getElementById('modalPartyPhone').innerText = `رقم الهاتف: ${party.phone || '-'}`;

    const mainLabel = party.type === 'customer' ? 'صافي المبيعات والسُلف (بعد الخصم)' : 'صافي المشتريات والإضافات (بعد الخصم)';
    document.getElementById('modalPartySummary').innerHTML = `
        <span style="color:#1e3a8a;">${mainLabel}: ${totalMainDeals.toFixed(2)} ج.م</span>
        <span style="color:#ea580c;">إجمالي المرتجعات: ${totalReturns.toFixed(2)} ج.م</span>
        <span style="color:#16a34a;">إجمالي المسدد: ${totalPaid.toFixed(2)} ج.م</span>
        <span style="color:#dc2626;">الرصيد المتبقي: ${party.balance.toFixed(2)} ج.م</span>
    `;

    const itemsSectionTitle = party.type === 'supplier' ? 'البنود والأصناف المشتراة من هذا المورد:' : 'البنود والأصناف المباعة لهذا العميل:';
    let html = `<h4><i class="bi bi-box-seam"></i> ${itemsSectionTitle} ${pageSearch ? `(فاتورة رقم ${pageSearch})` : ''} ${itemSearch ? `(صنف: ${itemSearch})` : ''}</h4>`;

    let allItemsRows = '';
    partyInvoices.forEach(inv => {
        inv.items.forEach(item => {
            if (itemSearch && !String(item.name).toLowerCase().includes(itemSearch) && !String(item.code).toLowerCase().includes(itemSearch)) {
                return;
            }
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
        html += '<p style="color:#64748b; margin-bottom:15px;">لا توجد بنود مسجلة مطابقة للبحث.</p>';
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

    const filteredInvoicesForSummary = itemSearch
        ? partyInvoices.filter(inv => inv.items.some(it => String(it.name).toLowerCase().includes(itemSearch) || String(it.code).toLowerCase().includes(itemSearch)))
        : partyInvoices;

    html += `<h4><i class="bi bi-receipt"></i> ملخص الفواتير:</h4>`;
    if (!filteredInvoicesForSummary.length) {
        html += '<p style="color:#64748b; margin-bottom:15px;">لا توجد فواتير مطابقة لهذا البحث.</p>';
    } else {
        html += `<table style="margin-bottom:18px;">
            <thead>
                <tr><th>النوع</th><th>رقم الفاتورة</th><th>التاريخ</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th></tr>
            </thead><tbody>`;
        filteredInvoicesForSummary.forEach(inv => {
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

    if (!pageSearch && !itemSearch && party.payments && party.payments.length) {
        html += '<h4><i class="bi bi-cash-coin"></i> سجل الدفعات والخصومات والسُلف:</h4><table><thead><tr><th>التاريخ</th><th>النوع</th><th>المبلغ</th><th>البيان</th></tr></thead><tbody>';
        party.payments.forEach(pay => {
            const absAmt = Math.abs(parseFloat(pay.amount) || 0);
            const isAdd = pay.entryType === 'addition' || pay.isAddition;
            const isDisc = pay.entryType === 'discount';
            const badgeColor = isAdd ? '#dc2626' : (isDisc ? '#ea580c' : '#16a34a');
            const prefix = isAdd ? '+ ' : '- ';
            html += `<tr>
                <td>${pay.date}</td>
                <td>${methodNames[pay.method] || pay.method}</td>
                <td style="color:${badgeColor}; font-weight:bold;">${prefix}${absAmt.toFixed(2)} ج.م</td>
                <td>${pay.note || '-'}</td>
            </tr>`;
        });
        html += '</tbody></table>';
    }

    document.getElementById('modalPartyDetails').innerHTML = html;
};
const _prevRenderAllPartyButtons = renderAll;
renderAll = function() {
    _prevRenderAllPartyButtons();

    const customers = parties.filter(p => p.type === 'customer');
    const custBody = document.getElementById('customersBody');
    if (custBody) {
        custBody.innerHTML = customers.map(p => `
            <tr>
                <td><strong>${p.name}</strong></td>
                <td>${p.phone}</td>
                <td><strong>${p.balance.toFixed(2)}</strong></td>
                <td><button class="btn-save" style="padding:6px 10px;font-size:0.85rem;" onclick="showPartyDetails(${p.id})"><i class="bi bi-folder2-open"></i> فتح الحساب</button></td>
                <td>
                    <div style="display:flex; gap:5px; justify-content:center; flex-wrap:wrap;">
                        <button class="btn-primary" style="padding:5px 8px; font-size:0.8rem;" onclick="settleParty(${p.id})">تحصيل</button>
                        <button class="btn-save" style="padding:5px 8px; font-size:0.8rem; background:#ea580c;" onclick="adjustPartyBalance(${p.id}, 'deduct')">- خصم</button>
                        <button class="btn-primary" style="padding:5px 8px; font-size:0.8rem; background:#1e3a8a;" onclick="adjustPartyBalance(${p.id}, 'add')">+ سلفة / إضافة</button>
                    </div>
                </td>
                <td><button class="btn-primary" style="background:#0284c7; padding:5px 9px; font-size:0.82rem;" onclick="editParty(${p.id})"><i class="bi bi-pencil-square"></i> تعديل</button></td>
                <td><button class="btn-clear" style="padding:5px 9px; font-size:0.82rem;" onclick="deleteParty(${p.id})"><i class="bi bi-trash"></i> حذف</button></td>
            </tr>`
        ).join('');
    }

    const suppliers = parties.filter(p => p.type === 'supplier');
    const suppBody = document.getElementById('suppliersBody');
    if (suppBody) {
        suppBody.innerHTML = suppliers.map(p => `
            <tr>
                <td><strong>${p.name}</strong></td>
                <td>${p.phone}</td>
                <td><strong>${p.balance.toFixed(2)}</strong></td>
                <td><button class="btn-save" style="padding:6px 10px;font-size:0.85rem;" onclick="showPartyDetails(${p.id})"><i class="bi bi-folder2-open"></i> فتح الحساب</button></td>
                <td>
                    <div style="display:flex; gap:5px; justify-content:center; flex-wrap:wrap;">
                        <button class="btn-primary" style="padding:5px 8px; font-size:0.8rem;" onclick="settleParty(${p.id})">سداد</button>
                        <button class="btn-save" style="padding:5px 8px; font-size:0.8rem; background:#ea580c;" onclick="adjustPartyBalance(${p.id}, 'deduct')">- خصم</button>
                        <button class="btn-primary" style="padding:5px 8px; font-size:0.8rem; background:#1e3a8a;" onclick="adjustPartyBalance(${p.id}, 'add')">+ إضافة مبلغ</button>
                    </div>
                </td>
                <td><button class="btn-primary" style="background:#0284c7; padding:5px 9px; font-size:0.82rem;" onclick="editParty(${p.id})"><i class="bi bi-pencil-square"></i> تعديل</button></td>
                <td><button class="btn-clear" style="padding:5px 9px; font-size:0.82rem;" onclick="deleteParty(${p.id})"><i class="bi bi-trash"></i> حذف</button></td>
            </tr>`
        ).join('');
    }
};

renderAll();


// --- إصلاح الطباعة (منع الورقة الفاضية + تكبير الفاتورة + ضبط استيكر طابعة الباركود) ---

// 1. حقن ستايل طباعة نظيف يمنع الورقة الفاضية تماماً
(function installPrecisionPrintStyles() {
    const oldStyle = document.getElementById('precisionPrintStyle');
    if (oldStyle) oldStyle.remove();

    const style = document.createElement('style');
    style.id = 'precisionPrintStyle';
    style.innerHTML = `
        @media screen {
            #printArea {
                display: none !important;
            }
        }
        @media print {
            html, body {
                margin: 0 !important;
                padding: 0 !important;
                background: #fff !important;
                height: auto !important;
                overflow: visible !important;
            }
            body > *:not(#printArea) {
                display: none !important;
            }
            #printArea {
                display: block !important;
                position: static !important;
                width: 100% !important;
                margin: 0 !important;
                padding: 0 !important;
                direction: rtl !important;
                visibility: visible !important;
            }
            #printArea * {
                visibility: visible !important;
            }
        }
    `;
    document.head.appendChild(style);
})();

// دالة لتحديد مقاس الورقة (@page) حسب نوع الطباعة (فاتورة عادية أو استيكر باركود)
function setDynamicPageRule(cssRule) {
    let pageStyle = document.getElementById('dynamicPrintPageRule');
    if (!pageStyle) {
        pageStyle = document.createElement('style');
        pageStyle.id = 'dynamicPrintPageRule';
        document.head.appendChild(pageStyle);
    }
    pageStyle.innerHTML = `@media print { ${cssRule} }`;
}

// 2. تكبير طباعة الفاتورة ووضع الإجمالي في الآخر بخط كبير وواضح
printCurrentInvoice = function() {
    const mode = tabToMode[currentTab];
    if (!mode) return alert('⚠️ افتح تبويب فاتورة للطباعة!');
    const items = carts[mode] || [];
    if (!items.length) return alert('⚠️ الفاتورة فارغة!');

    // ضبط مقاس الورقة لطباعة الفاتورة العادية
    setDynamicPageRule(`
        @page { size: auto; margin: 10mm; }
    `);

    const titleMap = {
        sale: 'فاتورة مبيعات',
        purchase: 'فاتورة مشتريات',
        saleReturn: 'إشعار مرتجع مبيعات',
        purchaseReturn: 'إشعار مرتجع مشتريات'
    };
    const partyName = document.getElementById(`${mode}Party`).value.trim() || 'نقدي';
    const ledger = document.getElementById(`${mode}Ledger`).value.trim() || '1';
    const paySelect = document.getElementById(`${mode}Payment`);
    const paymentText = paySelect.options[paySelect.selectedIndex].text;

    const { itemsSubtotal, invDiscCash, invDiscPct, invDiscPctValue, finalNetTotal } = getInvoiceDiscountDetails(mode);

    const rowsHtml = items.map((i, idx) => {
        const price = mode === 'purchase' ? i.buyPrice : i.price;
        return `<tr>
            <td style="border:1.5px solid #000; padding:10px 6px; font-size:16px;">${idx + 1}</td>
            <td style="border:1.5px solid #000; padding:10px 8px; font-size:17px; font-weight:bold; text-align:right;">${i.name}</td>
            <td style="border:1.5px solid #000; padding:10px 6px; font-size:17px; font-weight:bold;">${i.qty}</td>
            <td style="border:1.5px solid #000; padding:10px 6px; font-size:16px;">${price.toFixed(2)}</td>
            <td style="border:1.5px solid #000; padding:10px 6px; font-size:16px;">${(i.discount || 0).toFixed(2)}</td>
            <td style="border:1.5px solid #000; padding:10px 6px; font-size:17px; font-weight:bold;">${i.netTotal.toFixed(2)}</td>
        </tr>`;
    }).join('');

    let totalsBlockHtml = `
        <div style="margin-top: 18px; border: 2px solid #000; border-radius: 8px; padding: 14px 18px; background: #f8fafc; page-break-inside: avoid;">
    `;

    if (invDiscCash > 0 || invDiscPct > 0) {
        totalsBlockHtml += `
            <div style="display:flex; justify-content:space-between; font-size:17px; margin-bottom:6px;">
                <span>إجمالي الأصناف:</span>
                <strong>${itemsSubtotal.toFixed(2)} ج.م</strong>
            </div>
        `;
        if (invDiscCash > 0) {
            totalsBlockHtml += `
                <div style="display:flex; justify-content:space-between; font-size:17px; margin-bottom:6px; color:#b91c1c;">
                    <span>خصم إضافي نقدي:</span>
                    <strong>-${invDiscCash.toFixed(2)} ج.م</strong>
                </div>
            `;
        }
        if (invDiscPct > 0) {
            totalsBlockHtml += `
                <div style="display:flex; justify-content:space-between; font-size:17px; margin-bottom:8px; color:#b91c1c;">
                    <span>خصم إضافي نسبة (${invDiscPct}%):</span>
                    <strong>-${invDiscPctValue.toFixed(2)} ج.م</strong>
                </div>
            `;
        }
        totalsBlockHtml += `<hr style="border:none; border-top:1.5px solid #000; margin:8px 0;">`;
    }

    totalsBlockHtml += `
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:22px; font-weight:900;">
                <span>الإجمالي الصافي النهائي:</span>
                <span>${finalNetTotal.toFixed(2)} ج.م</span>
            </div>
        </div>
    `;

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `
        <div style="width:100%; font-family:Tahoma, Arial, sans-serif; color:#000; padding: 4mm;">
            <div style="text-align:center; border-bottom: 2.5px solid #000; padding-bottom: 10px; margin-bottom: 14px;">
                <h1 style="margin:0; font-size: 26px; font-weight: 900;">${COMPANY_INFO.name}</h1>
                <p style="margin:5px 0 0 0; font-size: 16px;">إدارة: <strong>${COMPANY_INFO.owner}</strong> | تليفون: <strong>${COMPANY_INFO.phone}</strong></p>
            </div>

            <div style="text-align:center; margin-bottom:14px;">
                <h2 style="margin:0 0 8px 0; font-size:22px; text-decoration:underline;">${titleMap[mode]}</h2>
                <div style="display:flex; justify-content:space-between; flex-wrap:wrap; font-size:16px; background:#f1f5f9; padding:8px 12px; border:1px solid #000; border-radius:6px;">
                    <span>رقم الفاتورة: <strong>${ledger}</strong></span>
                    <span>الطرف: <strong>${partyName}</strong></span>
                    <span>الدفع: <strong>${paymentText}</strong></span>
                    <span>التاريخ: <strong>${new Date().toLocaleDateString('ar-EG')}</strong></span>
                </div>
            </div>

            <table style="width:100%; border-collapse:collapse; text-align:center;">
                <thead>
                    <tr style="background:#e2e8f0;">
                        <th style="border:1.5px solid #000; padding:10px 6px; font-size:16px; width:40px;">م</th>
                        <th style="border:1.5px solid #000; padding:10px 8px; font-size:17px;">الصنف</th>
                        <th style="border:1.5px solid #000; padding:10px 6px; font-size:16px;">الكمية</th>
                        <th style="border:1.5px solid #000; padding:10px 6px; font-size:16px;">السعر</th>
                        <th style="border:1.5px solid #000; padding:10px 6px; font-size:16px;">الخصم</th>
                        <th style="border:1.5px solid #000; padding:10px 6px; font-size:17px;">الصافي</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>

            ${totalsBlockHtml}
        </div>
    `;

    setTimeout(() => window.print(), 100);
};

// 3. طباعة الباركود بمقاس استيكر طابعة الباركود الحرارية (50mm × 30mm - استيكر لكل ملصق)
printProductBarcode = function(code, name, defaultQty) {
    const cleanCode = String(code || '').trim();
    const cleanName = String(name || '').trim();
    if (!cleanCode) return alert('⚠️ لا يوجد كود لهذا الصنف!');

    const copiesInput = prompt(`أدخل عدد استيكرات الباركود المطلوب طباعتها للصنف (${cleanName}):`, defaultQty > 0 ? defaultQty : 1);
    if (copiesInput === null) return;
    const copies = Math.min(500, Math.max(1, parseInt(copiesInput) || 1));

    // ضبط مقاس الصفحة لطابعة استيكرات الباركود (50mm عرض × 30mm ارتفاع بدون هوامش)
    setDynamicPageRule(`
        @page { size: 50mm 30mm; margin: 0 !important; }
    `);

    const barcodeSvg = generateCode128Svg(cleanCode);

    let stickersHtml = '';
    for (let i = 0; i < copies; i++) {
        stickersHtml += `
            <div style="width:50mm; height:30mm; padding:1.5mm 2mm; text-align:center; box-sizing:border-box; display:flex; flex-direction:column; justify-content:center; align-items:center; page-break-after:always; break-after:page; overflow:hidden; font-family:Tahoma, Arial, sans-serif; color:#000;">
                <div style="font-size:8.5px; font-weight:bold; width:100%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.2;">${COMPANY_INFO.name}</div>
                <div style="font-size:10px; font-weight:bold; width:100%; margin:1px 0 2px 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.2;">${cleanName}</div>
                <div style="max-width:46mm; overflow:hidden; display:flex; justify-content:center; align-items:center;">${barcodeSvg}</div>
                <div style="font-size:11px; font-weight:900; letter-spacing:1.5px; margin-top:1px; line-height:1.1;">${cleanCode}</div>
            </div>
        `;
    }

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `<div style="margin:0; padding:0; direction:rtl;">${stickersHtml}</div>`;

    setTimeout(() => window.print(), 100);
};
// --- طباعة استيكر الباركود مباشرة على Xprinter وأي طابعة باركود بدون خطوات إضافية ---
printProductBarcode = function(code, name, defaultQty) {
    const cleanCode = String(code || '').trim();
    const cleanName = String(name || '').trim();
    if (!cleanCode) return alert('⚠️ لا يوجد كود لهذا الصنف!');

    const copiesInput = prompt(
        `عدد استيكرات الباركود للصنف (${cleanName}):`,
        defaultQty > 0 ? defaultQty : 1
    );
    if (copiesInput === null) return;
    const copies = Math.min(500, Math.max(1, parseInt(copiesInput) || 1));

    // مقاس الاستيكر القياسي لـ Xprinter وطابعات الباركود الحرارية
    setDynamicPageRule(`@page { size: 50mm 30mm; margin: 0 !important; }`);

    let barcodeSvg = generateCode128Svg(cleanCode);
    barcodeSvg = barcodeSvg.replace('<svg ', '<svg style="width:94%; max-width:94%; height:auto; max-height:14mm;" ');

    let stickersHtml = '';
    for (let i = 0; i < copies; i++) {
        const pageBreak = (i < copies - 1) ? 'page-break-after:always; break-after:page;' : '';
        stickersHtml += `
            <div style="width:50mm; height:30mm; padding:1mm 1.5mm; text-align:center; box-sizing:border-box; display:flex; flex-direction:column; justify-content:center; align-items:center; ${pageBreak} overflow:hidden; font-family:Tahoma, Arial, sans-serif; color:#000;">
                <div style="font-size:8.5px; font-weight:bold; width:100%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.15;">${COMPANY_INFO.name}</div>
                <div style="font-size:10px; font-weight:bold; width:100%; margin:1px 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.15;">${cleanName}</div>
                <div style="width:100%; display:flex; justify-content:center; align-items:center;">${barcodeSvg}</div>
                <div style="font-size:11px; font-weight:900; letter-spacing:1.2px; margin-top:1px; line-height:1.1;">${cleanCode}</div>
            </div>
        `;
    }

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `<div style="margin:0; padding:0; direction:rtl;">${stickersHtml}</div>`;

    setTimeout(() => window.print(), 80);
};

// --- 1. طباعة الفواتير: جدول بنود كبير جداً وواضح + ورقة واحدة أو أكثر تلقائياً حسب عدد البنود ---
printCurrentInvoice = function() {
    const mode = tabToMode[currentTab];
    if (!mode) return alert('⚠️ افتح تبويب فاتورة للطباعة!');
    const items = carts[mode] || [];
    if (!items.length) return alert('⚠️ الفاتورة فارغة!');

    // ضبط مقاس الورقة لماكينة الطباعة العادية (A4) مع تقسيم الصفحات تلقائياً حسب عدد البنود فقط
    setDynamicPageRule(`
        @page { size: A4 portrait; margin: 8mm; }
        #invoicePrintTable { width: 100% !important; border-collapse: collapse !important; table-layout: auto !important; }
        #invoicePrintTable thead { display: table-header-group !important; }
        #invoicePrintTable tr { page-break-inside: avoid !important; break-inside: avoid !important; }
    `);

    const titleMap = {
        sale: 'فاتورة مبيعات',
        purchase: 'فاتورة مشتريات',
        saleReturn: 'إشعار مرتجع مبيعات',
        purchaseReturn: 'إشعار مرتجع مشتريات'
    };
    const partyName = document.getElementById(`${mode}Party`).value.trim() || 'نقدي';
    const ledger = document.getElementById(`${mode}Ledger`).value.trim() || '1';
    const paySelect = document.getElementById(`${mode}Payment`);
    const paymentText = paySelect.options[paySelect.selectedIndex].text;

    const { itemsSubtotal, invDiscCash, invDiscPct, invDiscPctValue, finalNetTotal } = getInvoiceDiscountDetails(mode);

    const rowsHtml = items.map((i, idx) => {
        const price = mode === 'purchase' ? i.buyPrice : i.price;
        return `
            <tr>
                <td style="border:2px solid #000; padding:12px 6px; font-size:18px; font-weight:bold;">${idx + 1}</td>
                <td style="border:2px solid #000; padding:12px 10px; font-size:20px; font-weight:900; text-align:right; line-height:1.4;">${i.name}</td>
                <td style="border:2px solid #000; padding:12px 8px; font-size:20px; font-weight:900;">${i.qty}</td>
                <td style="border:2px solid #000; padding:12px 8px; font-size:19px; font-weight:bold;">${price.toFixed(2)}</td>
                <td style="border:2px solid #000; padding:12px 8px; font-size:18px; font-weight:bold;">${(i.discount || 0).toFixed(2)}</td>
                <td style="border:2px solid #000; padding:12px 8px; font-size:20px; font-weight:900;">${i.netTotal.toFixed(2)}</td>
            </tr>
        `;
    }).join('');

    let totalsBlockHtml = `
        <div style="margin-top: 16px; border: 2.5px solid #000; border-radius: 8px; padding: 14px 18px; background: #f8fafc; page-break-inside: avoid; break-inside: avoid;">
    `;

    if (invDiscCash > 0 || invDiscPct > 0) {
        totalsBlockHtml += `
            <div style="display:flex; justify-content:space-between; font-size:18px; margin-bottom:6px;">
                <span>إجمالي الأصناف:</span>
                <strong>${itemsSubtotal.toFixed(2)} ج.م</strong>
            </div>
        `;
        if (invDiscCash > 0) {
            totalsBlockHtml += `
                <div style="display:flex; justify-content:space-between; font-size:18px; margin-bottom:6px; color:#b91c1c;">
                    <span>خصم إضافي نقدي:</span>
                    <strong>-${invDiscCash.toFixed(2)} ج.م</strong>
                </div>
            `;
        }
        if (invDiscPct > 0) {
            totalsBlockHtml += `
                <div style="display:flex; justify-content:space-between; font-size:18px; margin-bottom:8px; color:#b91c1c;">
                    <span>خصم إضافي نسبة (${invDiscPct}%):</span>
                    <strong>-${invDiscPctValue.toFixed(2)} ج.م</strong>
                </div>
            `;
        }
        totalsBlockHtml += `<hr style="border:none; border-top:2px solid #000; margin:8px 0;">`;
    }

    totalsBlockHtml += `
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:24px; font-weight:900;">
                <span>الإجمالي الصافي النهائي:</span>
                <span>${finalNetTotal.toFixed(2)} ج.م</span>
            </div>
        </div>
    `;

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `
        <div style="width:100%; font-family:Tahoma, Arial, sans-serif; color:#000; box-sizing:border-box;">
            <div style="text-align:center; border-bottom: 2.5px solid #000; padding-bottom: 8px; margin-bottom: 12px;">
                <h1 style="margin:0; font-size: 26px; font-weight: 900;">${COMPANY_INFO.name}</h1>
                <p style="margin:4px 0 0 0; font-size: 16px;">إدارة: <strong>${COMPANY_INFO.owner}</strong> | تليفون: <strong>${COMPANY_INFO.phone}</strong></p>
            </div>

            <div style="text-align:center; margin-bottom:12px;">
                <h2 style="margin:0 0 6px 0; font-size:22px; text-decoration:underline;">${titleMap[mode]}</h2>
                <div style="display:flex; justify-content:space-between; flex-wrap:wrap; font-size:16px; background:#f1f5f9; padding:8px 12px; border:1.5px solid #000; border-radius:6px;">
                    <span>رقم الفاتورة: <strong>${ledger}</strong></span>
                    <span>الطرف: <strong>${partyName}</strong></span>
                    <span>الدفع: <strong>${paymentText}</strong></span>
                    <span>التاريخ: <strong>${new Date().toLocaleDateString('ar-EG')}</strong></span>
                </div>
            </div>

            <table id="invoicePrintTable" style="width:100%; border-collapse:collapse; text-align:center;">
                <thead>
                    <tr style="background:#e2e8f0;">
                        <th style="border:2px solid #000; padding:12px 6px; font-size:18px; width:45px;">م</th>
                        <th style="border:2px solid #000; padding:12px 10px; font-size:20px;">الصنف</th>
                        <th style="border:2px solid #000; padding:12px 8px; font-size:19px;">الكمية</th>
                        <th style="border:2px solid #000; padding:12px 8px; font-size:19px;">السعر</th>
                        <th style="border:2px solid #000; padding:12px 8px; font-size:18px;">الخصم</th>
                        <th style="border:2px solid #000; padding:12px 8px; font-size:20px;">الصافي</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>

            ${totalsBlockHtml}
        </div>
    `;

    setTimeout(() => window.print(), 100);
};

// --- 2. طباعة الباركود: استيكر مباشر لماكينة الباركود الصغيرة (38mm × 25mm) ---
printProductBarcode = function(code, name, defaultQty) {
    const cleanCode = String(code || '').trim();
    const cleanName = String(name || '').trim();
    if (!cleanCode) return alert('⚠️ لا يوجد كود لهذا الصنف!');

    const copiesInput = prompt(
        `عدد استيكرات الباركود للصنف (${cleanName}):`,
        defaultQty > 0 ? defaultQty : 1
    );
    if (copiesInput === null) return;
    const copies = Math.min(500, Math.max(1, parseInt(copiesInput) || 1));

    // مقاس الاستيكر الصغير لماكينة الباركود الحرارية (38mm عرض × 25mm ارتفاع بدون هوامش)
    setDynamicPageRule(`@page { size: 38mm 25mm; margin: 0 !important; }`);

    let barcodeSvg = generateCode128Svg(cleanCode);
    barcodeSvg = barcodeSvg.replace('<svg ', '<svg style="width:94%; max-width:94%; height:auto; max-height:11.5mm;" ');

    let stickersHtml = '';
    for (let i = 0; i < copies; i++) {
        const pageBreak = (i < copies - 1) ? 'page-break-after:always; break-after:page;' : '';
        stickersHtml += `
            <div style="width:38mm; height:25mm; padding:1mm 1.5mm; text-align:center; box-sizing:border-box; display:flex; flex-direction:column; justify-content:center; align-items:center; ${pageBreak} overflow:hidden; font-family:Tahoma, Arial, sans-serif; color:#000;">
                <div style="font-size:7.5px; font-weight:bold; width:100%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.1;">${COMPANY_INFO.name}</div>
                <div style="font-size:9px; font-weight:bold; width:100%; margin:1px 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.1;">${cleanName}</div>
                <div style="width:100%; display:flex; justify-content:center; align-items:center;">${barcodeSvg}</div>
                <div style="font-size:10px; font-weight:900; letter-spacing:1.2px; margin-top:1px; line-height:1.1;">${cleanCode}</div>
            </div>
        `;
    }

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `<div style="margin:0; padding:0; direction:rtl;">${stickersHtml}</div>`;

    setTimeout(() => window.print(), 80);
};
// --- توسيع أعمدة جدول البنود وارتفاع الصفوف في طباعة الفواتير ---
printCurrentInvoice = function() {
    const mode = tabToMode[currentTab];
    if (!mode) return alert('⚠️ افتح تبويب فاتورة للطباعة!');
    const items = carts[mode] || [];
    if (!items.length) return alert('⚠️ الفاتورة فارغة!');

    setDynamicPageRule(`
        @page { size: A4 portrait; margin: 6mm; }
        #invoicePrintTable {
            width: 100% !important;
            border-collapse: collapse !important;
            table-layout: fixed !important;
        }
        #invoicePrintTable thead { display: table-header-group !important; }
        #invoicePrintTable tr { page-break-inside: avoid !important; break-inside: avoid !important; }
    `);

    const titleMap = {
        sale: 'فاتورة مبيعات',
        purchase: 'فاتورة مشتريات',
        saleReturn: 'إشعار مرتجع مبيعات',
        purchaseReturn: 'إشعار مرتجع مشتريات'
    };
    const partyName = document.getElementById(`${mode}Party`).value.trim() || 'نقدي';
    const ledger = document.getElementById(`${mode}Ledger`).value.trim() || '1';
    const paySelect = document.getElementById(`${mode}Payment`);
    const paymentText = paySelect.options[paySelect.selectedIndex].text;

    const { itemsSubtotal, invDiscCash, invDiscPct, invDiscPctValue, finalNetTotal } = getInvoiceDiscountDetails(mode);

    const rowsHtml = items.map((i, idx) => {
        const price = mode === 'purchase' ? i.buyPrice : i.price;
        return `
            <tr>
                <td style="border:2px solid #000; padding:16px 6px; font-size:19px; font-weight:bold;">${idx + 1}</td>
                <td style="border:2px solid #000; padding:16px 12px; font-size:21px; font-weight:900; text-align:right; word-wrap:break-word; line-height:1.45;">${i.name}</td>
                <td style="border:2px solid #000; padding:16px 8px; font-size:21px; font-weight:900;">${i.qty}</td>
                <td style="border:2px solid #000; padding:16px 8px; font-size:20px; font-weight:bold;">${price.toFixed(2)}</td>
                <td style="border:2px solid #000; padding:16px 8px; font-size:19px; font-weight:bold;">${(i.discount || 0).toFixed(2)}</td>
                <td style="border:2px solid #000; padding:16px 8px; font-size:21px; font-weight:900;">${i.netTotal.toFixed(2)}</td>
            </tr>
        `;
    }).join('');

    let totalsBlockHtml = `
        <div style="margin-top: 18px; border: 2.5px solid #000; border-radius: 8px; padding: 16px 20px; background: #f8fafc; page-break-inside: avoid; break-inside: avoid;">
    `;

    if (invDiscCash > 0 || invDiscPct > 0) {
        totalsBlockHtml += `
            <div style="display:flex; justify-content:space-between; font-size:19px; margin-bottom:8px;">
                <span>إجمالي الأصناف:</span>
                <strong>${itemsSubtotal.toFixed(2)} ج.م</strong>
            </div>
        `;
        if (invDiscCash > 0) {
            totalsBlockHtml += `
                <div style="display:flex; justify-content:space-between; font-size:19px; margin-bottom:8px; color:#b91c1c;">
                    <span>خصم إضافي نقدي:</span>
                    <strong>-${invDiscCash.toFixed(2)} ج.م</strong>
                </div>
            `;
        }
        if (invDiscPct > 0) {
            totalsBlockHtml += `
                <div style="display:flex; justify-content:space-between; font-size:19px; margin-bottom:10px; color:#b91c1c;">
                    <span>خصم إضافي نسبة (${invDiscPct}%):</span>
                    <strong>-${invDiscPctValue.toFixed(2)} ج.م</strong>
                </div>
            `;
        }
        totalsBlockHtml += `<hr style="border:none; border-top:2px solid #000; margin:10px 0;">`;
    }

    totalsBlockHtml += `
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:25px; font-weight:900;">
                <span>الإجمالي الصافي النهائي:</span>
                <span>${finalNetTotal.toFixed(2)} ج.م</span>
            </div>
        </div>
    `;

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `
        <div style="width:100%; font-family:Tahoma, Arial, sans-serif; color:#000; box-sizing:border-box;">
            <div style="text-align:center; border-bottom: 2.5px solid #000; padding-bottom: 10px; margin-bottom: 14px;">
                <h1 style="margin:0; font-size: 27px; font-weight: 900;">${COMPANY_INFO.name}</h1>
                <p style="margin:5px 0 0 0; font-size: 17px;">إدارة: <strong>${COMPANY_INFO.owner}</strong> | تليفون: <strong>${COMPANY_INFO.phone}</strong></p>
            </div>

            <div style="text-align:center; margin-bottom:14px;">
                <h2 style="margin:0 0 8px 0; font-size:23px; text-decoration:underline;">${titleMap[mode]}</h2>
                <div style="display:flex; justify-content:space-between; flex-wrap:wrap; font-size:17px; background:#f1f5f9; padding:10px 14px; border:1.5px solid #000; border-radius:6px;">
                    <span>رقم الفاتورة: <strong>${ledger}</strong></span>
                    <span>الطرف: <strong>${partyName}</strong></span>
                    <span>الدفع: <strong>${paymentText}</strong></span>
                    <span>التاريخ: <strong>${new Date().toLocaleDateString('ar-EG')}</strong></span>
                </div>
            </div>

            <table id="invoicePrintTable" style="width:100%; border-collapse:collapse; text-align:center; table-layout:fixed;">
                <colgroup>
                    <col style="width: 7%;">
                    <col style="width: 41%;">
                    <col style="width: 11%;">
                    <col style="width: 13%;">
                    <col style="width: 12%;">
                    <col style="width: 16%;">
                </colgroup>
                <thead>
                    <tr style="background:#e2e8f0;">
                        <th style="border:2px solid #000; padding:15px 6px; font-size:19px;">م</th>
                        <th style="border:2px solid #000; padding:15px 12px; font-size:21px;">الصنف</th>
                        <th style="border:2px solid #000; padding:15px 8px; font-size:20px;">الكمية</th>
                        <th style="border:2px solid #000; padding:15px 8px; font-size:20px;">السعر</th>
                        <th style="border:2px solid #000; padding:15px 8px; font-size:19px;">الخصم</th>
                        <th style="border:2px solid #000; padding:15px 8px; font-size:21px;">الصافي</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>

            ${totalsBlockHtml}
        </div>
    `;

    setTimeout(() => window.print(), 100);
};

// ///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////




// =========================================================================
// إضافات ذكية متكاملة (بيانات الشركة + حماية المبيعات + نواقص المخزن + تقفيل اليومية)
// =========================================================================

// --- 1. حفظ وتعديل بيانات الشركة (الاسم، الإدارة، التليفون) من داخل البرنامج ---
(function initCompanySettings() {
    const savedCompany = JSON.parse(localStorage.getItem('erp_company_info'));
    if (savedCompany) {
        COMPANY_INFO.name = savedCompany.name || COMPANY_INFO.name;
        COMPANY_INFO.owner = savedCompany.owner || COMPANY_INFO.owner;
        COMPANY_INFO.phone = savedCompany.phone || COMPANY_INFO.phone;
    }

    const backupBar = document.querySelector('.backup-actions');
    if (backupBar && !document.getElementById('btnCompanySettings')) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'btnCompanySettings';
        btn.innerHTML = '<i class="bi bi-building-gear"></i> <span>بيانات الشركة</span>';
        btn.onclick = editCompanySettings;
        backupBar.insertBefore(btn, backupBar.firstChild);
    }
})();

function editCompanySettings() {
    const newName = prompt('أدخل اسم الشركة أو المحل (يظهر في الطباعة والباركود):', COMPANY_INFO.name);
    if (newName === null) return;
    const newOwner = prompt('أدخل اسم الإدارة / المدير:', COMPANY_INFO.owner);
    if (newOwner === null) return;
    const newPhone = prompt('أدخل رقم تليفون المحل / الشركة:', COMPANY_INFO.phone);
    if (newPhone === null) return;

    COMPANY_INFO.name = newName.trim() || COMPANY_INFO.name;
    COMPANY_INFO.owner = newOwner.trim() || COMPANY_INFO.owner;
    COMPANY_INFO.phone = newPhone.trim() || COMPANY_INFO.phone;

    localStorage.setItem('erp_company_info', JSON.stringify(COMPANY_INFO));
    alert(`✅ تم حفظ بيانات الشركة بنجاح!\n${COMPANY_INFO.name} - ${COMPANY_INFO.phone}`);
}

// --- 2. حماية ذكية في المبيعات (تنبيه البيع أقل من التكلفة + تنبيه نفاد الكمية) ---
const _prevAddEntryWithProtection = addEntryToCart;
addEntryToCart = function(mode) {
    if (mode === 'sale') {
        const code = document.getElementById('sale_code').value.trim();
        const name = document.getElementById('sale_name').value.trim();
        const qty = parseFloat(document.getElementById('sale_qty').value) || 0;
        const price = parseFloat(document.getElementById('sale_price').value) || 0;
        const warehouse = document.getElementById('saleWarehouse').value;

        const prod = products.find(p => String(p.code).trim() === code || String(p.name).trim().toLowerCase() === name.toLowerCase());
        if (prod && qty > 0) {
            const availStock = warehouse === 'main' ? (prod.stockMain || 0) : (prod.stockSub || 0);
            const avgCost = getProductAvgCost(prod);

            if (qty > availStock) {
                const okStock = confirm(`⚠️ تنبيه رصيد المخزن:\nالكمية المطلوبة (${qty}) أكبر من الرصيد المتاح في المخزن (${availStock}) للصنف "${prod.name}".\n\nهل تريد إتمام البيع على أي حال؟`);
                if (!okStock) return;
            }

            if (avgCost > 0 && price < avgCost) {
                const okLoss = confirm(`🚨 تحذير بيع أقل من التكلفة:\nسعر البيع المدخل (${price.toFixed(2)} ج.م) أقل من متوسط التكلفة (${avgCost.toFixed(2)} ج.م) للصنف "${prod.name}"!\n\nهل أنت متأكد من البيع بهذا السعر؟`);
                if (!okLoss) return;
            }
        }
    }

    _prevAddEntryWithProtection(mode);
};
// --- 3. فلتر وعداد نواقص المخزن (الأصناف التي رصيدها 5 قطع أو أقل) ---
let showOnlyLowStock = false;

(function injectLowStockButton() {
    const searchInput = document.getElementById('inventorySearch');
    if (searchInput && searchInput.parentElement && !document.getElementById('btnLowStockFilter')) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'btnLowStockFilter';
        btn.className = 'btn-clear';
        btn.style.marginRight = '8px';
        btn.innerHTML = '<i class="bi bi-exclamation-triangle-fill"></i> نواقص المخزن (0)';
        btn.onclick = function() {
            showOnlyLowStock = !showOnlyLowStock;
            btn.style.outline = showOnlyLowStock ? '3px solid #fbbf24' : 'none';
            filterInventory();
        };
        searchInput.parentElement.appendChild(btn);
    }
})();

const _prevFilterInventoryWithLowStock = filterInventory;
filterInventory = function() {
    const lowStockCount = (products || []).filter(p => ((p.stockMain || 0) + (p.stockSub || 0)) <= 5).length;
    const lowBtn = document.getElementById('btnLowStockFilter');
    if (lowBtn) {
        lowBtn.innerHTML = showOnlyLowStock
            ? `<i class="bi bi-eye"></i> عرض كل الأصناف (النواقص: ${lowStockCount})`
            : `<i class="bi bi-exclamation-triangle-fill"></i> نواقص المخزن (${lowStockCount})`;
    }

    if (!showOnlyLowStock) {
        return _prevFilterInventoryWithLowStock();
    }

    const searchEl = document.getElementById('inventorySearch');
    const query = searchEl ? searchEl.value.trim().toLowerCase() : '';
    const filtered = products.filter(p => {
        const totalQty = (p.stockMain || 0) + (p.stockSub || 0);
        const matchQuery = !query || String(p.code).toLowerCase().includes(query) || String(p.name).toLowerCase().includes(query);
        return totalQty <= 5 && matchQuery;
    });

    const tbody = document.getElementById('inventoryBody');
    if (!tbody) return;
    tbody.innerHTML = filtered.length ? filtered.map(p => {
        const totalQty = (p.stockMain || 0) + (p.stockSub || 0);
        const avgCost = getProductAvgCost(p);
        const totalCost = totalQty * avgCost;
        return `<tr style="background:#fef2f2;">
            <td>${p.code}</td>
            <td><strong>${p.name}</strong> <span style="color:#dc2626; font-size:0.8rem;">(ناقص)</span></td>
            <td>${p.stockMain || 0}</td>
            <td>${p.stockSub || 0}</td>
            <td><strong style="color:#dc2626;">${totalQty}</strong></td>
            <td>${(p.buyPrice || 0).toFixed(2)}</td>
            <td style="color:#0369a1; font-weight:bold;">${avgCost.toFixed(2)}</td>
            <td>${(p.wholesalePrice || p.sellPrice || 0).toFixed(2)}</td>
            <td>${(p.sellPrice || 0).toFixed(2)}</td>
            <td><strong style="color:#16a34a;">${totalCost.toFixed(2)} ج.م</strong></td>
            <td><button class="btn-primary" onclick="editInventoryItem('${p.code}')"><i class="bi bi-pencil-square"></i> تعديل</button></td>
            <td><button class="btn-save" onclick="printProductBarcode('${p.code}', '${String(p.name).replace(/'/g, "\\'")}', ${totalQty})"><i class="bi bi-upc-scan"></i> باركود</button></td>
            <td><button class="btn-clear" onclick="deleteInventoryItem('${p.code}')"><i class="bi bi-trash"></i> حذف</button></td>
        </tr>`;
    }).join('') : '<tr><td colspan="13" style="color:#16a34a; padding:15px; font-weight:bold;">✅ لا توجد نواقص في المخزن حالياً، جميع الأصناف فوق 5 قطع!</td></tr>';
};

// --- 4. تقفيل اليومية (جرد حركة النهاردة في الخزينة وطباعته) ---
(function injectDailyCloseButton() {
    const trHeader = document.querySelector('#treasury .section-header');
    if (trHeader && !document.getElementById('btnDailyCloseReport')) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'btnDailyCloseReport';
        btn.className = 'btn-save';
        btn.style.background = '#0f4c81';
        btn.innerHTML = '<i class="bi bi-calendar-check"></i> تقفيل اليومية (النهاردة)';
        btn.onclick = showDailyClosingReport;
        trHeader.appendChild(btn);
    }
})();

function showDailyClosingReport() {
    const todayStr = new Date().toLocaleDateString('ar-EG');
    const todayTrans = (treasury.transactions || []).filter(t => t.date === todayStr);

    let todaySalesIn = 0;
    let todayCollections = 0;
    let todayDeposits = 0;
    let todayPurchasesOut = 0;
    let todayReturnsOut = 0;
    let todayExpensesOut = 0;

    todayTrans.forEach(t => {
        const amt = parseFloat(t.amount) || 0;
        if (t.type === 'وارد مبيعات') todaySalesIn += amt;
        else if (t.type === 'تحصيل آجل' || t.type === 'مرتجع مشتريات') todayCollections += amt;
        else if (t.type === 'إيداع') todayDeposits += amt;
        else if (t.type === 'صرف مشتريات' || t.type === 'سداد آجل') todayPurchasesOut += amt;
        else if (t.type === 'مرتجع مبيعات') todayReturnsOut += amt;
        else if (t.type === 'مصروفات' || t.type === 'صرف' || t.type === 'سلفة عامل' || t.type === 'صرف راتب') todayExpensesOut += amt;
    });

    const totalIn = todaySalesIn + todayCollections + todayDeposits;
    const totalOut = todayPurchasesOut + todayReturnsOut + todayExpensesOut;
    const netToday = totalIn - totalOut;

    const modal = document.getElementById('partyModal');
    if (!modal) return;

    document.getElementById('modalPartyTitle').innerText = `تقرير تقفيل اليومية (${todayStr})`;
    document.getElementById('modalPartyPhone').innerText = `عدد حركات النهاردة: ${todayTrans.length} حركة`;
    document.getElementById('modalPartySummary').innerHTML = `
        <span style="color:#16a34a;">إجمالي الوارد اليوم: +${totalIn.toFixed(2)} ج.م</span>
        <span style="color:#dc2626;">إجمالي المنصرف اليوم: -${totalOut.toFixed(2)} ج.م</span>
        <span style="color:#1e3a8a; font-size:1.05rem;">صافي درج النهاردة: ${netToday.toFixed(2)} ج.م</span>
    `;

    document.getElementById('modalPartyDetails').innerHTML = `
        <table style="margin-bottom:15px;">
            <thead>
                <tr><th>البند</th><th>المبلغ (ج.م)</th></tr>
            </thead>
            <tbody>
                <tr><td>وارد مبيعات النهاردة</td><td style="color:#16a34a; font-weight:bold;">+${todaySalesIn.toFixed(2)}</td></tr>
                <tr><td>تحصيلات آجلة ومرتجع مشتريات</td><td style="color:#16a34a; font-weight:bold;">+${todayCollections.toFixed(2)}</td></tr>
                <tr><td>إيداعات النهاردة</td><td style="color:#16a34a; font-weight:bold;">+${todayDeposits.toFixed(2)}</td></tr>
                <tr><td>صرف مشتريات وسداد موردين</td><td style="color:#dc2626; font-weight:bold;">-${todayPurchasesOut.toFixed(2)}</td></tr>
                <tr><td>مرتجع مبيعات النهاردة</td><td style="color:#dc2626; font-weight:bold;">-${todayReturnsOut.toFixed(2)}</td></tr>
                <tr><td>مصاريف ورواتب وسُلف النهاردة</td><td style="color:#dc2626; font-weight:bold;">-${todayExpensesOut.toFixed(2)}</td></tr>
                <tr style="background:#eff6ff; font-size:1.1rem;">
                    <td><strong>صافي حركة النهاردة في الخزينة</strong></td>
                    <td><strong style="color:#1e3a8a;">${netToday.toFixed(2)} ج.م</strong></td>
                </tr>
            </tbody>
        </table>
    `;

    modal.style.display = 'flex';
}

renderAll();


// =========================================================================
// حزمة التطوير الشاملة (الأقساط + تحليل المبيعات والراكد + الباقات + وضع الكاشير + عرض السعر)
// =========================================================================

// --- 1. دفتر مواعيد الأقساط والتحصيلات والديون ---
let installmentsList = JSON.parse(localStorage.getItem('erp_installments')) || [];

function saveInstallments() {
    localStorage.setItem('erp_installments', JSON.stringify(installmentsList));
}

(function injectInstallmentsButton() {
    const backupBar = document.querySelector('.backup-actions');
    if (backupBar && !document.getElementById('btnInstallmentsModal')) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'btnInstallmentsModal';
        btn.innerHTML = '<i class="bi bi-calendar2-week"></i> <span>الأقساط والمواعيد</span>';
        btn.onclick = openInstallmentsManager;
        backupBar.insertBefore(btn, backupBar.firstChild);
    }

    // تنبيه تلقائي بالأقساط المستحقة اليوم أو المتأخرة عند فتح البرنامج
    const todayIso = new Date().toISOString().slice(0, 10);
    const dueCount = installmentsList.filter(it => !it.paid && it.dueDate <= todayIso).length;
    if (dueCount > 0) {
        setTimeout(() => {
            if (confirm(`🔔 تنبيه الأقساط والمواعيد:\nيوجد عدد (${dueCount}) قسط مستحق اليوم أو متأخر!\n\nهل تريد فتح دفتر الأقساط لمراجعتها الآن؟`)) {
                openInstallmentsManager();
            }
        }, 1200);
    }
})();

function openInstallmentsManager() {
    const modal = document.getElementById('partyModal');
    if (!modal) return;

    const todayIso = new Date().toISOString().slice(0, 10);
    const pending = installmentsList.filter(it => !it.paid);
    const totalDueAmount = pending.reduce((s, it) => s + (parseFloat(it.amount) || 0), 0);

    document.getElementById('modalPartyTitle').innerText = 'دفتر مواعيد الأقساط والديون المستحقة';
    document.getElementById('modalPartyPhone').innerText = `عدد الأقساط غير المسددة: ${pending.length} قسط`;
    document.getElementById('modalPartySummary').innerHTML = `
        <span style="color:#dc2626; font-size:1.05rem;">إجمالي الأقساط المعلقة: ${totalDueAmount.toFixed(2)} ج.م</span>
        <button type="button" class="btn-save" style="padding:6px 12px;" onclick="addNewInstallmentPrompt()"><i class="bi bi-plus-circle"></i> إضافة قسط / ميعاد جديد</button>
    `;

    let rowsHtml = installmentsList.map(inst => {
        const isOverdue = !inst.paid && inst.dueDate <= todayIso;
        const statusBadge = inst.paid
            ? '<span style="color:#16a34a; font-weight:bold;">✅ تم السداد</span>'
            : (isOverdue ? '<span style="color:#dc2626; font-weight:bold;">🔴 مستحق / متأخر</span>' : '<span style="color:#0284c7; font-weight:bold;">⏳ قادم</span>');
        const typeLabel = inst.partyType === 'customer' ? 'تحصيل من عميل' : 'سداد لمورد';

        return `
            <tr style="background:${isOverdue ? '#fef2f2' : '#fff'};">
                <td><strong>${inst.dueDate}</strong></td>
                <td>${typeLabel}</td>
                <td><strong>${inst.partyName}</strong></td>
                <td><strong>${(parseFloat(inst.amount) || 0).toFixed(2)} ج.م</strong></td>
                <td>${inst.note || '-'}</td>
                <td>${statusBadge}</td>
                <td>
                    ${!inst.paid ? `<button class="btn-save" style="padding:4px 9px; font-size:0.8rem;" onclick="payInstallmentItem(${inst.id})">تحصيل / سداد</button>` : '-'}
                    <button class="btn-clear" style="padding:4px 8px; font-size:0.8rem;" onclick="deleteInstallmentItem(${inst.id})"><i class="bi bi-trash"></i></button>
                </td>
            </tr>
        `;
    }).join('');

    document.getElementById('modalPartyDetails').innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>تاريخ الاستحقاق</th>
                    <th>النوع</th>
                    <th>العميل / المورد</th>
                    <th>قيمة القسط</th>
                    <th>ملاحظات</th>
                    <th>الحالة</th>
                    <th>إجراء</th>
                </tr>
            </thead>
            <tbody>${rowsHtml || '<tr><td colspan="7" style="color:#64748b; padding:15px;">لا توجد أقساط مسجلة حالياً. اضغط "إضافة قسط" للبدء.</td></tr>'}</tbody>
        </table>
    `;

    modal.style.display = 'flex';
}

function addNewInstallmentPrompt() {
    const typeChoice = prompt('اختر نوع القسط:\n1 = تحصيل من عميل\n2 = سداد لمورد', '1');
    if (!typeChoice) return;
    const partyType = typeChoice.trim() === '2' ? 'supplier' : 'customer';

    const partyName = prompt(`أدخل اسم ${partyType === 'customer' ? 'العميل' : 'المورد'}:`);
    if (!partyName || !partyName.trim()) return;

    const amount = parseFloat(prompt('أدخل قيمة القسط (ج.م):')) || 0;
    if (amount <= 0) return;

    const defaultDate = new Date().toISOString().slice(0, 10);
    const dueDate = prompt('أدخل تاريخ الاستحقاق (مثال: 2026-12-25):', defaultDate);
    if (!dueDate || !dueDate.trim()) return;

    const note = prompt('ملاحظات (اختياري):', 'قسط مستحق') || '-';

    installmentsList.push({
        id: Date.now(),
        partyType,
        partyName: partyName.trim(),
        amount,
        dueDate: dueDate.trim(),
        note: note.trim(),
        paid: false
    });
    installmentsList.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    saveInstallments();
    openInstallmentsManager();
}

function payInstallmentItem(id) {
    const inst = installmentsList.find(it => it.id === id);
    if (!inst) return;

    const methodChoice = prompt('اختر طريقة الدفع:\n1 = كاش\n2 = فودافون كاش\n3 = إنستا باي', '1');
    if (methodChoice === null) return;
    const methodMap = { '1': 'cash', '2': 'vodafone', '3': 'instapay' };
    const payMethod = methodMap[methodChoice.trim()] || 'cash';
    const date = new Date().toLocaleDateString('ar-EG');

    inst.paid = true;

    const party = parties.find(p => p.name === inst.partyName && p.type === inst.partyType);
    if (party) {
        party.balance -= inst.amount;
        if (!party.payments) party.payments = [];
        party.payments.unshift({ date, method: payMethod, amount: inst.amount, note: `سداد قسط (${inst.dueDate})` });
    }

    if (inst.partyType === 'customer') {
        treasury.transactions.unshift({ date, type: 'تحصيل آجل', method: payMethod, amount: inst.amount, note: `تحصيل قسط من العميل ${inst.partyName}` });
    } else {
        treasury.transactions.unshift({ date, type: 'سداد آجل', method: payMethod, amount: inst.amount, note: `سداد قسط للمورد ${inst.partyName}` });
    }

    saveInstallments();
    saveAll();
    openInstallmentsManager();
    alert('✅ تم تسجيل سداد القسط وتحديث حساب الطرف والخزينة بنجاح!');
}

function deleteInstallmentItem(id) {
    if (!confirm('هل تريد حذف هذا القسط من الجدول؟')) return;
    installmentsList = installmentsList.filter(it => it.id !== id);
    saveInstallments();
    openInstallmentsManager();
}
// --- 2. تحليل المبيعات (الأكثر مبيعاً + الأكثر ربحاً + الأصناف الراكدة) ---
(function injectSalesAnalyticsButton() {
    const invHeader = document.querySelector('#inventory .section-header');
    if (invHeader && !document.getElementById('btnSalesAnalytics')) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'btnSalesAnalytics';
        btn.className = 'btn-primary';
        btn.style.background = '#4f46e5';
        btn.innerHTML = '<i class="bi bi-graph-up-arrow"></i> تحليل المبيعات والراكد';
        btn.onclick = openSalesAnalyticsReport;
        invHeader.appendChild(btn);
    }
})();

function openSalesAnalyticsReport() {
    const statsMap = {};
    (products || []).forEach(p => {
        statsMap[p.code] = {
            code: p.code,
            name: p.name,
            stock: (p.stockMain || 0) + (p.stockSub || 0),
            soldQty: 0,
            revenue: 0,
            profit: 0
        };
    });

    (invoices || []).forEach(inv => {
        if (inv.type === 'مبيعات') {
            (inv.items || []).forEach(it => {
                if (!statsMap[it.code]) {
                    statsMap[it.code] = { code: it.code, name: it.name, stock: 0, soldQty: 0, revenue: 0, profit: 0 };
                }
                const cost = parseFloat(it.costPrice) || 0;
                const itemProfit = it.itemProfit !== undefined ? (parseFloat(it.itemProfit) || 0) : (it.netTotal - (it.qty * cost));
                statsMap[it.code].soldQty += (parseFloat(it.qty) || 0);
                statsMap[it.code].revenue += (parseFloat(it.netTotal) || 0);
                statsMap[it.code].profit += itemProfit;
            });
        } else if (inv.type === 'مرتجع مبيعات') {
            (inv.items || []).forEach(it => {
                if (!statsMap[it.code]) return;
                const cost = parseFloat(it.costPrice) || 0;
                const itemProfit = it.itemProfit !== undefined ? (parseFloat(it.itemProfit) || 0) : (it.netTotal - (it.qty * cost));
                statsMap[it.code].soldQty -= (parseFloat(it.qty) || 0);
                statsMap[it.code].revenue -= (parseFloat(it.netTotal) || 0);
                statsMap[it.code].profit -= itemProfit;
            });
        }
    });

    const allStats = Object.values(statsMap);
    const topSelling = [...allStats].filter(s => s.soldQty > 0).sort((a, b) => b.soldQty - a.soldQty);
    const stagnantItems = allStats.filter(s => s.soldQty <= 0 && s.stock > 0);

    const modal = document.getElementById('partyModal');
    if (!modal) return;

    document.getElementById('modalPartyTitle').innerText = 'تحليل حركة المبيعات والأصناف الراكدة';
    document.getElementById('modalPartyPhone').innerText = `إجمالي الأصناف النشطة: ${topSelling.length} | الأصناف الراكدة: ${stagnantItems.length}`;
    document.getElementById('modalPartySummary').innerHTML = `
        <span style="color:#16a34a;">الأصناف الأكثر مبيعاً وربحاً: ${topSelling.length} صنف</span>
        <span style="color:#dc2626;">أصناف راكدة بالمخزن (لم تُبع): ${stagnantItems.length} صنف</span>
    `;

    let html = `<h4><i class="bi bi-trophy-fill" style="color:#eab308;"></i> ترتيب الأصناف الأكثر مبيعاً وربحاً:</h4>`;
    html += `<table style="margin-bottom:20px;">
        <thead>
            <tr><th>الترتيب</th><th>الكود</th><th>اسم الصنف</th><th>الكمية المباعة</th><th>إجمالي المبيعات</th><th>صافي الربح</th><th>الرصيد الحالي</th></tr>
        </thead><tbody>`;
    html += topSelling.length ? topSelling.map((s, i) => `
        <tr>
            <td><strong>#${i + 1}</strong></td>
            <td>${s.code}</td>
            <td><strong>${s.name}</strong></td>
            <td style="color:#1e3a8a; font-weight:bold;">${s.soldQty}</td>
            <td>${s.revenue.toFixed(2)} ج.م</td>
            <td style="color:#16a34a; font-weight:bold;">+${s.profit.toFixed(2)} ج.م</td>
            <td>${s.stock}</td>
        </tr>
    `).join('') : '<tr><td colspan="7" style="color:#64748b;">لا توجد مبيعات مسجلة بعد.</td></tr>';
    html += '</tbody></table>';

    html += `<h4><i class="bi bi-hourglass-split" style="color:#dc2626;"></i> الأصناف الراكدة (موجودة بالمخزن ولم تُبع):</h4>`;
    html += `<table>
        <thead>
            <tr><th>الكود</th><th>اسم الصنف</th><th>الكمية المركونة</th><th>سعر البيع</th></tr>
        </thead><tbody>`;
    html += stagnantItems.length ? stagnantItems.map(s => {
        const prod = products.find(p => p.code === s.code);
        return `
            <tr style="background:#fef2f2;">
                <td>${s.code}</td>
                <td><strong>${s.name}</strong></td>
                <td style="color:#dc2626; font-weight:bold;">${s.stock}</td>
                <td>${prod ? (prod.sellPrice || 0).toFixed(2) : '0.00'} ج.م</td>
            </tr>
        `;
    }).join('') : '<tr><td colspan="4" style="color:#16a34a; font-weight:bold;">✅ ممتاز! لا توجد أصناف راكدة في المخزن.</td></tr>';
    html += '</tbody></table>';

    document.getElementById('modalPartyDetails').innerHTML = html;
    modal.style.display = 'flex';
}
// --- 3. نظام العروض والباقات المجمعة (Combos / Bundles) ---
let productBundles = JSON.parse(localStorage.getItem('erp_product_bundles')) || [];

function saveBundles() {
    localStorage.setItem('erp_product_bundles', JSON.stringify(productBundles));
}

(function injectBundlesButton() {
    const saleHeader = document.querySelector('#sales .section-header');
    if (saleHeader && !document.getElementById('btnBundlesManager')) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'btnBundlesManager';
        btn.className = 'btn-primary';
        btn.style.background = '#0d9488';
        btn.innerHTML = '<i class="bi bi-gift"></i> العروض والباقات';
        btn.onclick = openBundlesManager;
        saleHeader.appendChild(btn);
    }
})();

function openBundlesManager() {
    const modal = document.getElementById('partyModal');
    if (!modal) return;

    document.getElementById('modalPartyTitle').innerText = 'إدارة العروض والباقات المجمعة';
    document.getElementById('modalPartyPhone').innerText = 'اكتب كود العرض في شاشة المبيعات لنزول أصنافه تلقائياً';
    document.getElementById('modalPartySummary').innerHTML = `
        <span>عدد الباقات المسجلة: <strong>${productBundles.length}</strong></span>
        <button type="button" class="btn-save" style="padding:6px 12px;" onclick="createNewBundlePrompt()"><i class="bi bi-plus-circle"></i> إنشاء عرض / باقة جديدة</button>
    `;

    let rowsHtml = productBundles.map(b => {
        const itemsDesc = b.items.map(it => `${it.name} (${it.qty})`).join(' + ');
        return `
            <tr>
                <td><strong style="color:#0d9488;">${b.code}</strong></td>
                <td><strong>${b.name}</strong></td>
                <td>${itemsDesc}</td>
                <td><strong>${b.bundlePrice.toFixed(2)} ج.م</strong></td>
                <td>
                    <button class="btn-save" style="padding:4px 9px; font-size:0.8rem;" onclick="applyBundleToSale('${b.code}')">إدراج في الفاتورة</button>
                    <button class="btn-clear" style="padding:4px 8px; font-size:0.8rem;" onclick="deleteBundle('${b.code}')"><i class="bi bi-trash"></i></button>
                </td>
            </tr>
        `;
    }).join('');

    document.getElementById('modalPartyDetails').innerHTML = `
        <table>
            <thead>
                <tr><th>كود العرض</th><th>اسم العرض</th><th>مكونات العرض</th><th>سعر العرض</th><th>إجراء</th></tr>
            </thead>
            <tbody>${rowsHtml || '<tr><td colspan="5" style="color:#64748b; padding:15px;">لا توجد عروض مسجلة. اضغط "إنشاء عرض جديد".</td></tr>'}</tbody>
        </table>
    `;

    modal.style.display = 'flex';
}

function createNewBundlePrompt() {
    const code = prompt('أدخل كود العرض (مثال: C1 أو OFF10):');
    if (!code || !code.trim()) return;
    const name = prompt('أدخل اسم العرض (مثال: عرض التوفير):');
    if (!name || !name.trim()) return;

    const bundleItems = [];
    while (true) {
        const itemCode = prompt('أدخل كود الصنف المراد إضافته للعرض (أو اضغط Cancel للانتهاء من إضافة الأصناف):');
        if (!itemCode) break;
        const prod = products.find(p => String(p.code).trim().toLowerCase() === itemCode.trim().toLowerCase());
        if (!prod) {
            alert('⚠️ كود الصنف غير موجود في المخزن!');
            continue;
        }
        const qty = parseFloat(prompt(`أدخل كمية (${prod.name}) داخل العرض:`, '1')) || 1;
        bundleItems.push({ code: prod.code, name: prod.name, qty });
    }

    if (bundleItems.length === 0) return alert('⚠️ يجب إضافة صنف واحد على الأقل للعرض!');
    const bundlePrice = parseFloat(prompt('أدخل السعر الإجمالي للعرض بالكامل (ج.م):')) || 0;
    if (bundlePrice <= 0) return;

    productBundles.push({
        code: code.trim(),
        name: name.trim(),
        items: bundleItems,
        bundlePrice
    });
    saveBundles();
    openBundlesManager();
}

function applyBundleToSale(bundleCode) {
    const bundle = productBundles.find(b => String(b.code).trim().toLowerCase() === String(bundleCode).trim().toLowerCase());
    if (!bundle) return false;

    const totalBaseValue = bundle.items.reduce((s, it) => {
        const p = products.find(pr => pr.code === it.code);
        return s + ((p ? p.sellPrice : 0) * it.qty);
    }, 0);

    bundle.items.forEach(it => {
        const p = products.find(pr => pr.code === it.code);
        const unitSell = p ? p.sellPrice : 0;
        const ratio = totalBaseValue > 0 ? ((unitSell * it.qty) / totalBaseValue) : (1 / bundle.items.length);
        const allocatedTotal = bundle.bundlePrice * ratio;
        const allocatedUnitPrice = it.qty > 0 ? (allocatedTotal / it.qty) : 0;

        document.getElementById('sale_code').value = it.code;
        document.getElementById('sale_name').value = it.name;
        document.getElementById('sale_qty').value = it.qty;
        document.getElementById('sale_price').value = allocatedUnitPrice.toFixed(2);
        document.getElementById('sale_discount').value = '0';
        addEntryToCart('sale');
    });

    closeModal();
    return true;
}

function deleteBundle(code) {
    if (!confirm('هل تريد حذف هذا العرض؟')) return;
    productBundles = productBundles.filter(b => b.code !== code);
    saveBundles();
    openBundlesManager();
}

const _prevStepEnterForBundles = stepEnter;
stepEnter = function(e, nextTarget) {
    if (e.key === 'Enter' && e.target && e.target.id === 'sale_code') {
        const typed = e.target.value.trim();
        const foundBundle = productBundles.find(b => String(b.code).trim().toLowerCase() === typed.toLowerCase());
        if (foundBundle) {
            e.preventDefault();
            document.getElementById('sale_code').value = '';
            applyBundleToSale(foundBundle.code);
            return;
        }
    }
    _prevStepEnterForBundles(e, nextTarget);
};
// --- 4. وضع الكاشير المقفل (صلاحيات الموظفين برقم سري) ---
let isCashierModeActive = localStorage.getItem('erp_cashier_mode') === 'true';

function applyCashierLockState() {
    const restrictedTabs = ['treasury', 'employees'];

    document.querySelectorAll('.tab-btn').forEach(btn => {
        const onclickAttr = btn.getAttribute('onclick') || '';
        const isRestricted = restrictedTabs.some(t => onclickAttr.includes(`'${t}'`));
        if (isRestricted) {
            btn.style.display = isCashierModeActive ? 'none' : '';
        }
    });

    // إخفاء زر إظهار التكلفة السرية في المبيعات عن الكاشير
    const costEyeBtn = document.getElementById('btnToggleSaleCost');
    if (costEyeBtn) {
        costEyeBtn.style.display = isCashierModeActive ? 'none' : '';
    }
    if (isCashierModeActive && typeof isSaleCostVisible !== 'undefined' && isSaleCostVisible) {
        toggleSaleCost();
    }

    const modeBtn = document.getElementById('btnCashierModeToggle');
    if (modeBtn) {
        modeBtn.innerHTML = isCashierModeActive
            ? '<i class="bi bi-lock-fill" style="color:#fbbf24;"></i> <span>وضع الكاشير (مفعل)</span>'
            : '<i class="bi bi-unlock"></i> <span>وضع الكاشير</span>';
    }

    if (isCashierModeActive && restrictedTabs.includes(currentTab)) {
        const salesBtn = document.querySelector(`.tab-btn[onclick*="'sales'"]`);
        if (salesBtn) openTab('sales', salesBtn);
    }
}

function toggleCashierMode() {
    if (!isCashierModeActive) {
        let pin = localStorage.getItem('erp_cashier_pin');
        if (!pin) {
            const newPin = prompt('🔒 تفعيل وضع الكاشير:\nحدد رقماً سرياً للمدير (مثال: 1234) لكي لا يخرج الكاشير من هذا الوضع إلا به:');
            if (!newPin || !newPin.trim()) return;
            pin = newPin.trim();
            localStorage.setItem('erp_cashier_pin', pin);
        }
        isCashierModeActive = true;
        localStorage.setItem('erp_cashier_mode', 'true');
        applyCashierLockState();
        alert('🔒 تم تفعيل وضع الكاشير! تم إخفاء الخزينة والأرباح والمشتريات والرواتب.');
    } else {
        const savedPin = localStorage.getItem('erp_cashier_pin') || '1234';
        const entered = prompt('🔑 أدخل الرقم السري للمدير للخروج من وضع الكاشير:');
        if (entered === null) return;
        if (entered.trim() !== savedPin) {
            return alert('❌ الرقم السري غير صحيح!');
        }
        isCashierModeActive = false;
        localStorage.setItem('erp_cashier_mode', 'false');
        applyCashierLockState();
        alert('🔓 تم فتح وضع المدير الكامل بنجاح!');
    }
}

(function injectCashierModeButton() {
    const backupBar = document.querySelector('.backup-actions');
    if (backupBar && !document.getElementById('btnCashierModeToggle')) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'btnCashierModeToggle';
        btn.onclick = toggleCashierMode;
        backupBar.insertBefore(btn, backupBar.firstChild);
    }
    applyCashierLockState();
})();

// --- 5. طباعة فاتورة "عرض سعر" (Quotation) بدون خصم من المخزن أو الخزينة ---
(function injectQuotationButton() {
    const saleHeader = document.querySelector('#sales .section-header');
    if (saleHeader && !document.getElementById('btnPrintQuotation')) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'btnPrintQuotation';
        btn.className = 'btn-primary';
        btn.style.background = '#7c3aed';
        btn.innerHTML = '<i class="bi bi-file-earmark-text"></i> طباعة عرض سعر';
        btn.onclick = printSalesQuotation;
        saleHeader.appendChild(btn);
    }
})();

function printSalesQuotation() {
    const items = carts.sale || [];
    if (!items.length) return alert('⚠️ أضف أصنافاً في شاشة المبيعات أولاً لطباعة عرض السعر!');

    setDynamicPageRule(`
        @page { size: A4 portrait; margin: 8mm; }
        #invoicePrintTable { width: 100% !important; border-collapse: collapse !important; table-layout: fixed !important; }
    `);

    const partyName = document.getElementById('saleParty').value.trim() || 'عميل كريم';
    const { itemsSubtotal, invDiscCash, invDiscPct, invDiscPctValue, finalNetTotal } = getInvoiceDiscountDetails('sale');

    const rowsHtml = items.map((i, idx) => `
        <tr>
            <td style="border:2px solid #000; padding:12px 6px; font-size:18px; font-weight:bold;">${idx + 1}</td>
            <td style="border:2px solid #000; padding:12px 10px; font-size:20px; font-weight:900; text-align:right;">${i.name}</td>
            <td style="border:2px solid #000; padding:12px 8px; font-size:20px; font-weight:900;">${i.qty}</td>
            <td style="border:2px solid #000; padding:12px 8px; font-size:19px; font-weight:bold;">${i.price.toFixed(2)}</td>
            <td style="border:2px solid #000; padding:12px 8px; font-size:18px; font-weight:bold;">${(i.discount || 0).toFixed(2)}</td>
            <td style="border:2px solid #000; padding:12px 8px; font-size:20px; font-weight:900;">${i.netTotal.toFixed(2)}</td>
        </tr>
    `).join('');

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `
        <div style="width:100%; font-family:Tahoma, Arial, sans-serif; color:#000; box-sizing:border-box;">
            <div style="text-align:center; border-bottom: 2.5px solid #000; padding-bottom: 10px; margin-bottom: 14px;">
                <h1 style="margin:0; font-size: 27px; font-weight: 900;">${COMPANY_INFO.name}</h1>
                <p style="margin:5px 0 0 0; font-size: 17px;">إدارة: <strong>${COMPANY_INFO.owner}</strong> | تليفون: <strong>${COMPANY_INFO.phone}</strong></p>
            </div>

            <div style="text-align:center; margin-bottom:14px;">
                <h2 style="margin:0 0 8px 0; font-size:24px; background:#e2e8f0; padding:6px; border:2px solid #000;">عرض سعر (Quotation)</h2>
                <div style="display:flex; justify-content:space-between; font-size:17px; padding:8px 12px; border:1.5px solid #000;">
                    <span>مُقدّم إلى السيد / السادة: <strong>${partyName}</strong></span>
                    <span>التاريخ: <strong>${new Date().toLocaleDateString('ar-EG')}</strong></span>
                </div>
            </div>

            <table id="invoicePrintTable" style="width:100%; border-collapse:collapse; text-align:center; table-layout:fixed;">
                <colgroup>
                    <col style="width: 7%;">
                    <col style="width: 41%;">
                    <col style="width: 11%;">
                    <col style="width: 13%;">
                    <col style="width: 12%;">
                    <col style="width: 16%;">
                </colgroup>
                <thead>
                    <tr style="background:#e2e8f0;">
                        <th style="border:2px solid #000; padding:14px 6px; font-size:19px;">م</th>
                        <th style="border:2px solid #000; padding:14px 10px; font-size:21px;">الصنف</th>
                        <th style="border:2px solid #000; padding:14px 8px; font-size:20px;">الكمية</th>
                        <th style="border:2px solid #000; padding:14px 8px; font-size:20px;">السعر</th>
                        <th style="border:2px solid #000; padding:14px 8px; font-size:19px;">الخصم</th>
                        <th style="border:2px solid #000; padding:14px 8px; font-size:21px;">الإجمالي</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>

            <div style="margin-top: 18px; border: 2.5px solid #000; border-radius: 8px; padding: 14px 18px; background: #f8fafc;">
                ${(invDiscCash > 0 || invDiscPct > 0) ? `<div style="display:flex; justify-content:space-between; font-size:18px; margin-bottom:6px;"><span>إجمالي الأصناف:</span><strong>${itemsSubtotal.toFixed(2)} ج.م</strong></div>` : ''}
                ${invDiscCash > 0 ? `<div style="display:flex; justify-content:space-between; font-size:18px; margin-bottom:6px;"><span>خصم خاص:</span><strong>-${invDiscCash.toFixed(2)} ج.م</strong></div>` : ''}
                ${invDiscPct > 0 ? `<div style="display:flex; justify-content:space-between; font-size:18px; margin-bottom:6px;"><span>خصم نسبة (${invDiscPct}%):</span><strong>-${invDiscPctValue.toFixed(2)} ج.م</strong></div>` : ''}
                <div style="display:flex; justify-content:space-between; align-items:center; font-size:24px; font-weight:900;">
                    <span>إجمالي عرض السعر:</span>
                    <span>${finalNetTotal.toFixed(2)} ج.م</span>
                </div>
            </div>
            <p style="text-align:center; margin-top:12px; font-size:14px; font-weight:bold;">* هذا المستند عرض سعر فقط ولا يُعد فاتورة بيع نهائية.</p>
        </div>
    `;

    setTimeout(() => window.print(), 100);
}

renderAll();
// --- زرار تغيير الرقم السري لوضع الكاشير ---
function changeCashierPin() {
    const savedPin = localStorage.getItem('erp_cashier_pin');
    if (savedPin) {
        const oldPin = prompt('🔒 أدخل الرقم السري الحالي:');
        if (oldPin === null) return;
        if (oldPin.trim() !== savedPin) return alert('❌ الرقم السري الحالي غير صحيح!');
    }
    const newPin = prompt('🔑 أدخل الرقم السري الجديد:');
    if (!newPin || !newPin.trim()) return;
    localStorage.setItem('erp_cashier_pin', newPin.trim());
    alert('✅ تم تغيير الرقم السري بنجاح!');
}

(function injectChangePinButton() {
    const backupBar = document.querySelector('.backup-actions');
    if (backupBar && !document.getElementById('btnChangeCashierPin')) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'btnChangeCashierPin';
        btn.innerHTML = '<i class="bi bi-key"></i> <span>تغيير الباسورد</span>';
        btn.onclick = changeCashierPin;
        backupBar.insertBefore(btn, backupBar.firstChild);
    }
})();
// =========================================================================
// أدوات التشغيل اليومي (تعليق الفاتورة + حاسبة الباقي + البحث الشامل + مفكرة المحل)
// =========================================================================

// --- 1. تعليق الفاتورة واسترجاعها (Hold / Park Sale Invoice) ---
let heldSalesInvoices = JSON.parse(localStorage.getItem('erp_held_sales')) || [];

function saveHeldSales() {
    localStorage.setItem('erp_held_sales', JSON.stringify(heldSalesInvoices));
    updateHeldSalesBadge();
}

function updateHeldSalesBadge() {
    const btn = document.getElementById('btnOpenHeldSales');
    if (btn) {
        btn.innerHTML = `<i class="bi bi-pause-circle"></i> المعلقات (${heldSalesInvoices.length})`;
    }
}

function holdCurrentSaleInvoice() {
    const items = carts.sale || [];
    if (!items.length) return alert('⚠️ الفاتورة فارغة، لا يوجد شيء لتعليقه!');

    const partyName = document.getElementById('saleParty').value.trim() || 'عميل نقدي';
    const note = prompt(`تعليق فاتورة (${partyName}) مؤقتاً:\nاكتب وصفاً مختصراً لتمييزها (اختياري):`, partyName);
    if (note === null) return;

    heldSalesInvoices.unshift({
        id: Date.now(),
        time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
        label: note.trim() || partyName,
        partyName: document.getElementById('saleParty').value,
        warehouse: document.getElementById('saleWarehouse').value,
        payment: document.getElementById('salePayment').value,
        invDiscCash: document.getElementById('saleInvDiscCash') ? document.getElementById('saleInvDiscCash').value : '0',
        invDiscPct: document.getElementById('saleInvDiscPct') ? document.getElementById('saleInvDiscPct').value : '0',
        items: JSON.parse(JSON.stringify(items))
    });

    // تفريغ الفاتورة الحالية من النظام لبدء فاتورة جديدة للعميل التالي
    const currentLedger = document.getElementById('saleLedger').value.trim() || '1';
    const existingIdx = invoices.findIndex(inv => inv.type === 'مبيعات' && String(inv.ledger).trim() === currentLedger);
    if (existingIdx !== -1) {
        revertInvoiceEffects(invoices[existingIdx]);
        invoices.splice(existingIdx, 1);
    }
    carts.sale = [];
    document.getElementById('saleParty').value = '';
    if (document.getElementById('salePaid')) document.getElementById('salePaid').value = '';
    if (document.getElementById('saleInvDiscCash')) document.getElementById('saleInvDiscCash').value = '0';
    if (document.getElementById('saleInvDiscPct')) document.getElementById('saleInvDiscPct').value = '0';
    localStorage.removeItem(`erp_draft_sale_${currentLedger}`);

    saveHeldSales();
    saveAll();
    renderCart('sale');
    alert('⏸️ تم تعليق الفاتورة بنجاح! يمكنك الآن خدمة العميل التالي.');
}

function openHeldSalesModal() {
    const modal = document.getElementById('partyModal');
    if (!modal) return;

    document.getElementById('modalPartyTitle').innerText = 'الفواتير المعلقة (قيد الانتظار)';
    document.getElementById('modalPartyPhone').innerText = `عدد الفواتير المعلقة: ${heldSalesInvoices.length}`;
    document.getElementById('modalPartySummary').innerHTML = `
        <span>اضغط "استرجاع الفاتورة" لفتحها واستكمال البيع فوراً</span>
    `;

    let rowsHtml = heldSalesInvoices.map(h => {
        const total = h.items.reduce((s, it) => s + (parseFloat(it.netTotal) || 0), 0);
        return `
            <tr>
                <td><strong>${h.time}</strong></td>
                <td><strong>${h.label}</strong></td>
                <td>${h.items.length} صنف</td>
                <td><strong>${total.toFixed(2)} ج.م</strong></td>
                <td>
                    <button class="btn-save" style="padding:5px 10px; font-size:0.82rem;" onclick="restoreHeldSale(${h.id})"><i class="bi bi-play-circle"></i> استرجاع الفاتورة</button>
                    <button class="btn-clear" style="padding:5px 8px; font-size:0.82rem;" onclick="deleteHeldSale(${h.id})"><i class="bi bi-trash"></i></button>
                </td>
            </tr>
        `;
    }).join('');

    document.getElementById('modalPartyDetails').innerHTML = `
        <table>
            <thead>
                <tr><th>الوقت</th><th>اسم العميل / الوصف</th><th>الأصناف</th><th>الإجمالي</th><th>إجراء</th></tr>
            </thead>
            <tbody>${rowsHtml || '<tr><td colspan="5" style="color:#64748b; padding:15px;">لا توجد فواتير معلقة حالياً.</td></tr>'}</tbody>
        </table>
    `;
    modal.style.display = 'flex';
}

function restoreHeldSale(id) {
    const idx = heldSalesInvoices.findIndex(h => h.id === id);
    if (idx === -1) return;

    if ((carts.sale || []).length > 0) {
        if (!confirm('⚠️ الفاتورة الحالية تحتوي على أصناف، هل تريد استبدالها بالفاتورة المعلقة؟')) return;
    }

    const held = heldSalesInvoices[idx];
    document.getElementById('saleParty').value = held.partyName || '';
    document.getElementById('saleWarehouse').value = held.warehouse || 'main';
    document.getElementById('salePayment').value = held.payment || 'cash';
    if (document.getElementById('saleInvDiscCash')) document.getElementById('saleInvDiscCash').value = held.invDiscCash || '0';
    if (document.getElementById('saleInvDiscPct')) document.getElementById('saleInvDiscPct').value = held.invDiscPct || '0';

    carts.sale = JSON.parse(JSON.stringify(held.items));
    heldSalesInvoices.splice(idx, 1);

    saveHeldSales();
    syncAutoPaidAmount('sale');
    syncCurrentInvoiceToSystem('sale');
    closeModal();
}

function deleteHeldSale(id) {
    if (!confirm('هل تريد حذف هذه الفاتورة المعلقة؟')) return;
    heldSalesInvoices = heldSalesInvoices.filter(h => h.id !== id);
    saveHeldSales();
    openHeldSalesModal();
}

// --- 2. حاسبة الباقي السريعة للعميل (Change Calculator) ---
function calculateCustomerChange() {
    const { finalNetTotal } = getInvoiceDiscountDetails('sale');
    if (finalNetTotal <= 0) return alert('⚠️ أضف أصنافاً في الفاتورة أولاً!');

    const received = parseFloat(prompt(`إجمالي الفاتورة المطلوب: ${finalNetTotal.toFixed(2)} ج.م\n\nأدخل المبلغ المدفوع من العميل (ج.م):`));
    if (isNaN(received) || received <= 0) return;

    const change = received - finalNetTotal;
    if (change < 0) {
        alert(`⚠️ المبلغ المدفوع (${received.toFixed(2)} ج.م) أقل من قيمة الفاتورة!\nالمتبقي على العميل: ${Math.abs(change).toFixed(2)} ج.م`);
    } else {
        alert(`✅ المطلوب: ${finalNetTotal.toFixed(2)} ج.م\n💵 المدفوع من العميل: ${received.toFixed(2)} ج.م\n\n💰 الباقي للعميل: ${change.toFixed(2)} ج.م`);
    }
}

(function injectSaleDailyTools() {
    const saleHeader = document.querySelector('#sales .section-header');
    if (!saleHeader) return;

    if (!document.getElementById('btnHoldSale')) {
        const holdBtn = document.createElement('button');
        holdBtn.type = 'button';
        holdBtn.id = 'btnHoldSale';
        holdBtn.className = 'btn-primary';
        holdBtn.style.background = '#d97706';
        holdBtn.innerHTML = '<i class="bi bi-pause-fill"></i> تعليق الفاتورة';
        holdBtn.onclick = holdCurrentSaleInvoice;
        saleHeader.appendChild(holdBtn);
    }

    if (!document.getElementById('btnOpenHeldSales')) {
        const listBtn = document.createElement('button');
        listBtn.type = 'button';
        listBtn.id = 'btnOpenHeldSales';
        listBtn.className = 'btn-primary';
        listBtn.style.background = '#b45309';
        listBtn.onclick = openHeldSalesModal;
        saleHeader.appendChild(listBtn);
        updateHeldSalesBadge();
    }

    if (!document.getElementById('btnCalcChange')) {
        const calcBtn = document.createElement('button');
        calcBtn.type = 'button';
        calcBtn.id = 'btnCalcChange';
        calcBtn.className = 'btn-save';
        calcBtn.style.background = '#0284c7';
        calcBtn.innerHTML = '<i class="bi bi-calculator"></i> حساب الباقي';
        calcBtn.onclick = calculateCustomerChange;
        saleHeader.appendChild(calcBtn);
    }
})();
// --- 3. البحث الشامل في كل فواتير المحل (بيع / شراء / مرتجعات) ---
function openGlobalInvoiceSearch() {
    const modal = document.getElementById('partyModal');
    if (!modal) return;

    document.getElementById('modalPartyTitle').innerText = 'البحث الشامل في جميع الفواتير';
    document.getElementById('modalPartyPhone').innerText = 'ابحث برقم الفاتورة، اسم العميل/المورد، التاريخ، أو اسم الصنف';
    document.getElementById('modalPartySummary').innerHTML = `
        <input type="text" id="globalInvSearchInput" placeholder="اكتب للبحث الفوري في كل الفواتير..." oninput="filterGlobalInvoices()" style="width:100%; max-width:450px; padding:8px 12px; border:2px solid #2563eb; border-radius:8px;">
    `;

    document.getElementById('modalPartyDetails').innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>النوع</th>
                    <th>رقم الفاتورة</th>
                    <th>التاريخ</th>
                    <th>العميل / المورد</th>
                    <th>الأصناف</th>
                    <th>الإجمالي</th>
                    <th>فتح الفاتورة</th>
                </tr>
            </thead>
            <tbody id="globalInvSearchBody"></tbody>
        </table>
    `;

    modal.style.display = 'flex';
    filterGlobalInvoices();
    setTimeout(() => {
        const inp = document.getElementById('globalInvSearchInput');
        if (inp) inp.focus();
    }, 100);
}

function filterGlobalInvoices() {
    const tbody = document.getElementById('globalInvSearchBody');
    if (!tbody) return;

    const qEl = document.getElementById('globalInvSearchInput');
    const q = qEl ? qEl.value.trim().toLowerCase() : '';

    const matched = (invoices || []).filter(inv => {
        if (!q) return true;
        const matchHeader = String(inv.ledger).toLowerCase().includes(q) ||
            String(inv.partyName).toLowerCase().includes(q) ||
            String(inv.type).toLowerCase().includes(q) ||
            String(inv.date).toLowerCase().includes(q);
        const matchItems = (inv.items || []).some(it =>
            String(it.name).toLowerCase().includes(q) || String(it.code).toLowerCase().includes(q)
        );
        return matchHeader || matchItems;
    });

    const typeToTabMap = {
        'مبيعات': { tab: 'sales', mode: 'sale' },
        'مشتريات': { tab: 'purchases', mode: 'purchase' },
        'مرتجع مبيعات': { tab: 'saleReturns', mode: 'saleReturn' },
        'مرتجع مشتريات': { tab: 'purchaseReturns', mode: 'purchaseReturn' }
    };

    tbody.innerHTML = matched.length ? matched.map(inv => {
        const itemsSummary = (inv.items || []).map(it => `${it.name} (${it.qty})`).join('، ');
        return `
            <tr>
                <td><strong>${inv.type}</strong></td>
                <td><strong style="color:#1e3a8a;">#${inv.ledger}</strong></td>
                <td>${inv.date}</td>
                <td><strong>${inv.partyName}</strong></td>
                <td style="font-size:0.85rem; max-width:250px;">${itemsSummary}</td>
                <td><strong>${(parseFloat(inv.total) || 0).toFixed(2)} ج.م</strong></td>
                <td><button class="btn-primary" style="padding:5px 10px; font-size:0.82rem;" onclick="jumpToInvoice('${inv.type}', '${inv.ledger}')"><i class="bi bi-box-arrow-up-left"></i> فتح</button></td>
            </tr>
        `;
    }).join('') : '<tr><td colspan="7" style="color:#64748b; padding:15px;">لا توجد فواتير مطابقة للبحث.</td></tr>';
}

function jumpToInvoice(invType, ledger) {
    const map = {
        'مبيعات': { tab: 'sales', mode: 'sale' },
        'مشتريات': { tab: 'purchases', mode: 'purchase' },
        'مرتجع مبيعات': { tab: 'saleReturns', mode: 'saleReturn' },
        'مرتجع مشتريات': { tab: 'purchaseReturns', mode: 'purchaseReturn' }
    };
    const target = map[invType];
    if (!target) return;

    closeModal();
    const tabBtn = document.querySelector(`.tab-btn[onclick*="'${target.tab}'"]`);
    if (tabBtn) openTab(target.tab, tabBtn);

    const ledgerInput = document.getElementById(`${target.mode}Ledger`);
    if (ledgerInput) {
        ledgerInput.value = ledger;
        loadPageToCart(target.mode);
    }
}

// --- 4. مفكرة وملاحظات المحل اليومية (Shop Notes / To-Do) ---
let shopDailyNotes = JSON.parse(localStorage.getItem('erp_shop_notes')) || [];

function saveShopNotes() {
    localStorage.setItem('erp_shop_notes', JSON.stringify(shopDailyNotes));
    updateShopNotesBadge();
}

function updateShopNotesBadge() {
    const btn = document.getElementById('btnShopNotesModal');
    const pendingCount = shopDailyNotes.filter(n => !n.done).length;
    if (btn) {
        btn.innerHTML = `<i class="bi bi-journal-text"></i> <span>مفكرة المحل (${pendingCount})</span>`;
    }
}

function openShopNotesManager() {
    const modal = document.getElementById('partyModal');
    if (!modal) return;

    document.getElementById('modalPartyTitle').innerText = 'مفكرة وتنبيهات المحل اليومية';
    document.getElementById('modalPartyPhone').innerText = 'سجّل طلبات البضاعة، مواعيد المندوبين، أو أي ملاحظات مهمة';
    document.getElementById('modalPartySummary').innerHTML = `
        <button type="button" class="btn-save" style="padding:6px 14px;" onclick="addNewShopNote()"><i class="bi bi-plus-circle"></i> إضافة ملاحظة جديدة</button>
    `;

    let rowsHtml = shopDailyNotes.map(n => `
        <tr style="background:${n.done ? '#f8fafc' : '#fff'}; opacity:${n.done ? '0.65' : '1'};">
            <td>${n.date}</td>
            <td style="text-align:right; text-decoration:${n.done ? 'line-through' : 'none'};"><strong>${n.text}</strong></td>
            <td>
                <button class="btn-save" style="padding:4px 9px; font-size:0.8rem;" onclick="toggleShopNoteDone(${n.id})">${n.done ? 'تراجع' : '✅ تم'}</button>
                <button class="btn-clear" style="padding:4px 8px; font-size:0.8rem;" onclick="deleteShopNote(${n.id})"><i class="bi bi-trash"></i></button>
            </td>
        </tr>
    `).join('');

    document.getElementById('modalPartyDetails').innerHTML = `
        <table>
            <thead>
                <tr><th style="width:110px;">التاريخ</th><th>الملاحظة / التذكير</th><th style="width:130px;">إجراء</th></tr>
            </thead>
            <tbody>${rowsHtml || '<tr><td colspan="3" style="color:#64748b; padding:15px;">المفكرة فارغة حالياً.</td></tr>'}</tbody>
        </table>
    `;
    modal.style.display = 'flex';
}

function addNewShopNote() {
    const text = prompt('اكتب الملاحظة أو التذكير:');
    if (!text || !text.trim()) return;
    shopDailyNotes.unshift({
        id: Date.now(),
        date: new Date().toLocaleDateString('ar-EG'),
        text: text.trim(),
        done: false
    });
    saveShopNotes();
    openShopNotesManager();
}

function toggleShopNoteDone(id) {
    const note = shopDailyNotes.find(n => n.id === id);
    if (note) note.done = !note.done;
    saveShopNotes();
    openShopNotesManager();
}

function deleteShopNote(id) {
    shopDailyNotes = shopDailyNotes.filter(n => n.id !== id);
    saveShopNotes();
    openShopNotesManager();
}

(function injectTopDailyUtilityButtons() {
    const backupBar = document.querySelector('.backup-actions');
    if (!backupBar) return;

    if (!document.getElementById('btnGlobalInvSearch')) {
        const searchBtn = document.createElement('button');
        searchBtn.type = 'button';
        searchBtn.id = 'btnGlobalInvSearch';
        searchBtn.innerHTML = '<i class="bi bi-search"></i> <span>بحث الفواتير</span>';
        searchBtn.onclick = openGlobalInvoiceSearch;
        backupBar.insertBefore(searchBtn, backupBar.firstChild);
    }

    if (!document.getElementById('btnShopNotesModal')) {
        const notesBtn = document.createElement('button');
        notesBtn.type = 'button';
        notesBtn.id = 'btnShopNotesModal';
        notesBtn.onclick = openShopNotesManager;
        backupBar.insertBefore(notesBtn, backupBar.firstChild);
        updateShopNotesBadge();
    }
})();
// --- فصل زراير نسخ واستعادة لوحدهم ونقل أدوات الإدارة لشريط مستقل ومنظم ---
(function separateBackupFromUtilityButtons() {
    const topBar = document.querySelector('.top-bar');
    const backupBar = document.querySelector('.backup-actions');
    if (!topBar || !backupBar) return;

    const utilityIds = [
        'btnShopNotesModal',
        'btnGlobalInvSearch',
        'btnChangeCashierPin',
        'btnCashierModeToggle',
        'btnInstallmentsModal',
        'btnCompanySettings'
    ];

    const foundBtns = utilityIds
        .map(id => document.getElementById(id))
        .filter(Boolean);

    if (foundBtns.length === 0) return;

    let subBar = document.getElementById('smartToolsSubBar');
    if (!subBar) {
        subBar = document.createElement('div');
        subBar.id = 'smartToolsSubBar';
        subBar.style.cssText = `
            width: 100%;
            background: rgba(15, 23, 42, 0.35);
            padding: 8px 16px;
            border-radius: 10px;
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            justify-content: center;
            align-items: center;
            border-top: 1px solid rgba(255, 255, 255, 0.14);
            margin-top: 4px;
        `;
        topBar.appendChild(subBar);
    }

    foundBtns.forEach(btn => {
        btn.style.cssText = `
            background: rgba(255, 255, 255, 0.14);
            border: 1px solid rgba(255, 255, 255, 0.22);
            color: #ffffff;
            padding: 6px 12px;
            border-radius: 8px;
            font-size: 0.84rem;
            display: inline-flex;
            align-items: center;
            gap: 5px;
        `;
        subBar.appendChild(btn);
    });
})();
// --- ضبط طباعة محضر جرد المخازن لتكون بنفس الشكل الكبير والواضح لطباعة الفواتير والمشتريات ---
printInventoryAudit = function() {
    const inputs = Array.from(document.querySelectorAll('.audit-actual-input'));
    if (!inputs.length) return alert('⚠️ لا توجد أصناف في محضر الجرد لطباعتها!');

    setDynamicPageRule(`
        @page { size: A4 portrait; margin: 6mm; }
        #auditPrintTable {
            width: 100% !important;
            border-collapse: collapse !important;
            table-layout: fixed !important;
        }
        #auditPrintTable thead { display: table-header-group !important; }
        #auditPrintTable tr { page-break-inside: avoid !important; break-inside: avoid !important; }
    `);

    const whSelect = document.getElementById('auditWarehouseSelect');
    const whText = whSelect ? whSelect.options[whSelect.selectedIndex].text : 'المخزن الرئيسي';
    const shText = document.getElementById('auditTotalShortage') ? document.getElementById('auditTotalShortage').innerText : '0.00 ج.م';
    const suText = document.getElementById('auditTotalSurplus') ? document.getElementById('auditTotalSurplus').innerText : '0.00 ج.م';
    const netText = document.getElementById('auditNetDiff') ? document.getElementById('auditNetDiff').innerText : '0.00 ج.م';

    const rowsHtml = inputs.map((inp, idx) => {
        const code = inp.getAttribute('data-code');
        const prod = products.find(p => String(p.code) === String(code));
        const name = prod ? prod.name : code;
        const bookQty = parseFloat(inp.getAttribute('data-book')) || 0;
        const actualQty = parseFloat(inp.value) || 0;
        const diffCell = document.getElementById(`audit_diff_${code}`);
        const valCell = document.getElementById(`audit_val_${code}`);
        const diffText = diffCell ? diffCell.innerText : 'متطابق (0)';
        const valText = valCell ? valCell.innerText : '0.00 ج.م';

        return `
            <tr>
                <td style="border:2px solid #000; padding:15px 6px; font-size:18px; font-weight:bold;">${idx + 1}</td>
                <td style="border:2px solid #000; padding:15px 6px; font-size:18px; font-weight:bold;">${code}</td>
                <td style="border:2px solid #000; padding:15px 10px; font-size:20px; font-weight:900; text-align:right; word-wrap:break-word; line-height:1.4;">${name}</td>
                <td style="border:2px solid #000; padding:15px 6px; font-size:19px; font-weight:bold;">${bookQty}</td>
                <td style="border:2px solid #000; padding:15px 6px; font-size:20px; font-weight:900;">${actualQty}</td>
                <td style="border:2px solid #000; padding:15px 6px; font-size:18px; font-weight:bold;">${diffText}</td>
                <td style="border:2px solid #000; padding:15px 6px; font-size:19px; font-weight:900;">${valText}</td>
            </tr>
        `;
    }).join('');

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `
        <div style="width:100%; font-family:Tahoma, Arial, sans-serif; color:#000; box-sizing:border-box;">
            <div style="text-align:center; border-bottom: 2.5px solid #000; padding-bottom: 10px; margin-bottom: 14px;">
                <h1 style="margin:0; font-size: 27px; font-weight: 900;">${COMPANY_INFO.name}</h1>
                <p style="margin:5px 0 0 0; font-size: 17px;">إدارة: <strong>${COMPANY_INFO.owner}</strong> | تليفون: <strong>${COMPANY_INFO.phone}</strong></p>
            </div>

            <div style="text-align:center; margin-bottom:14px;">
                <h2 style="margin:0 0 8px 0; font-size:23px; text-decoration:underline;">محضر جرد المخازن</h2>
                <div style="display:flex; justify-content:space-between; flex-wrap:wrap; font-size:17px; background:#f1f5f9; padding:10px 14px; border:1.5px solid #000; border-radius:6px;">
                    <span>المخزن: <strong>${whText}</strong></span>
                    <span>عدد الأصناف: <strong>${inputs.length}</strong></span>
                    <span>التاريخ: <strong>${new Date().toLocaleDateString('ar-EG')}</strong></span>
                </div>
            </div>

            <table id="auditPrintTable" style="width:100%; border-collapse:collapse; text-align:center; table-layout:fixed;">
                <colgroup>
                    <col style="width: 6%;">
                    <col style="width: 11%;">
                    <col style="width: 32%;">
                    <col style="width: 11%;">
                    <col style="width: 11%;">
                    <col style="width: 14%;">
                    <col style="width: 15%;">
                </colgroup>
                <thead>
                    <tr style="background:#e2e8f0;">
                        <th style="border:2px solid #000; padding:14px 6px; font-size:18px;">م</th>
                        <th style="border:2px solid #000; padding:14px 6px; font-size:18px;">الكود</th>
                        <th style="border:2px solid #000; padding:14px 10px; font-size:20px;">الصنف</th>
                        <th style="border:2px solid #000; padding:14px 6px; font-size:18px;">الدفتري</th>
                        <th style="border:2px solid #000; padding:14px 6px; font-size:19px;">الفعلي</th>
                        <th style="border:2px solid #000; padding:14px 6px; font-size:18px;">الفرق</th>
                        <th style="border:2px solid #000; padding:14px 6px; font-size:19px;">القيمة</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>

            <div style="margin-top: 18px; border: 2.5px solid #000; border-radius: 8px; padding: 16px 20px; background: #f8fafc; page-break-inside: avoid; break-inside: avoid;">
                <div style="display:flex; justify-content:space-between; font-size:19px; margin-bottom:8px; color:#b91c1c;">
                    <span>إجمالي قيمة العجز:</span>
                    <strong>${shText}</strong>
                </div>
                <div style="display:flex; justify-content:space-between; font-size:19px; margin-bottom:10px; color:#15803d;">
                    <span>إجمالي قيمة الزيادة:</span>
                    <strong>${suText}</strong>
                </div>
                <hr style="border:none; border-top:2px solid #000; margin:10px 0;">
                <div style="display:flex; justify-content:space-between; align-items:center; font-size:24px; font-weight:900;">
                    <span>صافي فرق الجرد:</span>
                    <span>${netText}</span>
                </div>
            </div>
        </div>
    `;

    setTimeout(() => window.print(), 100);
};
// --- إضافة زرار حذف لسجل محاضر الجرد السابقة وعكس تأثيرها على المخزن والخزينة ---
function deleteAuditHistoryRecord(index) {
    const rec = auditRecords[index];
    if (!rec) return;

    if (!confirm(`⚠️ هل تريد حذف سجل الجرد للصنف "${rec.name}" (${rec.status}) وعكس تأثيره على المخزن والخزينة؟`)) return;

    // 1. عكس الكمية في المخزن
    const prod = products.find(p => String(p.code) === String(rec.code));
    if (prod) {
        const diff = (parseFloat(rec.actualQty) || 0) - (parseFloat(rec.bookQty) || 0);
        if (rec.warehouse === 'المخزن الرئيسي') {
            prod.stockMain = (prod.stockMain || 0) - diff;
        } else {
            prod.stockSub = (prod.stockSub || 0) - diff;
        }
    }

    // 2. حذف حركة العجز أو الزيادة المقابلة من الخزينة
    if (rec.moneyDiff > 0 && Array.isArray(treasury.transactions)) {
        const expectedType = rec.isShortage ? 'مصروفات' : 'إيداع';
        const trIdx = treasury.transactions.findIndex(t =>
            t.type === expectedType &&
            Math.abs((parseFloat(t.amount) || 0) - rec.moneyDiff) < 0.01 &&
            String(t.note || '').includes(rec.name) &&
            String(t.note || '').includes('جرد مخزن')
        );
        if (trIdx !== -1) {
            treasury.transactions.splice(trIdx, 1);
        }
    }

    // 3. حذف السجل من أرشيف الجرد وحفظ التغييرات
    auditRecords.splice(index, 1);
    localStorage.setItem('erp_audit_records', JSON.stringify(auditRecords));

    saveAll();
    renderInventoryAuditTable();
    renderAuditHistory();
    alert('✅ تم حذف سجل الجرد وعكس تأثيره من المخزن والخزينة بنجاح!');
}

renderAuditHistory = function() {
    const tbody = document.getElementById('auditHistoryBody');
    if (!tbody) return;

    // إضافة عمود "حذف" في رأس الجدول تلقائياً إذا لم يكن موجوداً
    const table = tbody.closest('table');
    if (table) {
        const headRow = table.querySelector('thead tr');
        if (headRow && !headRow.querySelector('.audit-del-th')) {
            const th = document.createElement('th');
            th.className = 'audit-del-th';
            th.innerText = 'حذف';
            headRow.appendChild(th);
        }
    }

    tbody.innerHTML = auditRecords.length ? auditRecords.map((a, idx) => {
        const statusColor = a.isShortage ? '#dc2626' : '#16a34a';
        const sign = a.isShortage ? '-' : '+';
        return `
            <tr>
                <td>${a.date}</td>
                <td>${a.warehouse}</td>
                <td>${a.code}</td>
                <td><strong>${a.name}</strong></td>
                <td>${a.bookQty}</td>
                <td><strong>${a.actualQty}</strong></td>
                <td style="color:${statusColor}; font-weight:bold;">${a.status}</td>
                <td style="color:${statusColor}; font-weight:bold;">${sign}${a.moneyDiff.toFixed(2)} ج.م</td>
                <td><button type="button" class="btn-clear" style="padding:4px 9px; font-size:0.82rem;" onclick="deleteAuditHistoryRecord(${idx})"><i class="bi bi-trash"></i> حذف</button></td>
            </tr>
        `;
    }).join('') : '<tr><td colspan="9" style="color:#64748b; padding:15px;">لا توجد محاضر جرد معتمدة سابقة.</td></tr>';
};

renderAuditHistory();
// --- تفعيل (تعليق البند + حساب الباقي للبند + عرض سعر للبند) لكل سطر في جدول المبيعات ---
let heldSaleItems = JSON.parse(localStorage.getItem('erp_held_sale_items')) || [];

function saveHeldSaleItems() {
    localStorage.setItem('erp_held_sale_items', JSON.stringify(heldSaleItems));
    const badge = document.getElementById('btnOpenHeldSales');
    if (badge) {
        badge.innerHTML = `<i class="bi bi-pause-circle"></i> البنود المعلقة (${heldSaleItems.length})`;
    }
}

// 1. تعليق بند واحد من فاتورة المبيعات
function holdSingleSaleItem(index) {
    const item = (carts.sale || [])[index];
    if (!item) return;

    const partyName = document.getElementById('saleParty').value.trim() || 'عميل نقدي';
    const note = prompt(`تعليق الصنف "${item.name}" (الكمية: ${item.qty}):\nاكتب اسم العميل أو ملاحظة لتمييزه:`, partyName);
    if (note === null) return;

    heldSaleItems.unshift({
        id: Date.now() + Math.random(),
        time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
        customer: note.trim() || partyName,
        item: JSON.parse(JSON.stringify(item))
    });

    carts.sale.splice(index, 1);
    saveHeldSaleItems();
    syncAutoPaidAmount('sale');
    syncCurrentInvoiceToSystem('sale');
    alert(`⏸️ تم تعليق الصنف "${item.name}" بنجاح!`);
}

// فتح قائمة البنود المعلقة لاسترجاع أي بند
openHeldSalesModal = function() {
    const modal = document.getElementById('partyModal');
    if (!modal) return;

    document.getElementById('modalPartyTitle').innerText = 'البنود والأصناف المعلقة (قيد الانتظار)';
    document.getElementById('modalPartyPhone').innerText = `عدد البنود المعلقة: ${heldSaleItems.length}`;
    document.getElementById('modalPartySummary').innerHTML = `
        <span>اضغط "إدراج" لإرجاع البند لفاتورة المبيعات الحالية</span>
    `;

    let rowsHtml = heldSaleItems.map(h => `
        <tr>
            <td><strong>${h.time}</strong></td>
            <td><strong>${h.customer}</strong></td>
            <td><strong>${h.item.name}</strong></td>
            <td>${h.item.qty}</td>
            <td><strong>${(parseFloat(h.item.netTotal) || 0).toFixed(2)} ج.م</strong></td>
            <td>
                <button class="btn-save" style="padding:4px 9px; font-size:0.8rem;" onclick="restoreSingleHeldItem(${h.id})"><i class="bi bi-play-circle"></i> إدراج</button>
                <button class="btn-clear" style="padding:4px 8px; font-size:0.8rem;" onclick="deleteSingleHeldItem(${h.id})"><i class="bi bi-trash"></i></button>
            </td>
        </tr>
    `).join('');

    document.getElementById('modalPartyDetails').innerHTML = `
        <table>
            <thead>
                <tr><th>الوقت</th><th>العميل / الملاحظة</th><th>الصنف</th><th>الكمية</th><th>الصافي</th><th>إجراء</th></tr>
            </thead>
            <tbody>${rowsHtml || '<tr><td colspan="6" style="color:#64748b; padding:15px;">لا توجد بنود معلقة حالياً.</td></tr>'}</tbody>
        </table>
    `;
    modal.style.display = 'flex';
};

function restoreSingleHeldItem(id) {
    const idx = heldSaleItems.findIndex(h => h.id === id);
    if (idx === -1) return;

    const held = heldSaleItems[idx];
    carts.sale.push(JSON.parse(JSON.stringify(held.item)));
    heldSaleItems.splice(idx, 1);

    saveHeldSaleItems();
    syncAutoPaidAmount('sale');
    syncCurrentInvoiceToSystem('sale');
    openHeldSalesModal();
}

function deleteSingleHeldItem(id) {
    if (!confirm('هل تريد حذف هذا البند المعلق؟')) return;
    heldSaleItems = heldSaleItems.filter(h => h.id !== id);
    saveHeldSaleItems();
    openHeldSalesModal();
}

// 2. حساب الباقي لبند واحد
function calcSingleSaleItemChange(index) {
    const item = (carts.sale || [])[index];
    if (!item) return;

    const itemTotal = parseFloat(item.netTotal) || 0;
    const received = parseFloat(prompt(`الصنف: ${item.name} (الكمية: ${item.qty})\nالمطلوب لهذا البند: ${itemTotal.toFixed(2)} ج.م\n\nأدخل المبلغ المدفوع من العميل:`));
    if (isNaN(received) || received <= 0) return;

    const change = received - itemTotal;
    if (change < 0) {
        alert(`⚠️ المبلغ المدفوع (${received.toFixed(2)} ج.م) أقل من قيمة البند!\nالمتبقي: ${Math.abs(change).toFixed(2)} ج.م`);
    } else {
        alert(`✅ البند: ${item.name}\n💵 المطلوب: ${itemTotal.toFixed(2)} ج.م\n💳 المدفوع: ${received.toFixed(2)} ج.م\n\n💰 الباقي للعميل: ${change.toFixed(2)} ج.م`);
    }
}
// 3. طباعة عرض سعر لبند واحد
function printSingleSaleItemQuotation(index) {
    const item = (carts.sale || [])[index];
    if (!item) return;

    setDynamicPageRule(`
        @page { size: A4 portrait; margin: 8mm; }
        #invoicePrintTable { width: 100% !important; border-collapse: collapse !important; table-layout: fixed !important; }
    `);

    const partyName = document.getElementById('saleParty').value.trim() || 'عميل كريم';

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);
    printDiv.innerHTML = `
        <div style="width:100%; font-family:Tahoma, Arial, sans-serif; color:#000; box-sizing:border-box;">
            <div style="text-align:center; border-bottom: 2.5px solid #000; padding-bottom: 10px; margin-bottom: 14px;">
                <h1 style="margin:0; font-size: 27px; font-weight: 900;">${COMPANY_INFO.name}</h1>
                <p style="margin:5px 0 0 0; font-size: 17px;">إدارة: <strong>${COMPANY_INFO.owner}</strong> | تليفون: <strong>${COMPANY_INFO.phone}</strong></p>
            </div>

            <div style="text-align:center; margin-bottom:14px;">
                <h2 style="margin:0 0 8px 0; font-size:24px; background:#e2e8f0; padding:6px; border:2px solid #000;">عرض سعر صنف (Quotation)</h2>
                <div style="display:flex; justify-content:space-between; font-size:17px; padding:8px 12px; border:1.5px solid #000;">
                    <span>مُقدّم إلى: <strong>${partyName}</strong></span>
                    <span>التاريخ: <strong>${new Date().toLocaleDateString('ar-EG')}</strong></span>
                </div>
            </div>

            <table id="invoicePrintTable" style="width:100%; border-collapse:collapse; text-align:center; table-layout:fixed;">
                <colgroup>
                    <col style="width: 14%;">
                    <col style="width: 40%;">
                    <col style="width: 11%;">
                    <col style="width: 12%;">
                    <col style="width: 10%;">
                    <col style="width: 13%;">
                </colgroup>
                <thead>
                    <tr style="background:#e2e8f0;">
                        <th style="border:2px solid #000; padding:14px 6px; font-size:19px;">الكود</th>
                        <th style="border:2px solid #000; padding:14px 10px; font-size:21px;">الصنف</th>
                        <th style="border:2px solid #000; padding:14px 8px; font-size:20px;">الكمية</th>
                        <th style="border:2px solid #000; padding:14px 8px; font-size:20px;">السعر</th>
                        <th style="border:2px solid #000; padding:14px 8px; font-size:19px;">الخصم</th>
                        <th style="border:2px solid #000; padding:14px 8px; font-size:21px;">الصافي</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td style="border:2px solid #000; padding:15px 6px; font-size:18px; font-weight:bold;">${item.code}</td>
                        <td style="border:2px solid #000; padding:15px 10px; font-size:21px; font-weight:900; text-align:right;">${item.name}</td>
                        <td style="border:2px solid #000; padding:15px 8px; font-size:21px; font-weight:900;">${item.qty}</td>
                        <td style="border:2px solid #000; padding:15px 8px; font-size:20px; font-weight:bold;">${item.price.toFixed(2)}</td>
                        <td style="border:2px solid #000; padding:15px 8px; font-size:19px; font-weight:bold;">${(item.discount || 0).toFixed(2)}</td>
                        <td style="border:2px solid #000; padding:15px 8px; font-size:21px; font-weight:900;">${item.netTotal.toFixed(2)}</td>
                    </tr>
                </tbody>
            </table>

            <div style="margin-top: 18px; border: 2.5px solid #000; border-radius: 8px; padding: 14px 18px; background: #f8fafc;">
                <div style="display:flex; justify-content:space-between; align-items:center; font-size:24px; font-weight:900;">
                    <span>إجمالي عرض السعر:</span>
                    <span>${item.netTotal.toFixed(2)} ج.م</span>
                </div>
            </div>
        </div>
    `;

    setTimeout(() => window.print(), 100);
}

// تحديث جدول المبيعات لإظهار أزرار (تعليق / باقي / عرض سعر) بجانب كل بند
const _prevRenderCartForItemTools = renderCart;
renderCart = function(mode) {
    if (mode !== 'sale') return _prevRenderCartForItemTools(mode);

    const tbody = document.getElementById('saleItemsBody');
    if (!tbody) return;

    const table = tbody.closest('table');
    if (table) {
        const headRow = table.querySelector('thead tr');
        if (headRow && !headRow.querySelector('.sale-item-tools-th')) {
            const th = document.createElement('th');
            th.className = 'sale-item-tools-th';
            th.innerText = 'أدوات البند';
            headRow.appendChild(th);
        }
    }

    tbody.innerHTML = (carts.sale || []).map((item, index) => `
        <tr>
            <td>${item.code}</td>
            <td><strong>${item.name}</strong></td>
            <td>${item.qty}</td>
            <td>${item.price.toFixed(2)}</td>
            <td>${item.discount.toFixed(2)}</td>
            <td><strong>${item.netTotal.toFixed(2)}</strong></td>
            <td><button class="btn-primary" style="padding:4px 8px;" onclick="editCartItem('sale', ${index})" title="تعديل البند"><i class="bi bi-pencil-square"></i></button></td>
            <td><button class="btn-clear" style="padding:4px 8px;" onclick="removeCartItem('sale', ${index})" title="حذف البند"><i class="bi bi-trash"></i></button></td>
            <td>
                <div style="display:flex; gap:4px; justify-content:center; flex-wrap:wrap;">
                    <button type="button" class="btn-primary" style="padding:4px 7px; font-size:0.78rem; background:#d97706;" onclick="holdSingleSaleItem(${index})">تعليق</button>
                    <button type="button" class="btn-save" style="padding:4px 7px; font-size:0.78rem; background:#0284c7;" onclick="calcSingleSaleItemChange(${index})">باقي</button>
                    <button type="button" class="btn-primary" style="padding:4px 7px; font-size:0.78rem; background:#7c3aed;" onclick="printSingleSaleItemQuotation(${index})">عرض سعر</button>
                </div>
            </td>
        </tr>
    `).join('');

    updateFooterTotals();
};

['btnHoldSale', 'btnCalcChange', 'btnPrintQuotation'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
});
saveHeldSaleItems();
renderCart('sale');
// --- إصلاح عرض واسترجاع جميع البنود والفواتير المعلقة بضغطة واحدة ---
function getAllCombinedHeldItems() {
    const legacyInvoices = JSON.parse(localStorage.getItem('erp_held_sales')) || [];
    let combined = [...(heldSaleItems || [])];

    // تحويل أي فاتورة معلقة قديمة لبنود تظهر في نفس القائمة
    if (legacyInvoices.length > 0) {
        legacyInvoices.forEach(inv => {
            (inv.items || []).forEach(it => {
                combined.push({
                    id: Date.now() + Math.random(),
                    time: inv.time || '-',
                    customer: inv.label || inv.partyName || 'عميل نقدي',
                    item: it
                });
            });
        });
        heldSaleItems = combined;
        localStorage.setItem('erp_held_sale_items', JSON.stringify(heldSaleItems));
        localStorage.removeItem('erp_held_sales');
    }
    return heldSaleItems;
}

saveHeldSaleItems = function() {
    localStorage.setItem('erp_held_sale_items', JSON.stringify(heldSaleItems));
    const badge = document.getElementById('btnOpenHeldSales');
    if (badge) {
        badge.innerHTML = `<i class="bi bi-pause-circle"></i> البنود المعلقة (${heldSaleItems.length})`;
    }
};

openHeldSalesModal = function() {
    const modal = document.getElementById('partyModal');
    if (!modal) return alert('⚠️ نافذة العرض غير موجودة!');

    const list = getAllCombinedHeldItems();

    document.getElementById('modalPartyTitle').innerText = 'البنود والأصناف المعلقة (قيد الانتظار)';
    document.getElementById('modalPartyPhone').innerText = `عدد البنود المعلقة: ${list.length}`;
    document.getElementById('modalPartySummary').innerHTML = `
        <span>اضغط "إدراج في الفاتورة" لإرجاع البند لفاتورة المبيعات الحالية</span>
    `;

    let rowsHtml = list.map((h, idx) => `
        <tr>
            <td><strong>${h.time || '-'}</strong></td>
            <td><strong>${h.customer || 'عميل نقدي'}</strong></td>
            <td><strong>${h.item.name}</strong></td>
            <td>${h.item.qty}</td>
            <td><strong>${(parseFloat(h.item.netTotal) || 0).toFixed(2)} ج.م</strong></td>
            <td>
                <button type="button" class="btn-save" style="padding:5px 10px; font-size:0.82rem;" onclick="restoreSingleHeldItemByIndex(${idx})"><i class="bi bi-play-circle"></i> إدراج في الفاتورة</button>
                <button type="button" class="btn-clear" style="padding:5px 8px; font-size:0.82rem;" onclick="deleteSingleHeldItemByIndex(${idx})"><i class="bi bi-trash"></i></button>
            </td>
        </tr>
    `).join('');

    document.getElementById('modalPartyDetails').innerHTML = `
        <table>
            <thead>
                <tr><th>الوقت</th><th>العميل / الملاحظة</th><th>الصنف</th><th>الكمية</th><th>الصافي</th><th>إجراء</th></tr>
            </thead>
            <tbody>${rowsHtml || '<tr><td colspan="6" style="color:#64748b; padding:15px;">لا توجد بنود معلقة حالياً.</td></tr>'}</tbody>
        </table>
    `;
    modal.style.display = 'flex';
};

function restoreSingleHeldItemByIndex(idx) {
    const held = heldSaleItems[idx];
    if (!held) return;

    carts.sale.push(JSON.parse(JSON.stringify(held.item)));
    heldSaleItems.splice(idx, 1);

    saveHeldSaleItems();
    syncAutoPaidAmount('sale');
    syncCurrentInvoiceToSystem('sale');
    openHeldSalesModal();
}

function deleteSingleHeldItemByIndex(idx) {
    if (!confirm('هل تريد حذف هذا البند المعلق؟')) return;
    heldSaleItems.splice(idx, 1);
    saveHeldSaleItems();
    openHeldSalesModal();
}

getAllCombinedHeldItems();
saveHeldSaleItems();
// --- حل نهائي ومستقل لعرض واسترجاع البنود المعلقة في نافذة خاصة بها ---
function showIndependentHeldItemsModal() {
    getAllCombinedHeldItems();

    let modal = document.getElementById('independentHeldModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'independentHeldModal';
        modal.style.cssText = 'display:none; position:fixed; inset:0; background:rgba(15,23,42,0.72); z-index:99999; justify-content:center; align-items:center; padding:12px;';
        document.body.appendChild(modal);
    }

    const rowsHtml = (heldSaleItems || []).map((h, idx) => `
        <tr>
            <td style="padding:10px; border-bottom:1px solid #e2e8f0;">${h.time || '-'}</td>
            <td style="padding:10px; border-bottom:1px solid #e2e8f0;"><strong>${h.customer || 'عميل نقدي'}</strong></td>
            <td style="padding:10px; border-bottom:1px solid #e2e8f0;"><strong>${h.item ? h.item.name : '-'}</strong></td>
            <td style="padding:10px; border-bottom:1px solid #e2e8f0;">${h.item ? h.item.qty : 0}</td>
            <td style="padding:10px; border-bottom:1px solid #e2e8f0; color:#16a34a; font-weight:bold;">${h.item ? (parseFloat(h.item.netTotal) || 0).toFixed(2) : '0.00'} ج.م</td>
            <td style="padding:10px; border-bottom:1px solid #e2e8f0;">
                <button type="button" class="btn-save" style="padding:5px 10px; font-size:0.82rem;" onclick="restoreHeldAndRefresh(${idx})"><i class="bi bi-play-circle"></i> إدراج في الفاتورة</button>
                <button type="button" class="btn-clear" style="padding:5px 8px; font-size:0.82rem;" onclick="deleteHeldAndRefresh(${idx})"><i class="bi bi-trash"></i></button>
            </td>
        </tr>
    `).join('');

    modal.innerHTML = `
        <div style="background:#fff; width:95%; max-width:850px; max-height:85vh; overflow-y:auto; border-radius:14px; padding:20px; position:relative; box-shadow:0 15px 35px rgba(0,0,0,0.3); direction:rtl;">
            <button type="button" onclick="document.getElementById('independentHeldModal').style.display='none'" style="position:absolute; left:16px; top:14px; background:#ef4444; color:#fff; border:none; border-radius:8px; padding:4px 12px; font-size:1.1rem; cursor:pointer;">×</button>
            <h3 style="color:#1e3a8a; margin-bottom:6px;"><i class="bi bi-pause-circle-fill"></i> البنود والأصناف المعلقة (${heldSaleItems.length})</h3>
            <p style="color:#64748b; font-size:0.9rem; margin-bottom:14px;">اضغط "إدراج في الفاتورة" لإرجاع الصنف لفاتورة المبيعات الحالية فوراً</p>
            <table style="width:100%; border-collapse:collapse; text-align:center;">
                <thead>
                    <tr style="background:#1e293b; color:#fff;">
                        <th style="padding:10px;">الوقت</th>
                        <th style="padding:10px;">العميل / الملاحظة</th>
                        <th style="padding:10px;">الصنف</th>
                        <th style="padding:10px;">الكمية</th>
                        <th style="padding:10px;">الصافي</th>
                        <th style="padding:10px;">إجراء</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml || '<tr><td colspan="6" style="padding:20px; color:#64748b; font-weight:bold;">لا توجد بنود معلقة حالياً.</td></tr>'}
                </tbody>
            </table>
        </div>
    `;

    modal.style.display = 'flex';
}

function restoreHeldAndRefresh(idx) {
    const held = heldSaleItems[idx];
    if (!held || !held.item) return;

    carts.sale.push(JSON.parse(JSON.stringify(held.item)));
    heldSaleItems.splice(idx, 1);

    saveHeldSaleItems();
    syncAutoPaidAmount('sale');
    syncCurrentInvoiceToSystem('sale');
    showIndependentHeldItemsModal();
}

function deleteHeldAndRefresh(idx) {
    if (!confirm('هل تريد حذف هذا البند المعلق؟')) return;
    heldSaleItems.splice(idx, 1);
    saveHeldSaleItems();
    showIndependentHeldItemsModal();
}

// إعادة ربط زر "البنود المعلقة" مباشرة بالنافذة المستقلة
(function bindHeldButtonDirectly() {
    const oldBtn = document.getElementById('btnOpenHeldSales');
    if (oldBtn) {
        const newBtn = oldBtn.cloneNode(true);
        newBtn.onclick = showIndependentHeldItemsModal;
        oldBtn.parentNode.replaceChild(newBtn, oldBtn);
    }
    saveHeldSaleItems();
})();
// --- ضبط زر "جديد" ليفتح الرقم التالي مباشرة ولا يتغير طالما الفاتورة الحالية فارغة ---
startNewPage = function(mode) {
    const ledgerInput = document.getElementById(`${mode}Ledger`);
    if (!ledgerInput) return;

    const currentItems = carts[mode] || [];
    const currentNum = parseInt(ledgerInput.value.trim()) || 1;

    // 1. إذا كانت الفاتورة الحالية فارغة تماماً، نبقى على نفس الرقم ولا نزيده
    if (currentItems.length === 0) {
        ledgerInput.value = String(currentNum);
        activePageNum[mode] = String(currentNum);
        saveOpenHeaders();
        return;
    }

    // 2. إذا كانت الفاتورة الحالية بها بنود، نفتح الرقم التالي مباشرة بعد الفاتورة المفتوحة
    const invType = modeToTypeMap[mode];
    let nextNum = currentNum + 1;

    // التأكد أن الرقم التالي غير محجوز بفاتورة سابقة، فإن كان محجوزاً ننتقل لأول رقم متاح بعده
    while (invoices.some(inv => inv.type === invType && String(inv.ledger).trim() === String(nextNum))) {
        nextNum++;
    }

    const nextStr = String(nextNum);
    ledgerInput.value = nextStr;
    activePageNum[mode] = nextStr;

    // تصفير بيانات الفاتورة الجديدة
    carts[mode] = [];
    const partyEl = document.getElementById(`${mode}Party`);
    const paidEl = document.getElementById(`${mode}Paid`);
    const cashDiscEl = document.getElementById(`${mode}InvDiscCash`);
    const pctDiscEl = document.getElementById(`${mode}InvDiscPct`);

    if (partyEl) partyEl.value = '';
    if (paidEl) paidEl.value = '';
    if (cashDiscEl) cashDiscEl.value = '0';
    if (pctDiscEl) pctDiscEl.value = '0';

    saveOpenHeaders();
    renderCart(mode);
};
// =========================================================================
// إضافات متقدمة: (واتساب الفواتير وكشف الحساب + مسدس الباركود بالكمية والسعر + كارت حركة الصنف)
// =========================================================================

// --- 1. إرسال الفاتورة وكشف الحساب عبر الواتساب (WhatsApp) ---
function formatEgyptianWhatsAppPhone(rawPhone) {
    let digits = String(rawPhone || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('01') && digits.length === 11) {
        return '2' + digits;
    }
    if (digits.startsWith('00')) {
        return digits.slice(2);
    }
    return digits;
}

function sendCurrentInvoiceWhatsApp() {
    const mode = tabToMode[currentTab];
    if (!mode) return alert('⚠️ افتح تبويب فاتورة أولاً!');
    const items = carts[mode] || [];
    if (!items.length) return alert('⚠️ الفاتورة فارغة!');

    const titleMap = {
        sale: 'فاتورة مبيعات',
        purchase: 'فاتورة مشتريات',
        saleReturn: 'إشعار مرتجع مبيعات',
        purchaseReturn: 'إشعار مرتجع مشتريات'
    };

    const partyName = document.getElementById(`${mode}Party`).value.trim() || 'عميل نقدي';
    const ledger = document.getElementById(`${mode}Ledger`).value.trim() || '1';
    const isSupplier = (mode === 'purchase' || mode === 'purchaseReturn');
    const partyObj = (parties || []).find(p => p.name === partyName && p.type === (isSupplier ? 'supplier' : 'customer'));

    let phone = partyObj && partyObj.phone && partyObj.phone !== '-' ? partyObj.phone : '';
    if (!phone) {
        const inputPhone = prompt(`أدخل رقم واتساب (${partyName}) للإرسال (أو اتركه فارغاً لاختيار جهة الاتصال من واتساب):`, '');
        if (inputPhone === null) return;
        phone = inputPhone.trim();
    }

    const { itemsSubtotal, invDiscCash, invDiscPct, invDiscPctValue, finalNetTotal } = getInvoiceDiscountDetails(mode);
    const paidVal = parseFloat(document.getElementById(`${mode}Paid`).value) || 0;
    const remVal = Math.max(0, finalNetTotal - paidVal);

    let msg = `*${COMPANY_INFO.name}*\n`;
    msg += `📄 *${titleMap[mode]} رقم: #${ledger}*\n`;
    msg += `👤 الاسم: *${partyName}*\n`;
    msg += `📅 التاريخ: ${new Date().toLocaleDateString('ar-EG')}\n`;
    msg += `------------------------\n`;

    items.forEach((it, idx) => {
        const unitPrice = mode === 'purchase' ? it.buyPrice : it.price;
        msg += `${idx + 1}. *${it.name}*\n   الكمية: ${it.qty} × ${unitPrice.toFixed(2)} = *${it.netTotal.toFixed(2)} ج.م*\n`;
    });

    msg += `------------------------\n`;
    if (invDiscCash > 0 || invDiscPct > 0) {
        msg += `إجمالي الأصناف: ${itemsSubtotal.toFixed(2)} ج.م\n`;
        if (invDiscCash > 0) msg += `خصم نقدي: -${invDiscCash.toFixed(2)} ج.م\n`;
        if (invDiscPct > 0) msg += `خصم نسبة (${invDiscPct}%): -${invDiscPctValue.toFixed(2)} ج.م\n`;
    }
    msg += `💰 *الإجمالي الصافي: ${finalNetTotal.toFixed(2)} ج.م*\n`;
    msg += `✅ المدفوع: ${paidVal.toFixed(2)} ج.م\n`;
    if (remVal > 0) {
        msg += `⚠️ المتبقي: *${remVal.toFixed(2)} ج.م*\n`;
    }
    msg += `\nشكراً لتعاملكم معنا 🌹`;

    const waPhone = formatEgyptianWhatsAppPhone(phone);
    const waUrl = waPhone
        ? `https://wa.me{waPhone}?text=${encodeURIComponent(msg)}`
        : `https://wa.me{encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank');
}

function sendPartyStatementWhatsApp() {
    const party = (parties || []).find(p => p.id === currentModalPartyId);
    if (!party) return;

    let phone = party.phone && party.phone !== '-' ? party.phone : '';
    if (!phone) {
        const inputPhone = prompt(`أدخل رقم واتساب (${party.name}):`, '');
        if (inputPhone === null) return;
        phone = inputPhone.trim();
    }

    const roleLabel = party.type === 'customer' ? 'العميل' : 'المورد';
    let msg = `*${COMPANY_INFO.name}*\n`;
    msg += `📊 *ملخص كشف حساب ${roleLabel}: ${party.name}*\n`;
    msg += `📅 التاريخ: ${new Date().toLocaleDateString('ar-EG')}\n`;
    msg += `------------------------\n`;
    msg += `💰 *الرصيد المتبقي الحالي: ${party.balance.toFixed(2)} ج.م*\n`;
    msg += `------------------------\n`;
    msg += `للاستفسار: ${COMPANY_INFO.phone}`;

    const waPhone = formatEgyptianWhatsAppPhone(phone);
    const waUrl = waPhone
        ? `https://wa.me{waPhone}?text=${encodeURIComponent(msg)}`
        : `https://wa.me{encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank');
}

(function injectWhatsAppButtons() {
    ['sales', 'purchases', 'saleReturns', 'purchaseReturns'].forEach(tabId => {
        const header = document.querySelector(`#${tabId} .section-header`);
        if (header && !header.querySelector('.btn-wa-invoice')) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn-save btn-wa-invoice';
            btn.style.background = '#16a34a';
            btn.innerHTML = '<i class="bi bi-whatsapp"></i> إرسال واتساب';
            btn.onclick = sendCurrentInvoiceWhatsApp;
            header.appendChild(btn);
        }
    });

    const modalHeader = document.querySelector('#partyModal .modal-content');
    if (modalHeader && !document.getElementById('btnModalStatementWA')) {
        const waBtn = document.createElement('button');
        waBtn.type = 'button';
        waBtn.id = 'btnModalStatementWA';
        waBtn.className = 'btn-save';
        waBtn.style.cssText = 'background:#16a34a; margin-bottom:10px; padding:6px 14px;';
        waBtn.innerHTML = '<i class="bi bi-whatsapp"></i> إرسال ملخص الحساب واتساب';
        waBtn.onclick = sendPartyStatementWhatsApp;
        const summaryEl = document.getElementById('modalPartySummary');
        if (summaryEl && summaryEl.parentNode) {
            summaryEl.parentNode.insertBefore(waBtn, summaryEl.nextSibling);
        }
    }
})();

// --- 2. دعم قارئ الباركود السريع مع المرور على خانة الكمية ثم السعر ---
const _prevStepEnterScanner = stepEnter;
stepEnter = function(e, nextTarget) {
    if (e.key === 'Enter' && e.target) {
        const id = e.target.id;

        // عند مسح الباركود في خانة كود المبيعات -> يجلب الصنف ويقف على الكمية ويظللها
        if (id === 'sale_code') {
            const typed = e.target.value.trim();
            if (typed) {
                const foundBundle = (typeof productBundles !== 'undefined')
                    ? productBundles.find(b => String(b.code).trim().toLowerCase() === typed.toLowerCase())
                    : null;
                if (foundBundle) {
                    e.preventDefault();
                    e.target.value = '';
                    applyBundleToSale(foundBundle.code);
                    return;
                }

                lookupProduct('sale');
                const qtyEl = document.getElementById('sale_qty');
                if (qtyEl) {
                    e.preventDefault();
                    if (!qtyEl.value || parseFloat(qtyEl.value) <= 0) qtyEl.value = '1';
                    qtyEl.focus();
                    qtyEl.select();
                    return;
                }
            }
        }

        // من خانة الكمية -> ينتقل لخانة السعر ويظللها
        if (id === 'sale_qty') {
            const priceEl = document.getElementById('sale_price');
            if (priceEl) {
                e.preventDefault();
                priceEl.focus();
                priceEl.select();
                return;
            }
        }

        // من خانة السعر -> ينزّل الصنف للفاتورة ويرجع لخانة الكود للصنف التالي
        if (id === 'sale_price') {
            e.preventDefault();
            addEntryToCart('sale');
            const codeEl = document.getElementById('sale_code');
            if (codeEl) {
                codeEl.focus();
                codeEl.select();
            }
            return;
        }
    }

    _prevStepEnterScanner(e, nextTarget);
};
// تصحيح رابط واتساب ليفتح مباشرة على الرقم أو قائمة جهات الاتصال
sendCurrentInvoiceWhatsApp = function() {
    const mode = tabToMode[currentTab];
    if (!mode) return alert('⚠️ افتح تبويب فاتورة أولاً!');
    const items = carts[mode] || [];
    if (!items.length) return alert('⚠️ الفاتورة فارغة!');

    const titleMap = {
        sale: 'فاتورة مبيعات',
        purchase: 'فاتورة مشتريات',
        saleReturn: 'إشعار مرتجع مبيعات',
        purchaseReturn: 'إشعار مرتجع مشتريات'
    };

    const partyName = document.getElementById(`${mode}Party`).value.trim() || 'عميل نقدي';
    const ledger = document.getElementById(`${mode}Ledger`).value.trim() || '1';
    const isSupplier = (mode === 'purchase' || mode === 'purchaseReturn');
    const partyObj = (parties || []).find(p => p.name === partyName && p.type === (isSupplier ? 'supplier' : 'customer'));

    let phone = partyObj && partyObj.phone && partyObj.phone !== '-' ? partyObj.phone : '';
    if (!phone) {
        const inputPhone = prompt(`أدخل رقم واتساب (${partyName}) للإرسال (أو اتركه فارغاً لاختيار جهة الاتصال من واتساب):`, '');
        if (inputPhone === null) return;
        phone = inputPhone.trim();
    }

    const { itemsSubtotal, invDiscCash, invDiscPct, invDiscPctValue, finalNetTotal } = getInvoiceDiscountDetails(mode);
    const paidVal = parseFloat(document.getElementById(`${mode}Paid`).value) || 0;
    const remVal = Math.max(0, finalNetTotal - paidVal);

    let msg = `*${COMPANY_INFO.name}*\n`;
    msg += `📄 *${titleMap[mode]} رقم: #${ledger}*\n`;
    msg += `👤 الاسم: *${partyName}*\n`;
    msg += `📅 التاريخ: ${new Date().toLocaleDateString('ar-EG')}\n`;
    msg += `------------------------\n`;

    items.forEach((it, idx) => {
        const unitPrice = mode === 'purchase' ? it.buyPrice : it.price;
        msg += `${idx + 1}. *${it.name}*\n   الكمية: ${it.qty} × ${unitPrice.toFixed(2)} = *${it.netTotal.toFixed(2)} ج.م*\n`;
    });

    msg += `------------------------\n`;
    if (invDiscCash > 0 || invDiscPct > 0) {
        msg += `إجمالي الأصناف: ${itemsSubtotal.toFixed(2)} ج.م\n`;
        if (invDiscCash > 0) msg += `خصم نقدي: -${invDiscCash.toFixed(2)} ج.م\n`;
        if (invDiscPct > 0) msg += `خصم نسبة (${invDiscPct}%): -${invDiscPctValue.toFixed(2)} ج.م\n`;
    }
    msg += `💰 *الإجمالي الصافي: ${finalNetTotal.toFixed(2)} ج.م*\n`;
    msg += `✅ المدفوع: ${paidVal.toFixed(2)} ج.م\n`;
    if (remVal > 0) {
        msg += `⚠️ المتبقي: *${remVal.toFixed(2)} ج.م*\n`;
    }
    msg += `\nشكراً لتعاملكم معنا 🌹`;

    const waPhone = formatEgyptianWhatsAppPhone(phone);
    const waUrl = waPhone
        ? `https://whatsapp.com{waPhone}&text=${encodeURIComponent(msg)}`
        : `https://whatsapp.com{encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank');
};

sendPartyStatementWhatsApp = function() {
    const party = (parties || []).find(p => p.id === currentModalPartyId);
    if (!party) return;

    let phone = party.phone && party.phone !== '-' ? party.phone : '';
    if (!phone) {
        const inputPhone = prompt(`أدخل رقم واتساب (${party.name}):`, '');
        if (inputPhone === null) return;
        phone = inputPhone.trim();
    }

    const roleLabel = party.type === 'customer' ? 'العميل' : 'المورد';
    let msg = `*${COMPANY_INFO.name}*\n`;
    msg += `📊 *ملخص كشف حساب ${roleLabel}: ${party.name}*\n`;
    msg += `📅 التاريخ: ${new Date().toLocaleDateString('ar-EG')}\n`;
    msg += `------------------------\n`;
    msg += `💰 *الرصيد المتبقي الحالي: ${party.balance.toFixed(2)} ج.م*\n`;
    msg += `------------------------\n`;
    msg += `للاستفسار: ${COMPANY_INFO.phone}`;

    const waPhone = formatEgyptianWhatsAppPhone(phone);
    const waUrl = waPhone
        ? `https://whatsapp.com{waPhone}&text=${encodeURIComponent(msg)}`
        : `https://whatsapp.com{encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank');
};
// --- 3. كارت حركة الصنف التفصيلي (Item Movement Card) في المخزن ---
function openProductMovementCard(code) {
    const prod = (products || []).find(p => String(p.code).trim() === String(code).trim());
    if (!prod) return alert('⚠️ الصنف غير موجود!');

    const movements = [];

    // 1. بضاعة أول المدة
    (openingRecords || []).forEach(o => {
        if (String(o.code).trim() === String(code).trim()) {
            movements.push({
                date: o.date,
                type: 'بضاعة أول المدة',
                ref: o.warehouse === 'main' ? 'المخزن الرئيسي' : 'المخزن الفرعي (2)',
                party: '-',
                inQty: parseFloat(o.qty) || 0,
                outQty: 0,
                price: parseFloat(o.buyPrice) || 0
            });
        }
    });

    // 2. فواتير الشراء والبيع والمرتجعات
    (invoices || []).forEach(inv => {
        (inv.items || []).forEach(it => {
            if (String(it.code).trim() === String(code).trim()) {
                const isIncoming = (inv.type === 'مشتريات' || inv.type === 'مرتجع مبيعات');
                const unitPrice = (inv.type === 'مشتريات' || inv.type === 'مرتجع مشتريات') ? (it.buyPrice || 0) : (it.price || 0);
                movements.push({
                    date: inv.date,
                    type: inv.type,
                    ref: `فاتورة #${inv.ledger || '1'} (${inv.warehouse === 'main' ? 'رئيسي' : 'فرعي 2'})`,
                    party: inv.partyName || '-',
                    inQty: isIncoming ? (parseFloat(it.qty) || 0) : 0,
                    outQty: !isIncoming ? (parseFloat(it.qty) || 0) : 0,
                    price: parseFloat(unitPrice) || 0
                });
            }
        });
    });

    // 3. الهالك / التالف
    (wasteRecords || []).forEach(w => {
        if (String(w.code).trim() === String(code).trim()) {
            movements.push({
                date: w.date,
                type: 'إهلاك / تالف',
                ref: w.warehouse === 'main' ? 'المخزن الرئيسي' : 'المخزن الفرعي (2)',
                party: w.note || '-',
                inQty: 0,
                outQty: parseFloat(w.qty) || 0,
                price: parseFloat(w.buyPrice) || 0
            });
        }
    });

    // 4. تسويات محضر الجرد
    if (typeof auditRecords !== 'undefined') {
        auditRecords.forEach(a => {
            if (String(a.code).trim() === String(code).trim()) {
                const diff = (parseFloat(a.actualQty) || 0) - (parseFloat(a.bookQty) || 0);
                movements.push({
                    date: a.date,
                    type: `محضر جرد (${a.status})`,
                    ref: a.warehouse,
                    party: 'تسوية جرد',
                    inQty: diff > 0 ? diff : 0,
                    outQty: diff < 0 ? Math.abs(diff) : 0,
                    price: getProductAvgCost(prod)
                });
            }
        });
    }

    const totalIn = movements.reduce((s, m) => s + m.inQty, 0);
    const totalOut = movements.reduce((s, m) => s + m.outQty, 0);
    const currentStock = (prod.stockMain || 0) + (prod.stockSub || 0);

    const modal = document.getElementById('partyModal');
    if (!modal) return;

    document.getElementById('modalPartyTitle').innerText = `كارت حركة الصنف: ${prod.name} (${prod.code})`;
    document.getElementById('modalPartyPhone').innerText = `المخزن الرئيسي: ${prod.stockMain || 0} | المخزن الفرعي (2): ${prod.stockSub || 0}`;
    document.getElementById('modalPartySummary').innerHTML = `
        <span style="color:#16a34a;">إجمالي الوارد: +${totalIn}</span>
        <span style="color:#dc2626;">إجمالي المنصرف: -${totalOut}</span>
        <span style="color:#1e3a8a; font-size:1.05rem;">الرصيد الحالي بالمخزن: ${currentStock}</span>
    `;

    const rowsHtml = movements.map(m => `
        <tr>
            <td>${m.date}</td>
            <td><strong>${m.type}</strong></td>
            <td>${m.ref}</td>
            <td>${m.party}</td>
            <td style="color:#16a34a; font-weight:bold;">${m.inQty > 0 ? `+${m.inQty}` : '-'}</td>
            <td style="color:#dc2626; font-weight:bold;">${m.outQty > 0 ? `-${m.outQty}` : '-'}</td>
            <td>${m.price.toFixed(2)} ج.م</td>
        </tr>
    `).join('');

    document.getElementById('modalPartyDetails').innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>التاريخ</th>
                    <th>نوع الحركة</th>
                    <th>المرجع / المخزن</th>
                    <th>العميل / المورد</th>
                    <th>وارد (+)</th>
                    <th>منصرف (-)</th>
                    <th>السعر</th>
                </tr>
            </thead>
            <tbody>${rowsHtml || '<tr><td colspan="7" style="color:#64748b; padding:15px;">لا توجد حركات مسجلة لهذا الصنف بعد.</td></tr>'}</tbody>
        </table>
    `;

    modal.style.display = 'flex';
}

// إضافة زر "الحركة" بجانب كل صنف في جدول المخزن تلقائياً
const _prevFilterInvForCard = filterInventory;
filterInventory = function() {
    _prevFilterInvForCard();

    const tbody = document.getElementById('inventoryBody');
    if (!tbody) return;

    const table = tbody.closest('table');
    if (table) {
        const headRow = table.querySelector('thead tr');
        if (headRow && !headRow.querySelector('.item-card-th')) {
            const th = document.createElement('th');
            th.className = 'item-card-th';
            th.innerText = 'حركة الصنف';
            headRow.appendChild(th);
        }
    }

    Array.from(tbody.querySelectorAll('tr')).forEach(tr => {
        const codeCell = tr.querySelector('td');
        if (!codeCell || tr.querySelector('.item-card-td') || tr.children.length < 5) return;
        const code = codeCell.innerText.trim();
        const td = document.createElement('td');
        td.className = 'item-card-td';
        td.innerHTML = `<button type="button" class="btn-primary" style="background:#0f4c81; padding:5px 9px; font-size:0.82rem;" onclick="openProductMovementCard('${code}')"><i class="bi bi-clock-history"></i> الحركة</button>`;
        tr.appendChild(td);
    });
};

filterInventory();
// --- إصلاح رابط إرسال الواتساب الرسمي ليفتح المحادثة بالرسالة الجاهزة فوراً ---
function openWhatsAppSmartLink(waPhone, msg) {
    const base = 'https://whatsapp.com';
    const fullUrl = waPhone
        ? `${base}?phone=${waPhone}&text=${encodeURIComponent(msg)}`
        : `${base}?text=${encodeURIComponent(msg)}`;
    window.open(fullUrl, '_blank');
}

sendCurrentInvoiceWhatsApp = function() {
    const mode = tabToMode[currentTab];
    if (!mode) return alert('⚠️ افتح تبويب فاتورة أولاً!');
    const items = carts[mode] || [];
    if (!items.length) return alert('⚠️ الفاتورة فارغة!');

    const titleMap = {
        sale: 'فاتورة مبيعات',
        purchase: 'فاتورة مشتريات',
        saleReturn: 'إشعار مرتجع مبيعات',
        purchaseReturn: 'إشعار مرتجع مشتريات'
    };

    const partyName = document.getElementById(`${mode}Party`).value.trim() || 'عميل نقدي';
    const ledger = document.getElementById(`${mode}Ledger`).value.trim() || '1';
    const isSupplier = (mode === 'purchase' || mode === 'purchaseReturn');
    const partyObj = (parties || []).find(p => p.name === partyName && p.type === (isSupplier ? 'supplier' : 'customer'));

    let phone = partyObj && partyObj.phone && partyObj.phone !== '-' ? partyObj.phone : '';
    if (!phone) {
        const inputPhone = prompt(`أدخل رقم واتساب (${partyName}) للإرسال (أو اتركه فارغاً لاختيار جهة الاتصال من واتساب):`, '');
        if (inputPhone === null) return;
        phone = inputPhone.trim();
    }

    const { itemsSubtotal, invDiscCash, invDiscPct, invDiscPctValue, finalNetTotal } = getInvoiceDiscountDetails(mode);
    const paidVal = parseFloat(document.getElementById(`${mode}Paid`).value) || 0;
    const remVal = Math.max(0, finalNetTotal - paidVal);

    let msg = `*${COMPANY_INFO.name}*\n`;
    msg += `📄 *${titleMap[mode]} رقم: #${ledger}*\n`;
    msg += `👤 الاسم: *${partyName}*\n`;
    msg += `📅 التاريخ: ${new Date().toLocaleDateString('ar-EG')}\n`;
    msg += `------------------------\n`;

    items.forEach((it, idx) => {
        const unitPrice = mode === 'purchase' ? it.buyPrice : it.price;
        msg += `${idx + 1}. *${it.name}*\n   الكمية: ${it.qty} × ${unitPrice.toFixed(2)} = *${it.netTotal.toFixed(2)} ج.م*\n`;
    });

    msg += `------------------------\n`;
    if (invDiscCash > 0 || invDiscPct > 0) {
        msg += `إجمالي الأصناف: ${itemsSubtotal.toFixed(2)} ج.م\n`;
        if (invDiscCash > 0) msg += `خصم نقدي: -${invDiscCash.toFixed(2)} ج.م\n`;
        if (invDiscPct > 0) msg += `خصم نسبة (${invDiscPct}%): -${invDiscPctValue.toFixed(2)} ج.م\n`;
    }
    msg += `💰 *الإجمالي الصافي: ${finalNetTotal.toFixed(2)} ج.م*\n`;
    msg += `✅ المدفوع: ${paidVal.toFixed(2)} ج.م\n`;
    if (remVal > 0) {
        msg += `⚠️ المتبقي: *${remVal.toFixed(2)} ج.م*\n`;
    }
    msg += `\nشكراً لتعاملكم معنا 🌹`;

    const waPhone = formatEgyptianWhatsAppPhone(phone);
    openWhatsAppSmartLink(waPhone, msg);
};

sendPartyStatementWhatsApp = function() {
    const party = (parties || []).find(p => p.id === currentModalPartyId);
    if (!party) return;

    let phone = party.phone && party.phone !== '-' ? party.phone : '';
    if (!phone) {
        const inputPhone = prompt(`أدخل رقم واتساب (${party.name}):`, '');
        if (inputPhone === null) return;
        phone = inputPhone.trim();
    }

    const roleLabel = party.type === 'customer' ? 'العميل' : 'المورد';
    let msg = `*${COMPANY_INFO.name}*\n`;
    msg += `📊 *ملخص كشف حساب ${roleLabel}: ${party.name}*\n`;
    msg += `📅 التاريخ: ${new Date().toLocaleDateString('ar-EG')}\n`;
    msg += `------------------------\n`;
    msg += `💰 *الرصيد المتبقي الحالي: ${party.balance.toFixed(2)} ج.م*\n`;
    msg += `------------------------\n`;
    msg += `للاستفسار: ${COMPANY_INFO.phone}`;

    const waPhone = formatEgyptianWhatsAppPhone(phone);
    openWhatsAppSmartLink(waPhone, msg);
};

// --- إخفاء أزرار الواتساب من الفواتير وكشف الحساب بالكامل ---
(function hideAllWhatsAppButtons() {
    document.querySelectorAll('.btn-wa-invoice, #btnModalStatementWA').forEach(btn => {
        btn.style.display = 'none';
    });
})();
// --- تقرير الأرباح والمبيعات الشهري (ملخص الشهور) ---
function extractMonthYearFromArabicDate(dateStr) {
    if (!dateStr) return 'غير محدد';
    // تحويل الأرقام الهندية (٠١٢٣٤٥٦٧٨٩) إلى أرقام إنجليزية إن وجدت
    const normalized = String(dateStr).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    const parts = normalized.split(/[\/\-]/);
    if (parts.length >= 3) {
        const month = parts[1].padStart(2, '0');
        const year = parts[2].trim();
        return `${month} / ${year}`;
    }
    return normalized;
}

function openMonthlyProfitReport() {
    const monthlyMap = {};

    function ensureMonth(key) {
        if (!monthlyMap[key]) {
            monthlyMap[key] = {
                monthKey: key,
                netSales: 0,
                salesProfit: 0,
                expenses: 0
            };
        }
        return monthlyMap[key];
    }

    // 1. تجميع المبيعات ومرتجع المبيعات وأرباحها لكل شهر
    (invoices || []).forEach(inv => {
        if (inv.type !== 'مبيعات' && inv.type !== 'مرتجع مبيعات') return;
        const mKey = extractMonthYearFromArabicDate(inv.date);
        const rec = ensureMonth(mKey);

        let itemsProfit = 0;
        (inv.items || []).forEach(it => {
            const cost = parseFloat(it.costPrice) || 0;
            const p = it.itemProfit !== undefined
                ? (parseFloat(it.itemProfit) || 0)
                : ((parseFloat(it.netTotal) || 0) - ((parseFloat(it.qty) || 0) * cost));
            itemsProfit += p;
        });
        const extraDisc = (parseFloat(inv.invDiscCash) || 0) + (parseFloat(inv.invDiscPctValue) || 0);
        const netInvProfit = itemsProfit - extraDisc;

        if (inv.type === 'مبيعات') {
            rec.netSales += (parseFloat(inv.total) || 0);
            rec.salesProfit += netInvProfit;
        } else {
            rec.netSales -= (parseFloat(inv.total) || 0);
            rec.salesProfit -= netInvProfit;
        }
    });

    // 2. تجميع المصروفات التشغيلية والرواتب لكل شهر
    (treasury.transactions || []).forEach(t => {
        if (t.type === 'مصروفات' || t.type === 'صرف راتب') {
            const mKey = extractMonthYearFromArabicDate(t.date);
            const rec = ensureMonth(mKey);
            rec.expenses += (parseFloat(t.amount) || 0);
        }
    });

    // 3. تجميع الهالك / التالف لكل شهر
    (wasteRecords || []).forEach(w => {
        const mKey = extractMonthYearFromArabicDate(w.date);
        const rec = ensureMonth(mKey);
        rec.expenses += (parseFloat(w.totalLoss) || 0);
    });

    const rows = Object.values(monthlyMap).sort((a, b) => b.monthKey.localeCompare(a.monthKey));

    const modal = document.getElementById('partyModal');
    if (!modal) return;

    document.getElementById('modalPartyTitle').innerText = 'تقرير المبيعات والأرباح الشهري';
    document.getElementById('modalPartyPhone').innerText = `عدد الشهور المسجلة: ${rows.length} شهر`;
    document.getElementById('modalPartySummary').innerHTML = `
        <span>مقارنة أداء المبيعات وصافي الربح الفعلي لكل شهر على حدة</span>
    `;

    const rowsHtml = rows.map(r => {
        const netActual = r.salesProfit - r.expenses;
        const profitColor = netActual >= 0 ? '#16a34a' : '#dc2626';
        return `
            <tr>
                <td><strong style="color:#1e3a8a; font-size:1.05rem;">${r.monthKey}</strong></td>
                <td><strong>${r.netSales.toFixed(2)} ج.م</strong></td>
                <td style="color:#0284c7; font-weight:bold;">${r.salesProfit.toFixed(2)} ج.م</td>
                <td style="color:#ea580c; font-weight:bold;">${r.expenses.toFixed(2)} ج.م</td>
                <td style="color:${profitColor}; font-weight:900; font-size:1.05rem;">${netActual.toFixed(2)} ج.م</td>
            </tr>
        `;
    }).join('');

    document.getElementById('modalPartyDetails').innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>الشهر / السنة</th>
                    <th>صافي المبيعات</th>
                    <th>ربح المبيعات</th>
                    <th>المصروفات التشغيلية</th>
                    <th>صافي الربح الفعلي</th>
                </tr>
            </thead>
            <tbody>
                ${rowsHtml || '<tr><td colspan="5" style="color:#64748b; padding:15px;">لا توجد بيانات شهرية مسجلة بعد.</td></tr>'}
            </tbody>
        </table>
    `;

    modal.style.display = 'flex';
}

(function injectMonthlyReportButton() {
    const trHeader = document.querySelector('#treasury .section-header');
    if (trHeader && !document.getElementById('btnMonthlyProfitReport')) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'btnMonthlyProfitReport';
        btn.className = 'btn-primary';
        btn.style.background = '#4f46e5';
        btn.innerHTML = '<i class="bi bi-bar-chart-line-fill"></i> التقرير الشهري';
        btn.onclick = openMonthlyProfitReport;
        trHeader.appendChild(btn);
    }
})();
// --- ضمان ظهور زر التقرير الشهري في شاشة الخزينة والأرباح ---
(function ensureMonthlyBtnVisible() {
    if (document.getElementById('btnMonthlyProfitReport')) return;
    const treasurySec = document.getElementById('treasury');
    if (!treasurySec) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btnMonthlyProfitReport';
    btn.className = 'btn-primary';
    btn.style.cssText = 'background:#4f46e5; margin:8px 0 12px 8px; padding:8px 16px; font-size:0.95rem;';
    btn.innerHTML = '<i class="bi bi-bar-chart-line-fill"></i> التقرير الشهري للأرباح';
    btn.onclick = openMonthlyProfitReport;

    const header = treasurySec.querySelector('.section-header');
    if (header) {
        header.appendChild(btn);
    } else {
        treasurySec.insertBefore(btn, treasurySec.firstChild);
    }
})();
// --- إضافة خانة البحث الفوري بالشهر أو السنة (مثل 2026) داخل التقرير الشهري ---
let cachedMonthlyProfitRows = [];

function renderMonthlyProfitRows(filterText) {
    const tbody = document.getElementById('monthlyProfitTableBody');
    if (!tbody) return;

    const q = String(filterText || '').trim().toLowerCase();
    const filtered = cachedMonthlyProfitRows.filter(r => !q || r.monthKey.toLowerCase().includes(q));

    const totalSales = filtered.reduce((s, r) => s + r.netSales, 0);
    const totalProfit = filtered.reduce((s, r) => s + r.salesProfit, 0);
    const totalExp = filtered.reduce((s, r) => s + r.expenses, 0);
    const totalNet = totalProfit - totalExp;

    let html = filtered.map(r => {
        const netActual = r.salesProfit - r.expenses;
        const profitColor = netActual >= 0 ? '#16a34a' : '#dc2626';
        return `
            <tr>
                <td><strong style="color:#1e3a8a; font-size:1.05rem;">${r.monthKey}</strong></td>
                <td><strong>${r.netSales.toFixed(2)} ج.م</strong></td>
                <td style="color:#0284c7; font-weight:bold;">${r.salesProfit.toFixed(2)} ج.م</td>
                <td style="color:#ea580c; font-weight:bold;">${r.expenses.toFixed(2)} ج.م</td>
                <td style="color:${profitColor}; font-weight:900; font-size:1.05rem;">${netActual.toFixed(2)} ج.م</td>
            </tr>
        `;
    }).join('');

    if (filtered.length > 0) {
        const netColor = totalNet >= 0 ? '#16a34a' : '#dc2626';
        html += `
            <tr style="background:#eff6ff; font-size:1.05rem; border-top:2px solid #1e3a8a;">
                <td><strong>الإجمالي (${filtered.length} شهر)</strong></td>
                <td><strong>${totalSales.toFixed(2)} ج.م</strong></td>
                <td style="color:#0284c7;"><strong>${totalProfit.toFixed(2)} ج.م</strong></td>
                <td style="color:#ea580c;"><strong>${totalExp.toFixed(2)} ج.م</strong></td>
                <td style="color:${netColor};"><strong>${totalNet.toFixed(2)} ج.م</strong></td>
            </tr>
        `;
    } else {
        html = '<tr><td colspan="5" style="color:#64748b; padding:15px;">لا توجد بيانات مطابقة للشهر أو السنة المكتوبة.</td></tr>';
    }

    tbody.innerHTML = html;
}

openMonthlyProfitReport = function() {
    const monthlyMap = {};

    function ensureMonth(key) {
        if (!monthlyMap[key]) {
            monthlyMap[key] = { monthKey: key, netSales: 0, salesProfit: 0, expenses: 0 };
        }
        return monthlyMap[key];
    }

    (invoices || []).forEach(inv => {
        if (inv.type !== 'مبيعات' && inv.type !== 'مرتجع مبيعات') return;
        const mKey = extractMonthYearFromArabicDate(inv.date);
        const rec = ensureMonth(mKey);

        let itemsProfit = 0;
        (inv.items || []).forEach(it => {
            const cost = parseFloat(it.costPrice) || 0;
            const p = it.itemProfit !== undefined
                ? (parseFloat(it.itemProfit) || 0)
                : ((parseFloat(it.netTotal) || 0) - ((parseFloat(it.qty) || 0) * cost));
            itemsProfit += p;
        });
        const extraDisc = (parseFloat(inv.invDiscCash) || 0) + (parseFloat(inv.invDiscPctValue) || 0);
        const netInvProfit = itemsProfit - extraDisc;

        if (inv.type === 'مبيعات') {
            rec.netSales += (parseFloat(inv.total) || 0);
            rec.salesProfit += netInvProfit;
        } else {
            rec.netSales -= (parseFloat(inv.total) || 0);
            rec.salesProfit -= netInvProfit;
        }
    });

    (treasury.transactions || []).forEach(t => {
        if (t.type === 'مصروفات' || t.type === 'صرف راتب') {
            const mKey = extractMonthYearFromArabicDate(t.date);
            ensureMonth(mKey).expenses += (parseFloat(t.amount) || 0);
        }
    });

    (wasteRecords || []).forEach(w => {
        const mKey = extractMonthYearFromArabicDate(w.date);
        ensureMonth(mKey).expenses += (parseFloat(w.totalLoss) || 0);
    });

    cachedMonthlyProfitRows = Object.values(monthlyMap).sort((a, b) => b.monthKey.localeCompare(a.monthKey));

    const modal = document.getElementById('partyModal');
    if (!modal) return;

    document.getElementById('modalPartyTitle').innerText = 'تقرير المبيعات والأرباح الشهري والسنوي';
    document.getElementById('modalPartyPhone').innerText = 'ابحث بالسنة (مثال: 2026) أو بالشهر (مثال: 12)';
    document.getElementById('modalPartySummary').innerHTML = `
        <input type="text" id="monthlySearchFilterInput" placeholder="ابحث بالشهر أو السنة (مثال: 2026 أو 12 / 2026)..." oninput="renderMonthlyProfitRows(this.value)" style="width:100%; max-width:420px; padding:8px 12px; border:2px solid #4f46e5; border-radius:8px;">
    `;

    document.getElementById('modalPartyDetails').innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>الشهر / السنة</th>
                    <th>صافي المبيعات</th>
                    <th>ربح المبيعات</th>
                    <th>المصروفات التشغيلية</th>
                    <th>صافي الربح الفعلي</th>
                </tr>
            </thead>
            <tbody id="monthlyProfitTableBody"></tbody>
        </table>
    `;

    modal.style.display = 'flex';
    renderMonthlyProfitRows('');
};

// --- حل مستقل ومتكامل للتقرير الشهري والسنوي + البحث بـ 2026 ---
function parseArabicMonthYear(dateStr) {
    if (!dateStr) return 'غير محدد';
    const clean = String(dateStr).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();
    const parts = clean.split(/[\/\-]/);
    if (parts.length >= 3) {
        const m = parts[1].trim().padStart(2, '0');
        const y = parts[2].trim();
        return `${m} / ${y}`;
    }
    return clean;
}

let allMonthlyReportData = [];

function filterAndDrawMonthlyTable(searchVal) {
    const tbody = document.getElementById('monthlyProfitTableBody');
    if (!tbody) return;

    const q = String(searchVal || '').trim().toLowerCase();
    const list = allMonthlyReportData.filter(r => !q || r.monthKey.toLowerCase().includes(q));

    let sumSales = 0, sumProfit = 0, sumExp = 0;
    let html = list.map(r => {
        const net = r.salesProfit - r.expenses;
        sumSales += r.netSales;
        sumProfit += r.salesProfit;
        sumExp += r.expenses;
        const color = net >= 0 ? '#16a34a' : '#dc2626';
        return `
            <tr>
                <td><strong style="color:#1e3a8a; font-size:1.05rem;">${r.monthKey}</strong></td>
                <td><strong>${r.netSales.toFixed(2)} ج.م</strong></td>
                <td style="color:#0284c7; font-weight:bold;">${r.salesProfit.toFixed(2)} ج.م</td>
                <td style="color:#ea580c; font-weight:bold;">${r.expenses.toFixed(2)} ج.م</td>
                <td style="color:${color}; font-weight:900; font-size:1.05rem;">${net.toFixed(2)} ج.م</td>
            </tr>
        `;
    }).join('');

    if (list.length > 0) {
        const sumNet = sumProfit - sumExp;
        const netColor = sumNet >= 0 ? '#16a34a' : '#dc2626';
        html += `
            <tr style="background:#eff6ff; font-size:1.05rem; border-top:2px solid #1e3a8a;">
                <td><strong>الإجمالي (${list.length} شهر)</strong></td>
                <td><strong>${sumSales.toFixed(2)} ج.م</strong></td>
                <td style="color:#0284c7;"><strong>${sumProfit.toFixed(2)} ج.م</strong></td>
                <td style="color:#ea580c;"><strong>${sumExp.toFixed(2)} ج.م</strong></td>
                <td style="color:${netColor};"><strong>${sumNet.toFixed(2)} ج.م</strong></td>
            </tr>
        `;
    } else {
        html = '<tr><td colspan="5" style="color:#64748b; padding:15px;">لا توجد بيانات مطابقة للبحث.</td></tr>';
    }

    tbody.innerHTML = html;
}

function showMonthlyReportModalNow() {
    const map = {};
    const getRec = k => map[k] || (map[k] = { monthKey: k, netSales: 0, salesProfit: 0, expenses: 0 });

    (invoices || []).forEach(inv => {
        if (inv.type !== 'مبيعات' && inv.type !== 'مرتجع مبيعات') return;
        const k = parseArabicMonthYear(inv.date);
        const rec = getRec(k);

        let itemsProfit = 0;
        (inv.items || []).forEach(it => {
            const cost = parseFloat(it.costPrice) || 0;
            const p = it.itemProfit !== undefined
                ? (parseFloat(it.itemProfit) || 0)
                : ((parseFloat(it.netTotal) || 0) - ((parseFloat(it.qty) || 0) * cost));
            itemsProfit += p;
        });
        const extraDisc = (parseFloat(inv.invDiscCash) || 0) + (parseFloat(inv.invDiscPctValue) || 0);
        const netInvProfit = itemsProfit - extraDisc;

        if (inv.type === 'مبيعات') {
            rec.netSales += (parseFloat(inv.total) || 0);
            rec.salesProfit += netInvProfit;
        } else {
            rec.netSales -= (parseFloat(inv.total) || 0);
            rec.salesProfit -= netInvProfit;
        }
    });

    (treasury.transactions || []).forEach(t => {
        if (t.type === 'مصروفات' || t.type === 'صرف راتب') {
            getRec(parseArabicMonthYear(t.date)).expenses += (parseFloat(t.amount) || 0);
        }
    });

    (wasteRecords || []).forEach(w => {
        getRec(parseArabicMonthYear(w.date)).expenses += (parseFloat(w.totalLoss) || 0);
    });

    allMonthlyReportData = Object.values(map).sort((a, b) => b.monthKey.localeCompare(a.monthKey));

    const modal = document.getElementById('partyModal');
    if (!modal) return;

    document.getElementById('modalPartyTitle').innerText = 'تقرير المبيعات والأرباح الشهري والسنوي';
    document.getElementById('modalPartyPhone').innerText = 'اكتب السنة (مثل: 2026) أو الشهر (مثل: 12) في خانة البحث بالأسفل';
    document.getElementById('modalPartySummary').innerHTML = `
        <input type="text" id="monthlySearchFilterInput" placeholder="ابحث بالشهر أو السنة (مثال: 2026 أو 12 / 2026)..." oninput="filterAndDrawMonthlyTable(this.value)" style="width:100%; max-width:450px; padding:8px 12px; border:2px solid #4f46e5; border-radius:8px; font-size:0.95rem;">
    `;

    document.getElementById('modalPartyDetails').innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>الشهر / السنة</th>
                    <th>صافي المبيعات</th>
                    <th>ربح المبيعات</th>
                    <th>المصروفات التشغيلية</th>
                    <th>صافي الربح الفعلي</th>
                </tr>
            </thead>
            <tbody id="monthlyProfitTableBody"></tbody>
        </table>
    `;

    modal.style.display = 'flex';
    filterAndDrawMonthlyTable('');
}

// ربط الزرار أو إنشاؤه في شاشة الخزينة والأرباح مباشرة
(function mountMonthlyReportButton() {
    const oldBtn = document.getElementById('btnMonthlyProfitReport');
    if (oldBtn) {
        oldBtn.onclick = showMonthlyReportModalNow;
        return;
    }
    const treasurySec = document.getElementById('treasury');
    if (!treasurySec) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btnMonthlyProfitReport';
    btn.className = 'btn-primary';
    btn.style.cssText = 'background:#4f46e5; margin:6px 0 10px 8px; padding:8px 16px; font-size:0.95rem;';
    btn.innerHTML = '<i class="bi bi-bar-chart-line-fill"></i> التقرير الشهري والسنوي';
    btn.onclick = showMonthlyReportModalNow;

    const header = treasurySec.querySelector('.section-header');
    if (header) header.appendChild(btn);
    else treasurySec.insertBefore(btn, treasurySec.firstChild);
})();
// --- تفعيل البحث الذكي بالعربي في التقرير الشهري (مثل: شهر 12 سنه 2026 أو ديسمبر 2026) ---
filterAndDrawMonthlyTable = function(searchVal) {
    const tbody = document.getElementById('monthlyProfitTableBody');
    if (!tbody) return;

    let raw = String(searchVal || '')
        .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
        .trim()
        .toLowerCase();

    // تحويل أسماء الشهور العربية إلى أرقامها
    const arabicMonths = {
        'يناير': '01', 'فبراير': '02', 'مارس': '03', 'ابريل': '04', 'أبريل': '04',
        'مايو': '05', 'يونيو': '06', 'يوليو': '07', 'اغسطس': '08', 'أغسطس': '08',
        'سبتمبر': '09', 'اكتوبر': '10', 'أكتوبر': '10', 'نوفمبر': '11', 'ديسمبر': '12'
    };
    Object.keys(arabicMonths).forEach(mName => {
        if (raw.includes(mName)) raw = raw.replace(mName, arabicMonths[mName]);
    });

    // استخراج أي أرقام مكتوبة في الجملة (مثل 12 و 2026 من "شهر 12 سنه 2026")
    const numbersFound = raw.match(/\d+/g) || [];
    const tokens = numbersFound.map(n => n.length === 1 ? '0' + n : n);

    const list = allMonthlyReportData.filter(r => {
        if (!raw) return true;
        if (tokens.length > 0) {
            return tokens.every(tok => r.monthKey.includes(tok));
        }
        return r.monthKey.toLowerCase().includes(raw);
    });

    let sumSales = 0, sumProfit = 0, sumExp = 0;
    let html = list.map(r => {
        const net = r.salesProfit - r.expenses;
        sumSales += r.netSales;
        sumProfit += r.salesProfit;
        sumExp += r.expenses;
        const color = net >= 0 ? '#16a34a' : '#dc2626';
        return `
            <tr>
                <td><strong style="color:#1e3a8a; font-size:1.05rem;">${r.monthKey}</strong></td>
                <td><strong>${r.netSales.toFixed(2)} ج.م</strong></td>
                <td style="color:#0284c7; font-weight:bold;">${r.salesProfit.toFixed(2)} ج.م</td>
                <td style="color:#ea580c; font-weight:bold;">${r.expenses.toFixed(2)} ج.م</td>
                <td style="color:${color}; font-weight:900; font-size:1.05rem;">${net.toFixed(2)} ج.م</td>
            </tr>
        `;
    }).join('');

    if (list.length > 0) {
        const sumNet = sumProfit - sumExp;
        const netColor = sumNet >= 0 ? '#16a34a' : '#dc2626';
        html += `
            <tr style="background:#eff6ff; font-size:1.05rem; border-top:2px solid #1e3a8a;">
                <td><strong>الإجمالي (${list.length} شهر)</strong></td>
                <td><strong>${sumSales.toFixed(2)} ج.م</strong></td>
                <td style="color:#0284c7;"><strong>${sumProfit.toFixed(2)} ج.م</strong></td>
                <td style="color:#ea580c;"><strong>${sumExp.toFixed(2)} ج.م</strong></td>
                <td style="color:${netColor};"><strong>${sumNet.toFixed(2)} ج.م</strong></td>
            </tr>
        `;
    } else {
        html = '<tr><td colspan="5" style="color:#64748b; padding:15px;">لا توجد بيانات مطابقة للبحث.</td></tr>';
    }

    tbody.innerHTML = html;
};
// --- حفظ أرشيف التقرير الشهري الدائم حتى لا يتمسح عند تصفير الخزينة والأرباح ---
let permanentMonthlyArchive = JSON.parse(localStorage.getItem('erp_monthly_archive')) || {};

function computeLiveMonthlyDataMap() {
    const map = {};
    const getRec = k => map[k] || (map[k] = { monthKey: k, netSales: 0, salesProfit: 0, expenses: 0 });

    (invoices || []).forEach(inv => {
        if (inv.type !== 'مبيعات' && inv.type !== 'مرتجع مبيعات') return;
        const k = parseArabicMonthYear(inv.date);
        const rec = getRec(k);

        let itemsProfit = 0;
        (inv.items || []).forEach(it => {
            const cost = parseFloat(it.costPrice) || 0;
            const p = it.itemProfit !== undefined
                ? (parseFloat(it.itemProfit) || 0)
                : ((parseFloat(it.netTotal) || 0) - ((parseFloat(it.qty) || 0) * cost));
            itemsProfit += p;
        });
        const extraDisc = (parseFloat(inv.invDiscCash) || 0) + (parseFloat(inv.invDiscPctValue) || 0);
        const netInvProfit = itemsProfit - extraDisc;

        if (inv.type === 'مبيعات') {
            rec.netSales += (parseFloat(inv.total) || 0);
            rec.salesProfit += netInvProfit;
        } else {
            rec.netSales -= (parseFloat(inv.total) || 0);
            rec.salesProfit -= netInvProfit;
        }
    });

    (treasury.transactions || []).forEach(t => {
        if (t.type === 'مصروفات' || t.type === 'صرف راتب') {
            getRec(parseArabicMonthYear(t.date)).expenses += (parseFloat(t.amount) || 0);
        }
    });

    (wasteRecords || []).forEach(w => {
        getRec(parseArabicMonthYear(w.date)).expenses += (parseFloat(w.totalLoss) || 0);
    });

    return map;
}

// دالة ترحيل البيانات الحالية إلى الأرشيف الشهري الدائم قبل أي تصفير
function archiveCurrentDataToMonthlyHistory() {
    const liveMap = computeLiveMonthlyDataMap();
    Object.keys(liveMap).forEach(k => {
        if (!permanentMonthlyArchive[k]) {
            permanentMonthlyArchive[k] = { monthKey: k, netSales: 0, salesProfit: 0, expenses: 0 };
        }
        permanentMonthlyArchive[k].netSales += liveMap[k].netSales;
        permanentMonthlyArchive[k].salesProfit += liveMap[k].salesProfit;
        permanentMonthlyArchive[k].expenses += liveMap[k].expenses;
    });
    localStorage.setItem('erp_monthly_archive', JSON.stringify(permanentMonthlyArchive));
}

// ربط الترحيل التلقائي بزر "تصفير الخزينة والأرباح" قبل مسح الشاشة الرئيسية
const _prevResetTreasuryArchive = resetAllTreasuryAndProfit;
resetAllTreasuryAndProfit = function() {
    // حفظ نسخة في الأرشيف الشهري قبل تنفيذ التصفير
    archiveCurrentDataToMonthlyHistory();
    _prevResetTreasuryArchive();
};

// تحديث نافذة التقرير الشهري لتجمع (الأرشيف المحفوظ + البيانات الحية الحالية) معاً
showMonthlyReportModalNow = function() {
    const liveMap = computeLiveMonthlyDataMap();
    const mergedMap = {};

    // 1. تحميل كل الشهور المحفوظة في الأرشيف الدائم
    Object.keys(permanentMonthlyArchive).forEach(k => {
        mergedMap[k] = {
            monthKey: k,
            netSales: parseFloat(permanentMonthlyArchive[k].netSales) || 0,
            salesProfit: parseFloat(permanentMonthlyArchive[k].salesProfit) || 0,
            expenses: parseFloat(permanentMonthlyArchive[k].expenses) || 0
        };
    });

    // 2. إضافة البيانات الحية الحالية (التي لم تُصفّر بعد)
    Object.keys(liveMap).forEach(k => {
        if (!mergedMap[k]) {
            mergedMap[k] = { monthKey: k, netSales: 0, salesProfit: 0, expenses: 0 };
        }
        mergedMap[k].netSales += liveMap[k].netSales;
        mergedMap[k].salesProfit += liveMap[k].salesProfit;
        mergedMap[k].expenses += liveMap[k].expenses;
    });

    allMonthlyReportData = Object.values(mergedMap).sort((a, b) => b.monthKey.localeCompare(a.monthKey));

    const modal = document.getElementById('partyModal');
    if (!modal) return;

    document.getElementById('modalPartyTitle').innerText = 'تقرير المبيعات والأرباح الشهري والسنوي (محفوظ دائماً)';
    document.getElementById('modalPartyPhone').innerText = 'ابحث بالجملة (مثال: شهر 12 سنه 2026) — البيانات محفوظة حتى بعد التصفير';
    document.getElementById('modalPartySummary').innerHTML = `
        <input type="text" id="monthlySearchFilterInput" placeholder="ابحث بالشهر أو السنة (مثال: شهر 12 سنه 2026)..." oninput="filterAndDrawMonthlyTable(this.value)" style="width:100%; max-width:450px; padding:8px 12px; border:2px solid #4f46e5; border-radius:8px; font-size:0.95rem;">
    `;

    document.getElementById('modalPartyDetails').innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>الشهر / السنة</th>
                    <th>صافي المبيعات</th>
                    <th>ربح المبيعات</th>
                    <th>المصروفات التشغيلية</th>
                    <th>صافي الربح الفعلي</th>
                </tr>
            </thead>
            <tbody id="monthlyProfitTableBody"></tbody>
        </table>
    `;

    modal.style.display = 'flex';
    filterAndDrawMonthlyTable('');
};
// --- استيراد الأصناف من ملف Excel (CSV) دفعة واحدة + تحميل نموذج جاهز ---
function downloadExcelImportTemplate() {
    const headers = ['الكود', 'اسم الصنف', 'كمية الرئيسي', 'كمية الفرعي', 'سعر الشراء', 'سعر الجملة', 'سعر البيع'];
    const sampleRow = ['1001', 'صنف تجريبي', '10', '0', '50', '60', '70'];
    const bom = '\uFEFF';
    const csvContent = bom + headers.join(',') + '\n' + sampleRow.join(',');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'نموذج_استيراد_الأصناف.csv';
    link.click();
}

function triggerExcelProductsImport() {
    let fileInput = document.getElementById('hiddenExcelProductsInput');
    if (!fileInput) {
        fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.id = 'hiddenExcelProductsInput';
        fileInput.accept = '.csv,.txt';
        fileInput.style.display = 'none';
        document.body.appendChild(fileInput);

        fileInput.onchange = function(e) {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = function(evt) {
                const text = evt.target.result || '';
                const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
                if (lines.length < 2) {
                    return alert('⚠️ الملف فارغ أو لا يحتوي على صفوف أصناف!');
                }

                // تحديد الفاصل تلقائياً (فاصلة عادية , أو فاصلة منقوطة ; حسب إعدادات Excel)
                const sep = lines[0].includes(';') ? ';' : ',';
                let addedCount = 0;
                let updatedCount = 0;

                for (let i = 1; i < lines.length; i++) {
                    const cols = lines[i].split(sep).map(c => c.replace(/^"|"$/g, '').trim());
                    if (cols.length < 2 || !cols[1]) continue;

                    const code = cols[0] || generateNextProductCode();
                    const name = cols[1];
                    const qtyMain = parseFloat(cols[2]) || 0;
                    const qtySub = parseFloat(cols[3]) || 0;
                    const buyPrice = parseFloat(cols[4]) || 0;
                    const wholesalePrice = parseFloat(cols[5]) || parseFloat(cols[6]) || 0;
                    const sellPrice = parseFloat(cols[6]) || wholesalePrice || 0;

                    const existing = products.find(p => String(p.code).trim() === String(code).trim());
                    if (existing) {
                        const oldQty = Math.max(0, (existing.stockMain || 0) + (existing.stockSub || 0));
                        const newAddedQty = qtyMain + qtySub;
                        const oldAvg = typeof getProductAvgCost === 'function' ? getProductAvgCost(existing) : (existing.buyPrice || 0);

                        existing.name = name;
                        existing.stockMain = (existing.stockMain || 0) + qtyMain;
                        existing.stockSub = (existing.stockSub || 0) + qtySub;
                        if (buyPrice > 0) {
                            existing.buyPrice = buyPrice;
                            existing.avgCost = (oldQty + newAddedQty) > 0
                                ? ((oldQty * oldAvg) + (newAddedQty * buyPrice)) / (oldQty + newAddedQty)
                                : buyPrice;
                        }
                        if (wholesalePrice > 0) existing.wholesalePrice = wholesalePrice;
                        if (sellPrice > 0) existing.sellPrice = sellPrice;
                        updatedCount++;
                    } else {
                        products.push({
                            code: String(code).trim(),
                            name: name,
                            stockMain: qtyMain,
                            stockSub: qtySub,
                            buyPrice: buyPrice,
                            avgCost: buyPrice,
                            wholesalePrice: wholesalePrice,
                            sellPrice: sellPrice
                        });
                        addedCount++;
                    }
                }

                fileInput.value = '';
                saveAll();
                alert(`✅ تم استيراد الأصناف بنجاح!\n• أصناف جديدة أضيفت: ${addedCount}\n• أصناف موجودة تم تحديثها: ${updatedCount}`);
            };
            reader.readAsText(file, 'UTF-8');
        };
    }

    fileInput.click();
}

(function injectExcelImportButtons() {
    const invHeader = document.querySelector('#inventory .section-header');
    if (!invHeader) return;

    if (!document.getElementById('btnDownloadExcelTpl')) {
        const tplBtn = document.createElement('button');
        tplBtn.type = 'button';
        tplBtn.id = 'btnDownloadExcelTpl';
        tplBtn.className = 'btn-primary';
        tplBtn.style.background = '#0284c7';
        tplBtn.innerHTML = '<i class="bi bi-file-earmark-arrow-down"></i> نموذج Excel';
        tplBtn.onclick = downloadExcelImportTemplate;
        invHeader.appendChild(tplBtn);
    }

    if (!document.getElementById('btnImportExcelProducts')) {
        const impBtn = document.createElement('button');
        impBtn.type = 'button';
        impBtn.id = 'btnImportExcelProducts';
        impBtn.className = 'btn-save';
        impBtn.style.background = '#15803d';
        impBtn.innerHTML = '<i class="bi bi-file-earmark-arrow-up"></i> استيراد من Excel';
        impBtn.onclick = triggerExcelProductsImport;
        invHeader.appendChild(impBtn);
    }
})();
// --- إظهار زراري (نموذج Excel) و (استيراد من Excel) فوق جدول المخزن مباشرة ---
(function forceShowExcelImportButtons() {
    const invSec = document.getElementById('inventory');
    if (!invSec || document.getElementById('excelImportToolbar')) return;

    const bar = document.createElement('div');
    bar.id = 'excelImportToolbar';
    bar.style.cssText = 'display:flex; gap:8px; flex-wrap:wrap; margin:8px 0 12px 0;';

    const tplBtn = document.createElement('button');
    tplBtn.type = 'button';
    tplBtn.className = 'btn-primary';
    tplBtn.style.background = '#0284c7';
    tplBtn.innerHTML = '<i class="bi bi-file-earmark-arrow-down"></i> نموذج Excel';
    tplBtn.onclick = downloadExcelImportTemplate;

    const impBtn = document.createElement('button');
    impBtn.type = 'button';
    impBtn.className = 'btn-save';
    impBtn.style.background = '#15803d';
    impBtn.innerHTML = '<i class="bi bi-file-earmark-arrow-up"></i> استيراد من Excel';
    impBtn.onclick = triggerExcelProductsImport;

    bar.appendChild(tplBtn);
    bar.appendChild(impBtn);

    const stockSec = document.getElementById('invStockSection');
    if (stockSec && stockSec.parentNode) {
        stockSec.parentNode.insertBefore(bar, stockSec);
    } else {
        invSec.insertBefore(bar, invSec.firstChild);
    }
})();
// --- 1. تصدير جدول المخزن بالكامل إلى ملف Excel (CSV عربي متوافق 100%) ---
function exportInventoryToExcelCSV() {
    if (!products || products.length === 0) {
        return alert('⚠️ المخزن فارغ حالياً!');
    }

    const headers = ['الكود', 'اسم الصنف', 'المخزن الرئيسي', 'المخزن الفرعي', 'إجمالي الكمية', 'سعر الشراء', 'متوسط التكلفة', 'سعر الجملة', 'سعر البيع', 'إجمالي قيمة المخزون'];
    const rows = products.map(p => {
        const mainQty = p.stockMain || 0;
        const subQty = p.stockSub || 0;
        const totalQty = mainQty + subQty;
        const avgCost = typeof getProductAvgCost === 'function' ? getProductAvgCost(p) : (p.buyPrice || 0);
        const totalVal = totalQty * avgCost;

        return [
            `"${String(p.code).replace(/"/g, '""')}"`,
            `"${String(p.name).replace(/"/g, '""')}"`,
            mainQty,
            subQty,
            totalQty,
            (p.buyPrice || 0).toFixed(2),
            avgCost.toFixed(2),
            (p.wholesalePrice || p.sellPrice || 0).toFixed(2),
            (p.sellPrice || 0).toFixed(2),
            totalVal.toFixed(2)
        ].join(',');
    });

    const bom = '\uFEFF';
    const csvContent = bom + headers.join(',') + '\n' + rows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `جرد_وأرصدة_المخزن_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
}

// --- 2. مراجعة الأصناف غير المسعرة (سعر البيع أو الشراء = 0) ---
function showUnpricedProductsAlert() {
    const unpriced = (products || []).filter(p => (parseFloat(p.sellPrice) || 0) <= 0 || (parseFloat(p.buyPrice) || 0) <= 0);
    if (unpriced.length === 0) {
        return alert('✅ ممتاز! جميع الأصناف في المخزن مسعّرة بالكامل (شراء وبيع).');
    }

    const modal = document.getElementById('partyModal');
    if (!modal) return;

    document.getElementById('modalPartyTitle').innerText = 'مراجعة الأصناف غير المسعرة (سعر 0)';
    document.getElementById('modalPartyPhone').innerText = `عدد الأصناف التي تحتاج تسعير: ${unpriced.length} صنف`;
    document.getElementById('modalPartySummary').innerHTML = `
        <span style="color:#dc2626;">اضغط "تعديل السعر" بجانب أي صنف لضبط سعر الشراء والبيع فوراً</span>
    `;

    const rowsHtml = unpriced.map(p => `
        <tr style="background:#fef2f2;">
            <td>${p.code}</td>
            <td><strong>${p.name}</strong></td>
            <td>${(p.stockMain || 0) + (p.stockSub || 0)}</td>
            <td style="color:${(p.buyPrice || 0) <= 0 ? '#dc2626' : '#000'}; font-weight:bold;">${(p.buyPrice || 0).toFixed(2)}</td>
            <td style="color:${(p.sellPrice || 0) <= 0 ? '#dc2626' : '#000'}; font-weight:bold;">${(p.sellPrice || 0).toFixed(2)}</td>
            <td><button type="button" class="btn-primary" style="padding:4px 10px; font-size:0.82rem;" onclick="closeModal(); editInventoryItem('${p.code}');">تعديل السعر</button></td>
        </tr>
    `).join('');

    document.getElementById('modalPartyDetails').innerHTML = `
        <table>
            <thead>
                <tr><th>الكود</th><th>اسم الصنف</th><th>الرصيد</th><th>سعر الشراء</th><th>سعر البيع</th><th>إجراء</th></tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
        </table>
    `;
    modal.style.display = 'flex';
}

// --- 3. ترتيب جدول المخزن تصاعدياً وتنازلياً بالضغط على رأس أي عمود ---
let invSortField = null;
let invSortAsc = true;

function sortInventoryByField(field) {
    if (invSortField === field) {
        invSortAsc = !invSortAsc;
    } else {
        invSortField = field;
        invSortAsc = true;
    }

    products.sort((a, b) => {
        let valA, valB;
        if (field === 'totalQty') {
            valA = (a.stockMain || 0) + (a.stockSub || 0);
            valB = (b.stockMain || 0) + (b.stockSub || 0);
        } else if (field === 'avgCost') {
            valA = typeof getProductAvgCost === 'function' ? getProductAvgCost(a) : (a.buyPrice || 0);
            valB = typeof getProductAvgCost === 'function' ? getProductAvgCost(b) : (b.buyPrice || 0);
        } else if (field === 'name' || field === 'code') {
            return invSortAsc
                ? String(a[field] || '').localeCompare(String(b[field] || ''), 'ar')
                : String(b[field] || '').localeCompare(String(a[field] || ''), 'ar');
        } else {
            valA = parseFloat(a[field]) || 0;
            valB = parseFloat(b[field]) || 0;
        }
        return invSortAsc ? (valA - valB) : (valB - valA);
    });

    filterInventory();
}

(function setupInventoryToolsAndSorting() {
    // إضافة زراري (تصدير المخزن Excel) و (مراجعة التسعير) لشريط الإكسيل في المخزن
    const bar = document.getElementById('excelImportToolbar');
    if (bar) {
        if (!document.getElementById('btnExportInvExcel')) {
            const expBtn = document.createElement('button');
            expBtn.type = 'button';
            expBtn.id = 'btnExportInvExcel';
            expBtn.className = 'btn-save';
            expBtn.style.background = '#0f766e';
            expBtn.innerHTML = '<i class="bi bi-file-earmark-excel"></i> تصدير المخزن Excel';
            expBtn.onclick = exportInventoryToExcelCSV;
            bar.appendChild(expBtn);
        }

        if (!document.getElementById('btnCheckUnpriced')) {
            const unpBtn = document.createElement('button');
            unpBtn.type = 'button';
            unpBtn.id = 'btnCheckUnpriced';
            unpBtn.className = 'btn-primary';
            unpBtn.style.background = '#d97706';
            unpBtn.innerHTML = '<i class="bi bi-tag-fill"></i> مراجعة التسعير (0)';
            unpBtn.onclick = showUnpricedProductsAlert;
            bar.appendChild(unpBtn);
        }
    }

    // تفعيل الترتيب بالضغط على رؤوس أعمدة جدول المخزن
    const stockTable = document.querySelector('#invStockSection table');
    if (stockTable) {
        const ths = stockTable.querySelectorAll('thead th');
        const fieldMap = ['code', 'name', 'stockMain', 'stockSub', 'totalQty', 'buyPrice', 'avgCost', 'wholesalePrice', 'sellPrice'];
        ths.forEach((th, idx) => {
            if (fieldMap[idx]) {
                th.style.cursor = 'pointer';
                th.title = 'اضغط للترتيب تصاعدياً أو تنازلياً';
                th.onclick = () => sortInventoryByField(fieldMap[idx]);
            }
        });
    }
})();
// --- تحويل أزرار أدوات المخزن والإكسيل إلى قائمة منسدلة أنيقة (select / option) ---
(function convertInventoryButtonsToDropdown() {
    const oldBar = document.getElementById('excelImportToolbar');
    if (oldBar) oldBar.style.display = 'none';

    const invSec = document.getElementById('inventory');
    if (!invSec || document.getElementById('inventoryToolsSelectWrapper')) return;

    const unpricedCount = (products || []).filter(p => (parseFloat(p.sellPrice) || 0) <= 0 || (parseFloat(p.buyPrice) || 0) <= 0).length;

    const wrapper = document.createElement('div');
    wrapper.id = 'inventoryToolsSelectWrapper';
    wrapper.style.cssText = 'display:inline-flex; align-items:center; gap:8px; margin:6px 0 12px 0;';

    wrapper.innerHTML = `
        <label for="inventoryToolsSelect" style="font-weight:bold; color:#1e3a8a; font-size:0.95rem;">
            <i class="bi bi-sliders"></i> أدوات المخزن:
        </label>
        <select id="inventoryToolsSelect" style="padding:8px 14px; border:2px solid #2563eb; border-radius:8px; background:#eff6ff; color:#1e3a8a; font-weight:bold; font-size:0.92rem; cursor:pointer; min-width:230px;">
            <option value="">-- اختر إجراء من القائمة --</option>
            <option value="export_excel">📊 تصدير جدول المخزن إلى Excel</option>
            <option value="import_excel">📥 استيراد أصناف من ملف Excel</option>
            <option value="download_tpl">📄 تحميل نموذج Excel الجاهز</option>
            <option value="check_unpriced">🏷️ مراجعة الأصناف غير المسعرة (${unpricedCount})</option>
        </select>
    `;

    const stockSec = document.getElementById('invStockSection');
    if (stockSec && stockSec.parentNode) {
        stockSec.parentNode.insertBefore(wrapper, stockSec);
    } else {
        invSec.insertBefore(wrapper, invSec.firstChild);
    }

    const selectEl = document.getElementById('inventoryToolsSelect');
    selectEl.addEventListener('change', function() {
        const val = this.value;
        this.value = ''; // إعادة القائمة للوضع الافتراضي بعد الاختيار

        if (val === 'export_excel') exportInventoryToExcelCSV();
        else if (val === 'import_excel') triggerExcelProductsImport();
        else if (val === 'download_tpl') downloadExcelImportTemplate();
        else if (val === 'check_unpriced') showUnpricedProductsAlert();
    });
})();
// --- قوائم أدوات منسدلة أنيقة (select / option) للخزينة والعملاء والموردين ---

function exportTreasuryToExcelCSV() {
    const list = treasury.transactions || [];
    if (!list.length) return alert('⚠️ لا توجد حركات مسجلة في الخزينة!');

    const methodNames = { cash: 'كاش', vodafone: 'فودافون كاش', instapay: 'إنستا باي' };
    const headers = ['التاريخ', 'نوع الحركة', 'طريقة الدفع', 'المبلغ (ج.م)', 'البيان / التفاصيل'];
    const rows = list.map(t => [
        `"${String(t.date || '').replace(/"/g, '""')}"`,
        `"${String(t.type || '').replace(/"/g, '""')}"`,
        `"${methodNames[t.method] || t.method || ''}"`,
        (parseFloat(t.amount) || 0).toFixed(2),
        `"${String(t.note || '-').replace(/"/g, '""')}"`
    ].join(','));

    const bom = '\uFEFF';
    const blob = new Blob([bom + headers.join(',') + '\n' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `حركات_الخزينة_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
}

function showExpensesBreakdownModal() {
    const expMap = {};
    let totalAllExp = 0;

    (treasury.transactions || []).forEach(t => {
        if (t.type === 'مصروفات' || t.type === 'صرف راتب') {
            const label = String(t.note || t.type || 'مصروفات عامة').trim();
            const amt = parseFloat(t.amount) || 0;
            expMap[label] = (expMap[label] || 0) + amt;
            totalAllExp += amt;
        }
    });

    const sorted = Object.entries(expMap).sort((a, b) => b[1] - a[1]);
    const modal = document.getElementById('partyModal');
    if (!modal) return;

    document.getElementById('modalPartyTitle').innerText = 'تحليل المصروفات والرواتب حسب البند';
    document.getElementById('modalPartyPhone').innerText = `عدد بنود المصروفات: ${sorted.length}`;
    document.getElementById('modalPartySummary').innerHTML = `
        <span style="color:#dc2626; font-size:1.05rem;">إجمالي المصروفات التشغيلية: ${totalAllExp.toFixed(2)} ج.م</span>
    `;

    const rowsHtml = sorted.map(([name, val]) => {
        const pct = totalAllExp > 0 ? ((val / totalAllExp) * 100).toFixed(1) : '0.0';
        return `
            <tr>
                <td style="text-align:right;"><strong>${name}</strong></td>
                <td style="color:#dc2626; font-weight:bold;">${val.toFixed(2)} ج.م</td>
                <td>${pct}%</td>
            </tr>
        `;
    }).join('');

    document.getElementById('modalPartyDetails').innerHTML = `
        <table>
            <thead>
                <tr><th>بيان المصروف</th><th>الإجمالي (ج.م)</th><th>النسبة</th></tr>
            </thead>
            <tbody>${rowsHtml || '<tr><td colspan="3" style="color:#64748b; padding:15px;">لا توجد مصروفات مسجلة بعد.</td></tr>'}</tbody>
        </table>
    `;
    modal.style.display = 'flex';
}

function exportPartiesToExcelCSV(partyType) {
    const list = (parties || []).filter(p => p.type === partyType);
    if (!list.length) return alert('⚠️ القائمة فارغة!');

    const title = partyType === 'customer' ? 'العملاء' : 'الموردين';
    const headers = ['الاسم', 'رقم الهاتف', 'الرصيد المتبقي (ج.م)'];
    const rows = list.map(p => [
        `"${String(p.name || '').replace(/"/g, '""')}"`,
        `"${String(p.phone || '-').replace(/"/g, '""')}"`,
        (parseFloat(p.balance) || 0).toFixed(2)
    ].join(','));

    const bom = '\uFEFF';
    const blob = new Blob([bom + headers.join(',') + '\n' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `قائمة_${title}_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
}

function sortPartiesByHighestBalance(partyType) {
    const others = parties.filter(p => p.type !== partyType);
    const target = parties
        .filter(p => p.type === partyType)
        .sort((a, b) => (parseFloat(b.balance) || 0) - (parseFloat(a.balance) || 0));
    parties = [...others, ...target];
    renderAll();
}

(function injectUnifiedSectionDropdowns() {
    // 1. قائمة أدوات الخزينة
    const trSec = document.getElementById('treasury');
    if (trSec && !document.getElementById('treasuryToolsDropdownWrap')) {
        const wrap = document.createElement('div');
        wrap.id = 'treasuryToolsDropdownWrap';
        wrap.style.cssText = 'display:inline-flex; align-items:center; gap:8px; margin:6px 0 12px 0;';
        wrap.innerHTML = `
            <label style="font-weight:bold; color:#1e3a8a; font-size:0.95rem;"><i class="bi bi-sliders"></i> أدوات الخزينة:</label>
            <select id="treasuryToolsSelect" style="padding:7px 14px; border:2px solid #2563eb; border-radius:8px; background:#eff6ff; color:#1e3a8a; font-weight:bold; font-size:0.9rem; cursor:pointer; min-width:220px;">
                <option value="">-- اختر إجراء --</option>
                <option value="export_tr">📊 تصدير حركات الخزينة إلى Excel</option>
                <option value="exp_analysis">📋 تحليل المصروفات حسب البند</option>
            </select>
        `;
        const trTable = trSec.querySelector('table');
        if (trTable && trTable.parentNode) trTable.parentNode.insertBefore(wrap, trTable);
        else trSec.appendChild(wrap);

        document.getElementById('treasuryToolsSelect').addEventListener('change', function() {
            const v = this.value;
            this.value = '';
            if (v === 'export_tr') exportTreasuryToExcelCSV();
            else if (v === 'exp_analysis') showExpensesBreakdownModal();
        });
    }

    // 2. قائمة أدوات العملاء والموردين
    ['customer', 'supplier'].forEach(type => {
        const secId = type === 'customer' ? 'customers' : 'suppliers';
        const labelText = type === 'customer' ? 'أدوات العملاء:' : 'أدوات الموردين:';
        const sec = document.getElementById(secId);
        if (sec && !document.getElementById(`${secId}ToolsDropdownWrap`)) {
            const wrap = document.createElement('div');
            wrap.id = `${secId}ToolsDropdownWrap`;
            wrap.style.cssText = 'display:inline-flex; align-items:center; gap:8px; margin:6px 0 12px 0;';
            wrap.innerHTML = `
                <label style="font-weight:bold; color:#1e3a8a; font-size:0.95rem;"><i class="bi bi-sliders"></i> ${labelText}</label>
                <select id="${secId}ToolsSelect" style="padding:7px 14px; border:2px solid #2563eb; border-radius:8px; background:#eff6ff; color:#1e3a8a; font-weight:bold; font-size:0.9rem; cursor:pointer; min-width:220px;">
                    <option value="">-- اختر إجراء --</option>
                    <option value="export_excel">📊 تصدير القائمة إلى Excel</option>
                    <option value="sort_balance">🔽 ترتيب من الأكبر مديونية للأصغر</option>
                </select>
            `;
            const tbl = sec.querySelector('table');
            if (tbl && tbl.parentNode) tbl.parentNode.insertBefore(wrap, tbl);
            else sec.appendChild(wrap);

            document.getElementById(`${secId}ToolsSelect`).addEventListener('change', function() {
                const v = this.value;
                this.value = '';
                if (v === 'export_excel') exportPartiesToExcelCSV(type);
                else if (v === 'sort_balance') sortPartiesByHighestBalance(type);
            });
        }
    });
})();
// --- إضافة خيار (تقرير فواتير وأرباح اليوم) داخل قائمة أدوات الخزينة ---
function openTodayInvoicesAndProfitReport() {
    const todayStr = new Date().toLocaleDateString('ar-EG');
    const todayInvoices = (invoices || []).filter(inv => inv.date === todayStr);

    let todaySales = 0;
    let todaySaleReturns = 0;
    let todayPurchases = 0;
    let todayPurchaseReturns = 0;
    let todaySalesProfit = 0;

    todayInvoices.forEach(inv => {
        if (inv.type === 'مبيعات' || inv.type === 'مرتجع مبيعات') {
            let itemsProfit = 0;
            (inv.items || []).forEach(it => {
                const cost = parseFloat(it.costPrice) || 0;
                const p = it.itemProfit !== undefined
                    ? (parseFloat(it.itemProfit) || 0)
                    : ((parseFloat(it.netTotal) || 0) - ((parseFloat(it.qty) || 0) * cost));
                itemsProfit += p;
            });
            const extraDisc = (parseFloat(inv.invDiscCash) || 0) + (parseFloat(inv.invDiscPctValue) || 0);
            const netInvProfit = itemsProfit - extraDisc;

            if (inv.type === 'مبيعات') {
                todaySales += (parseFloat(inv.total) || 0);
                todaySalesProfit += netInvProfit;
            } else {
                todaySaleReturns += (parseFloat(inv.total) || 0);
                todaySalesProfit -= netInvProfit;
            }
        } else if (inv.type === 'مشتريات') {
            todayPurchases += (parseFloat(inv.total) || 0);
        } else if (inv.type === 'مرتجع مشتريات') {
            todayPurchaseReturns += (parseFloat(inv.total) || 0);
        }
    });

    let todayOpExpenses = 0;
    (treasury.transactions || []).forEach(t => {
        if (t.date === todayStr && (t.type === 'مصروفات' || t.type === 'صرف راتب')) {
            todayOpExpenses += (parseFloat(t.amount) || 0);
        }
    });
    (wasteRecords || []).forEach(w => {
        if (w.date === todayStr) {
            todayOpExpenses += (parseFloat(w.totalLoss) || 0);
        }
    });

    const todayNetProfit = todaySalesProfit - todayOpExpenses;

    const modal = document.getElementById('partyModal');
    if (!modal) return;

    document.getElementById('modalPartyTitle').innerText = `تقرير فواتير وأرباح اليوم (${todayStr})`;
    document.getElementById('modalPartyPhone').innerText = `إجمالي فواتير النهاردة: ${todayInvoices.length} فاتورة`;
    document.getElementById('modalPartySummary').innerHTML = `
        <span style="color:#1e3a8a;">صافي مبيعات اليوم: ${(todaySales - todaySaleReturns).toFixed(2)} ج.م</span>
        <span style="color:#0284c7;">ربح مبيعات اليوم: ${todaySalesProfit.toFixed(2)} ج.م</span>
        <span style="color:${todayNetProfit >= 0 ? '#16a34a' : '#dc2626'}; font-size:1.05rem;">صافي ربح اليوم: ${todayNetProfit.toFixed(2)} ج.م</span>
    `;

    const invRows = todayInvoices.map(inv => `
        <tr>
            <td><strong>${inv.type}</strong></td>
            <td>#${inv.ledger || '1'}</td>
            <td><strong>${inv.partyName}</strong></td>
            <td>${(inv.items || []).length} صنف</td>
            <td><strong>${(parseFloat(inv.total) || 0).toFixed(2)} ج.م</strong></td>
            <td>${(parseFloat(inv.paid) || 0).toFixed(2)} ج.م</td>
        </tr>
    `).join('');

    document.getElementById('modalPartyDetails').innerHTML = `
        <table style="margin-bottom:18px;">
            <thead>
                <tr><th>البيان</th><th>الإجمالي (ج.م)</th></tr>
            </thead>
            <tbody>
                <tr><td>مبيعات النهاردة</td><td style="color:#16a34a; font-weight:bold;">${todaySales.toFixed(2)} ج.م</td></tr>
                <tr><td>مرتجع مبيعات النهاردة</td><td style="color:#ea580c; font-weight:bold;">${todaySaleReturns.toFixed(2)} ج.م</td></tr>
                <tr><td>مشتريات النهاردة</td><td style="color:#1e3a8a; font-weight:bold;">${todayPurchases.toFixed(2)} ج.م</td></tr>
                <tr><td>مرتجع مشتريات النهاردة</td><td style="color:#0284c7; font-weight:bold;">${todayPurchaseReturns.toFixed(2)} ج.م</td></tr>
                <tr><td>المصروفات التشغيلية اليوم</td><td style="color:#dc2626; font-weight:bold;">${todayOpExpenses.toFixed(2)} ج.م</td></tr>
                <tr style="background:#eff6ff; font-size:1.05rem;">
                    <td><strong>صافي الربح الفعلي للنهاردة</strong></td>
                    <td><strong style="color:${todayNetProfit >= 0 ? '#16a34a' : '#dc2626'};">${todayNetProfit.toFixed(2)} ج.م</strong></td>
                </tr>
            </tbody>
        </table>
        <h4><i class="bi bi-receipt"></i> قائمة فواتير النهاردة:</h4>
        <table>
            <thead>
                <tr><th>النوع</th><th>الرقم</th><th>العميل / المورد</th><th>الأصناف</th><th>الإجمالي</th><th>المدفوع</th></tr>
            </thead>
            <tbody>${invRows || '<tr><td colspan="6" style="color:#64748b; padding:15px;">لا توجد فواتير مسجلة اليوم حتى الآن.</td></tr>'}</tbody>
        </table>
    `;

    modal.style.display = 'flex';
}

(function attachTodayReportOption() {
    const trSelect = document.getElementById('treasuryToolsSelect');
    if (!trSelect) return;

    if (!trSelect.querySelector('option[value="today_full_report"]')) {
        const opt = document.createElement('option');
        opt.value = 'today_full_report';
        opt.innerText = '📅 تقرير فواتير وأرباح اليوم (النهاردة)';
        trSelect.appendChild(opt);
    }

    trSelect.addEventListener('change', function() {
        if (this.value === 'today_full_report') {
            this.value = '';
            openTodayInvoicesAndProfitReport();
        }
    });
})();
// --- إصلاح تشغيل خيار (تقرير فواتير وأرباح اليوم) داخل قائمة أدوات الخزينة ---
(function fixTreasuryDropdownOptions() {
    const oldSel = document.getElementById('treasuryToolsSelect');
    if (!oldSel) return;

    const newSel = oldSel.cloneNode(true);
    if (!newSel.querySelector('option[value="today_full_report"]')) {
        const opt = document.createElement('option');
        opt.value = 'today_full_report';
        opt.innerText = '📅 تقرير فواتير وأرباح اليوم (النهاردة)';
        newSel.appendChild(opt);
    }

    oldSel.parentNode.replaceChild(newSel, oldSel);

    newSel.addEventListener('change', function() {
        const v = this.value;
        this.value = '';
        if (v === 'export_tr') exportTreasuryToExcelCSV();
        else if (v === 'exp_analysis') showExpensesBreakdownModal();
        else if (v === 'today_full_report') openTodayInvoicesAndProfitReport();
    });
})();
// --- تفعيل البحث بأي يوم في تقرير فواتير وأرباح اليوم (مثل: يوم 15 شهر 12 سنه 2026 أو 15/12/2026) ---
function parseFlexibleDayQuery(queryStr) {
    const todayStr = new Date().toLocaleDateString('ar-EG');
    if (!queryStr || !queryStr.trim()) return todayStr;

    let raw = String(queryStr)
        .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
        .trim()
        .toLowerCase();

    const arabicMonths = {
        'يناير': '1', 'فبراير': '2', 'مارس': '3', 'ابريل': '4', 'أبريل': '4',
        'مايو': '5', 'يونيو': '6', 'يوليو': '7', 'اغسطس': '8', 'أغسطس': '8',
        'سبتمبر': '9', 'اكتوبر': '10', 'أكتوبر': '10', 'نوفمبر': '11', 'ديسمبر': '12'
    };
    Object.keys(arabicMonths).forEach(mName => {
        if (raw.includes(mName)) raw = raw.replace(mName, ' ' + arabicMonths[mName] + ' ');
    });

    const nums = raw.match(/\d+/g) || [];
    if (nums.length >= 3) {
        const d = parseInt(nums[0], 10);
        const m = parseInt(nums[1], 10);
        const y = parseInt(nums[2], 10);
        return `${d}/${m}/${y}`;
    }
    return raw;
}

function normalizeDateForDayMatch(dateStr) {
    const clean = String(dateStr || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();
    const nums = clean.match(/\d+/g) || [];
    if (nums.length >= 3) {
        return `${parseInt(nums[0], 10)}/${parseInt(nums[1], 10)}/${parseInt(nums[2], 10)}`;
    }
    return clean;
}

function renderFilteredDayReport(userQuery) {
    const targetNorm = parseFlexibleDayQuery(userQuery);
    const displayTitle = userQuery && userQuery.trim() ? userQuery.trim() : new Date().toLocaleDateString('ar-EG');

    const dayInvoices = (invoices || []).filter(inv => normalizeDateForDayMatch(inv.date) === targetNorm);

    let daySales = 0, daySaleReturns = 0, dayPurchases = 0, dayPurchaseReturns = 0, daySalesProfit = 0;

    dayInvoices.forEach(inv => {
        if (inv.type === 'مبيعات' || inv.type === 'مرتجع مبيعات') {
            let itemsProfit = 0;
            (inv.items || []).forEach(it => {
                const cost = parseFloat(it.costPrice) || 0;
                const p = it.itemProfit !== undefined
                    ? (parseFloat(it.itemProfit) || 0)
                    : ((parseFloat(it.netTotal) || 0) - ((parseFloat(it.qty) || 0) * cost));
                itemsProfit += p;
            });
            const extraDisc = (parseFloat(inv.invDiscCash) || 0) + (parseFloat(inv.invDiscPctValue) || 0);
            const netInvProfit = itemsProfit - extraDisc;

            if (inv.type === 'مبيعات') {
                daySales += (parseFloat(inv.total) || 0);
                daySalesProfit += netInvProfit;
            } else {
                daySaleReturns += (parseFloat(inv.total) || 0);
                daySalesProfit -= netInvProfit;
            }
        } else if (inv.type === 'مشتريات') {
            dayPurchases += (parseFloat(inv.total) || 0);
        } else if (inv.type === 'مرتجع مشتريات') {
            dayPurchaseReturns += (parseFloat(inv.total) || 0);
        }
    });

    let dayOpExpenses = 0;
    (treasury.transactions || []).forEach(t => {
        if (normalizeDateForDayMatch(t.date) === targetNorm && (t.type === 'مصروفات' || t.type === 'صرف راتب')) {
            dayOpExpenses += (parseFloat(t.amount) || 0);
        }
    });
    (wasteRecords || []).forEach(w => {
        if (normalizeDateForDayMatch(w.date) === targetNorm) {
            dayOpExpenses += (parseFloat(w.totalLoss) || 0);
        }
    });

    const dayNetProfit = daySalesProfit - dayOpExpenses;

    document.getElementById('modalPartyTitle').innerText = `تقرير فواتير وأرباح: ${displayTitle}`;
    document.getElementById('modalPartyPhone').innerText = `عدد الفواتير في هذا اليوم: ${dayInvoices.length} فاتورة`;

    const invRows = dayInvoices.map(inv => `
        <tr>
            <td><strong>${inv.type}</strong></td>
            <td>#${inv.ledger || '1'}</td>
            <td><strong>${inv.partyName}</strong></td>
            <td>${(inv.items || []).length} صنف</td>
            <td><strong>${(parseFloat(inv.total) || 0).toFixed(2)} ج.م</strong></td>
            <td>${(parseFloat(inv.paid) || 0).toFixed(2)} ج.م</td>
        </tr>
    `).join('');

    const container = document.getElementById('dayReportDynamicBody');
    if (!container) return;

    container.innerHTML = `
        <div style="display:flex; gap:12px; flex-wrap:wrap; background:#f8fafc; padding:10px; border-radius:8px; margin-bottom:14px; font-weight:bold; border:1px solid #cbd5e1;">
            <span style="color:#1e3a8a;">صافي المبيعات: ${(daySales - daySaleReturns).toFixed(2)} ج.م</span>
            <span style="color:#0284c7;">ربح المبيعات: ${daySalesProfit.toFixed(2)} ج.م</span>
            <span style="color:${dayNetProfit >= 0 ? '#16a34a' : '#dc2626'}; font-size:1.05rem;">صافي الربح الفعلي: ${dayNetProfit.toFixed(2)} ج.م</span>
        </div>

        <table style="margin-bottom:18px;">
            <thead>
                <tr><th>البيان</th><th>الإجمالي (ج.م)</th></tr>
            </thead>
            <tbody>
                <tr><td>المبيعات</td><td style="color:#16a34a; font-weight:bold;">${daySales.toFixed(2)} ج.م</td></tr>
                <tr><td>مرتجع المبيعات</td><td style="color:#ea580c; font-weight:bold;">${daySaleReturns.toFixed(2)} ج.م</td></tr>
                <tr><td>المشتريات</td><td style="color:#1e3a8a; font-weight:bold;">${dayPurchases.toFixed(2)} ج.م</td></tr>
                <tr><td>مرتجع المشتريات</td><td style="color:#0284c7; font-weight:bold;">${dayPurchaseReturns.toFixed(2)} ج.م</td></tr>
                <tr><td>المصروفات التشغيلية والرواتب</td><td style="color:#dc2626; font-weight:bold;">${dayOpExpenses.toFixed(2)} ج.م</td></tr>
                <tr style="background:#eff6ff; font-size:1.05rem;">
                    <td><strong>صافي الربح الفعلي لليوم</strong></td>
                    <td><strong style="color:${dayNetProfit >= 0 ? '#16a34a' : '#dc2626'};">${dayNetProfit.toFixed(2)} ج.م</strong></td>
                </tr>
            </tbody>
        </table>
        <h4><i class="bi bi-receipt"></i> قائمة فواتير هذا اليوم:</h4>
        <table>
            <thead>
                <tr><th>النوع</th><th>الرقم</th><th>العميل / المورد</th><th>الأصناف</th><th>الإجمالي</th><th>المدفوع</th></tr>
            </thead>
            <tbody>${invRows || '<tr><td colspan="6" style="color:#64748b; padding:15px;">لا توجد فواتير مسجلة في هذا التاريخ.</td></tr>'}</tbody>
        </table>
    `;
}

openTodayInvoicesAndProfitReport = function() {
    const modal = document.getElementById('partyModal');
    if (!modal) return;

    document.getElementById('modalPartySummary').innerHTML = `
        <input type="text" id="dayReportQueryInput" placeholder="اكتب التاريخ (مثال: يوم 15 شهر 12 سنه 2026 أو 15/12/2026)..." oninput="renderFilteredDayReport(this.value)" style="width:100%; max-width:480px; padding:8px 12px; border:2px solid #2563eb; border-radius:8px; font-size:0.95rem;">
    `;

    document.getElementById('modalPartyDetails').innerHTML = `<div id="dayReportDynamicBody"></div>`;

    modal.style.display = 'flex';
    renderFilteredDayReport('');
};
// --- حفظ أرشيف تقرير الأيام الدائم (erp_daily_archive) حتى لا يتمسح عند التصفير ---
let permanentDailyArchive = JSON.parse(localStorage.getItem('erp_daily_archive')) || {};

function archiveCurrentDaysBeforeReset() {
    // 1. أرشفة الفواتير الحالية حسب اليوم
    (invoices || []).forEach(inv => {
        const dayKey = normalizeDateForDayMatch(inv.date);
        if (!dayKey) return;
        if (!permanentDailyArchive[dayKey]) {
            permanentDailyArchive[dayKey] = { invoices: [], opExpenses: 0 };
        }
        // تجنب تكرار نفس الفاتورة إذا كانت مؤرشفة مسبقاً
        const exists = permanentDailyArchive[dayKey].invoices.some(
            oldInv => oldInv.type === inv.type && String(oldInv.ledger) === String(inv.ledger) && oldInv.total === inv.total
        );
        if (!exists) {
            permanentDailyArchive[dayKey].invoices.push(JSON.parse(JSON.stringify(inv)));
        }
    });

    // 2. أرشفة المصروفات التشغيلية والرواتب حسب اليوم
    (treasury.transactions || []).forEach(t => {
        if (t.type === 'مصروفات' || t.type === 'صرف راتب') {
            const dayKey = normalizeDateForDayMatch(t.date);
            if (!dayKey) return;
            if (!permanentDailyArchive[dayKey]) {
                permanentDailyArchive[dayKey] = { invoices: [], opExpenses: 0 };
            }
            permanentDailyArchive[dayKey].opExpenses += (parseFloat(t.amount) || 0);
        }
    });

    // 3. أرشفة الهالك / التالف حسب اليوم
    (wasteRecords || []).forEach(w => {
        const dayKey = normalizeDateForDayMatch(w.date);
        if (!dayKey) return;
        if (!permanentDailyArchive[dayKey]) {
            permanentDailyArchive[dayKey] = { invoices: [], opExpenses: 0 };
        }
        permanentDailyArchive[dayKey].opExpenses += (parseFloat(w.totalLoss) || 0);
    });

    localStorage.setItem('erp_daily_archive', JSON.stringify(permanentDailyArchive));
}

// ربط أرشفة الأيام بزر "تصفير الخزينة والأرباح" قبل المسح
const _prevResetWithDailyArchive = resetAllTreasuryAndProfit;
resetAllTreasuryAndProfit = function() {
    archiveCurrentDaysBeforeReset();
    _prevResetWithDailyArchive();
};

// تحديث دالة عرض اليوم لتجمع (الأرشيف الدائم + البيانات الحالية) معاً
renderFilteredDayReport = function(userQuery) {
    const targetNorm = parseFlexibleDayQuery(userQuery);
    const displayTitle = userQuery && userQuery.trim() ? userQuery.trim() : new Date().toLocaleDateString('ar-EG');

    const archivedDay = permanentDailyArchive[targetNorm] || { invoices: [], opExpenses: 0 };
    const liveDayInvoices = (invoices || []).filter(inv => normalizeDateForDayMatch(inv.date) === targetNorm);

    // دمج الفواتير المؤرشفة مع الفواتير الحية بدون تكرار
    const combinedInvoices = [...archivedDay.invoices];
    liveDayInvoices.forEach(inv => {
        const alreadyIn = combinedInvoices.some(
            oldInv => oldInv.type === inv.type && String(oldInv.ledger) === String(inv.ledger) && oldInv.total === inv.total
        );
        if (!alreadyIn) combinedInvoices.push(inv);
    });

    let daySales = 0, daySaleReturns = 0, dayPurchases = 0, dayPurchaseReturns = 0, daySalesProfit = 0;

    combinedInvoices.forEach(inv => {
        if (inv.type === 'مبيعات' || inv.type === 'مرتجع مبيعات') {
            let itemsProfit = 0;
            (inv.items || []).forEach(it => {
                const cost = parseFloat(it.costPrice) || 0;
                const p = it.itemProfit !== undefined
                    ? (parseFloat(it.itemProfit) || 0)
                    : ((parseFloat(it.netTotal) || 0) - ((parseFloat(it.qty) || 0) * cost));
                itemsProfit += p;
            });
            const extraDisc = (parseFloat(inv.invDiscCash) || 0) + (parseFloat(inv.invDiscPctValue) || 0);
            const netInvProfit = itemsProfit - extraDisc;

            if (inv.type === 'مبيعات') {
                daySales += (parseFloat(inv.total) || 0);
                daySalesProfit += netInvProfit;
            } else {
                daySaleReturns += (parseFloat(inv.total) || 0);
                daySalesProfit -= netInvProfit;
            }
        } else if (inv.type === 'مشتريات') {
            dayPurchases += (parseFloat(inv.total) || 0);
        } else if (inv.type === 'مرتجع مشتريات') {
            dayPurchaseReturns += (parseFloat(inv.total) || 0);
        }
    });

    let liveDayOpExpenses = 0;
    (treasury.transactions || []).forEach(t => {
        if (normalizeDateForDayMatch(t.date) === targetNorm && (t.type === 'مصروفات' || t.type === 'صرف راتب')) {
            liveDayOpExpenses += (parseFloat(t.amount) || 0);
        }
    });
    (wasteRecords || []).forEach(w => {
        if (normalizeDateForDayMatch(w.date) === targetNorm) {
            liveDayOpExpenses += (parseFloat(w.totalLoss) || 0);
        }
    });

    const totalDayOpExpenses = (parseFloat(archivedDay.opExpenses) || 0) + liveDayOpExpenses;
    const dayNetProfit = daySalesProfit - totalDayOpExpenses;

    document.getElementById('modalPartyTitle').innerText = `تقرير فواتير وأرباح: ${displayTitle}`;
    document.getElementById('modalPartyPhone').innerText = `عدد الفواتير في هذا اليوم: ${combinedInvoices.length} فاتورة (محفوظ بالأرشيف الدائم)`;

    const invRows = combinedInvoices.map(inv => `
        <tr>
            <td><strong>${inv.type}</strong></td>
            <td>#${inv.ledger || '1'}</td>
            <td><strong>${inv.partyName}</strong></td>
            <td>${(inv.items || []).length} صنف</td>
            <td><strong>${(parseFloat(inv.total) || 0).toFixed(2)} ج.م</strong></td>
            <td>${(parseFloat(inv.paid) || 0).toFixed(2)} ج.م</td>
        </tr>
    `).join('');

    const container = document.getElementById('dayReportDynamicBody');
    if (!container) return;

    container.innerHTML = `
        <div style="display:flex; gap:12px; flex-wrap:wrap; background:#f8fafc; padding:10px; border-radius:8px; margin-bottom:14px; font-weight:bold; border:1px solid #cbd5e1;">
            <span style="color:#1e3a8a;">صافي المبيعات: ${(daySales - daySaleReturns).toFixed(2)} ج.م</span>
            <span style="color:#0284c7;">ربح المبيعات: ${daySalesProfit.toFixed(2)} ج.م</span>
            <span style="color:${dayNetProfit >= 0 ? '#16a34a' : '#dc2626'}; font-size:1.05rem;">صافي الربح الفعلي: ${dayNetProfit.toFixed(2)} ج.م</span>
        </div>

        <table style="margin-bottom:18px;">
            <thead>
                <tr><th>البيان</th><th>الإجمالي (ج.م)</th></tr>
            </thead>
            <tbody>
                <tr><td>المبيعات</td><td style="color:#16a34a; font-weight:bold;">${daySales.toFixed(2)} ج.م</td></tr>
                <tr><td>مرتجع المبيعات</td><td style="color:#ea580c; font-weight:bold;">${daySaleReturns.toFixed(2)} ج.م</td></tr>
                <tr><td>المشتريات</td><td style="color:#1e3a8a; font-weight:bold;">${dayPurchases.toFixed(2)} ج.م</td></tr>
                <tr><td>مرتجع المشتريات</td><td style="color:#0284c7; font-weight:bold;">${dayPurchaseReturns.toFixed(2)} ج.م</td></tr>
                <tr><td>المصروفات التشغيلية والرواتب</td><td style="color:#dc2626; font-weight:bold;">${totalDayOpExpenses.toFixed(2)} ج.م</td></tr>
                <tr style="background:#eff6ff; font-size:1.05rem;">
                    <td><strong>صافي الربح الفعلي لليوم</strong></td>
                    <td><strong style="color:${dayNetProfit >= 0 ? '#16a34a' : '#dc2626'};">${dayNetProfit.toFixed(2)} ج.م</strong></td>
                </tr>
            </tbody>
        </table>
        <h4><i class="bi bi-receipt"></i> قائمة فواتير هذا اليوم:</h4>
        <table>
            <thead>
                <tr><th>النوع</th><th>الرقم</th><th>العميل / المورد</th><th>الأصناف</th><th>الإجمالي</th><th>المدفوع</th></tr>
            </thead>
            <tbody>${invRows || '<tr><td colspan="6" style="color:#64748b; padding:15px;">لا توجد فواتير مسجلة في هذا التاريخ.</td></tr>'}</tbody>
        </table>
    `;
};
// --- شمل الأرشيف الشهري واليومي والأقساط والملاحظات داخل ملف النسخة الاحتياطية (نسخ / استعادة) ---
exportBackup = function() {
    const fullBackupData = {
        products: products || [],
        parties: parties || [],
        invoices: invoices || [],
        treasury: treasury || { cash: 0, vodafone: 0, instapay: 0, transactions: [] },
        employees: employees || [],
        openingRecords: openingRecords || [],
        wasteRecords: wasteRecords || [],
        auditRecords: typeof auditRecords !== 'undefined' ? auditRecords : [],
        // الأرشيف الدائم والإضافات المتقدمة
        monthlyArchive: JSON.parse(localStorage.getItem('erp_monthly_archive')) || {},
        dailyArchive: JSON.parse(localStorage.getItem('erp_daily_archive')) || {},
        installments: JSON.parse(localStorage.getItem('erp_installments')) || [],
        shopNotes: JSON.parse(localStorage.getItem('erp_shop_notes')) || [],
        productBundles: JSON.parse(localStorage.getItem('erp_product_bundles')) || [],
        companyInfo: JSON.parse(localStorage.getItem('erp_company_info')) || COMPANY_INFO
    };

    const blob = new Blob([JSON.stringify(fullBackupData, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `نسخة_احتياطية_شاملة_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
};

importBackup = function(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);
            if (data.products) products = data.products;
            if (data.parties) parties = data.parties;
            if (data.invoices) invoices = data.invoices;
            if (data.treasury) treasury = data.treasury;
            if (data.employees) employees = data.employees;
            if (data.openingRecords) openingRecords = data.openingRecords;
            if (data.wasteRecords) wasteRecords = data.wasteRecords;
            if (data.auditRecords && typeof auditRecords !== 'undefined') {
                auditRecords = data.auditRecords;
                localStorage.setItem('erp_audit_records', JSON.stringify(auditRecords));
            }

            // استعادة الأرشيف الدائم والإضافات المتقدمة
            if (data.monthlyArchive) {
                permanentMonthlyArchive = data.monthlyArchive;
                localStorage.setItem('erp_monthly_archive', JSON.stringify(permanentMonthlyArchive));
            }
            if (data.dailyArchive) {
                permanentDailyArchive = data.dailyArchive;
                localStorage.setItem('erp_daily_archive', JSON.stringify(permanentDailyArchive));
            }
            if (data.installments) {
                installmentsList = data.installments;
                localStorage.setItem('erp_installments', JSON.stringify(installmentsList));
            }
            if (data.shopNotes) {
                shopDailyNotes = data.shopNotes;
                localStorage.setItem('erp_shop_notes', JSON.stringify(shopDailyNotes));
                if (typeof updateShopNotesBadge === 'function') updateShopNotesBadge();
            }
            if (data.productBundles) {
                productBundles = data.productBundles;
                localStorage.setItem('erp_product_bundles', JSON.stringify(productBundles));
            }
            if (data.companyInfo) {
                Object.assign(COMPANY_INFO, data.companyInfo);
                localStorage.setItem('erp_company_info', JSON.stringify(COMPANY_INFO));
            }

            saveAll();
            alert('✅ تم استعادة النسخة الاحتياطية الشاملة (بما فيها أرشيف الشهور والأيام والأقساط) بنجاح!');
        } catch (err) {
            alert('❌ ملف النسخة الاحتياطية غير صالح أو تالف!');
        }
    };
    reader.readAsText(file);
};
// --- طباعة الباركود على استيكر واحد (بدون الرقم وبدون السعر وبدون اللينك) ---
printProductBarcode = function(code, name, defaultQty) {
    const prod = (products || []).find(p => String(p.code).trim() === String(code).trim());
    const itemName = name || (prod ? prod.name : 'صنف');

    const qtyInput = prompt(`طباعة باركود للصنف: ${itemName}\nأدخل عدد الاستيكرات المطلوب طباعتها:`, defaultQty && defaultQty > 0 ? String(defaultQty) : '1');
    if (qtyInput === null) return;
    const copies = Math.max(1, parseInt(qtyInput) || 1);

    if (typeof setDynamicPageRule === 'function') {
        setDynamicPageRule(`
            @page {
                size: 50mm 25mm;
                margin: 0mm !important;
            }
            html, body {
                margin: 0 !important;
                padding: 0 !important;
                width: 50mm !important;
            }
            .single-barcode-sticker {
                width: 50mm !important;
                height: 24.5mm !important;
                max-height: 24.5mm !important;
                box-sizing: border-box !important;
                padding: 1mm 1.5mm !important;
                margin: 0 !important;
                overflow: hidden !important;
                display: flex !important;
                flex-direction: column !important;
                justify-content: center !important;
                align-items: center !important;
                text-align: center !important;
                page-break-after: always !important;
                break-after: page !important;
            }
            .single-barcode-sticker:last-child {
                page-break-after: auto !important;
                break-after: auto !important;
            }
        `);
    }

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);

    let stickersHtml = '';
    for (let i = 0; i < copies; i++) {
        stickersHtml += `
            <div class="single-barcode-sticker" style="font-family:Tahoma, Arial, sans-serif; color:#000; background:#fff;">
                <div style="font-size:8.5px; font-weight:bold; line-height:1.1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; width:100%;">
                    ${COMPANY_INFO.name}
                </div>
                <div style="font-size:10px; font-weight:900; line-height:1.2; margin:0.8mm 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; width:100%;">
                    ${itemName}
                </div>
                <svg class="barcode-svg-item" data-code="${code}"></svg>
            </div>
        `;
    }

    printDiv.innerHTML = stickersHtml;

    if (typeof JsBarcode === 'function') {
        printDiv.querySelectorAll('.barcode-svg-item').forEach(svg => {
            try {
                JsBarcode(svg, String(code), {
                    format: 'CODE128',
                    width: 1.4,
                    height: 30,
                    displayValue: false,
                    margin: 0
                });
            } catch (e) {}
        });
    }

    setTimeout(() => window.print(), 120);
};
// --- لوحة تحكم مرئية كاملة في إعدادات ومقاس وتصميم استيكر الباركود ---
let barcodeSettings = Object.assign({
    widthMm: 50,
    heightMm: 25,
    barWidth: 1.4,
    barHeight: 30,
    companyFontSize: 8.5,
    nameFontSize: 10,
    showCompany: true,
    showName: true,
    showCode: false,
    showPrice: false
}, JSON.parse(localStorage.getItem('erp_barcode_settings') || '{}'));

function saveBarcodeSettings() {
    localStorage.setItem('erp_barcode_settings', JSON.stringify(barcodeSettings));
}

function generateSingleStickerHtml(code, itemName, itemPrice) {
    const s = barcodeSettings;
    const footerParts = [];
    if (s.showCode) footerParts.push(code);
    if (s.showPrice) footerParts.push(`${itemPrice} ج.م`);
    const footerLine = footerParts.length > 0
        ? `<div style="font-size:8.5px; font-weight:900; line-height:1.1; margin-top:0.4mm;">${footerParts.join(' &nbsp;|&nbsp; ')}</div>`
        : '';

    return `
        <div class="single-barcode-sticker" style="font-family:Tahoma, Arial, sans-serif; color:#000; background:#fff;">
            ${s.showCompany ? `<div style="font-size:${s.companyFontSize}px; font-weight:bold; line-height:1.1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; width:100%;">${COMPANY_INFO.name}</div>` : ''}
            ${s.showName ? `<div style="font-size:${s.nameFontSize}px; font-weight:900; line-height:1.15; margin:0.6mm 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; width:100%;">${itemName}</div>` : ''}
            <svg class="barcode-svg-item" data-code="${code}"></svg>
            ${footerLine}
        </div>
    `;
}

function renderBarcodeSvgsInContainer(container) {
    if (typeof JsBarcode !== 'function' || !container) return;
    const s = barcodeSettings;
    container.querySelectorAll('.barcode-svg-item').forEach(svg => {
        const c = svg.getAttribute('data-code') || '123456';
        try {
            JsBarcode(svg, String(c), {
                format: 'CODE128',
                width: parseFloat(s.barWidth) || 1.4,
                height: parseInt(s.barHeight) || 30,
                displayValue: false,
                margin: 0
            });
        } catch (e) {}
    });
}

printProductBarcode = function(code, name, defaultQty) {
    const prod = (products || []).find(p => String(p.code).trim() === String(code).trim());
    const itemName = name || (prod ? prod.name : 'صنف');
    const itemPrice = prod ? (parseFloat(prod.sellPrice) || 0).toFixed(2) : '0.00';

    const qtyInput = prompt(`طباعة باركود للصنف: ${itemName}\nأدخل عدد الاستيكرات المطلوب طباعتها:`, defaultQty && defaultQty > 0 ? String(defaultQty) : '1');
    if (qtyInput === null) return;
    const copies = Math.max(1, parseInt(qtyInput) || 1);

    const w = parseFloat(barcodeSettings.widthMm) || 50;
    const h = parseFloat(barcodeSettings.heightMm) || 25;
    const safeH = Math.max(10, h - 0.5);

    if (typeof setDynamicPageRule === 'function') {
        setDynamicPageRule(`
            @page { size: ${w}mm ${h}mm; margin: 0mm !important; }
            html, body { margin: 0 !important; padding: 0 !important; width: ${w}mm !important; }
            .single-barcode-sticker {
                width: ${w}mm !important;
                height: ${safeH}mm !important;
                max-height: ${safeH}mm !important;
                box-sizing: border-box !important;
                padding: 1mm 1.5mm !important;
                margin: 0 !important;
                overflow: hidden !important;
                display: flex !important;
                flex-direction: column !important;
                justify-content: center !important;
                align-items: center !important;
                text-align: center !important;
                page-break-after: always !important;
                break-after: page !important;
            }
            .single-barcode-sticker:last-child {
                page-break-after: auto !important;
                break-after: auto !important;
            }
        `);
    }

    let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
    document.body.appendChild(printDiv);

    let stickersHtml = '';
    for (let i = 0; i < copies; i++) {
        stickersHtml += generateSingleStickerHtml(code, itemName, itemPrice);
    }
    printDiv.innerHTML = stickersHtml;
    renderBarcodeSvgsInContainer(printDiv);

    setTimeout(() => window.print(), 120);
};
function openBarcodeDesignerModal() {
    let modal = document.getElementById('barcodeDesignerModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'barcodeDesignerModal';
        modal.style.cssText = 'display:none; position:fixed; inset:0; background:rgba(15,23,42,0.72); z-index:99999; justify-content:center; align-items:center; padding:12px;';
        document.body.appendChild(modal);
    }

    const s = barcodeSettings;
    modal.innerHTML = `
        <div style="background:#fff; width:95%; max-width:560px; max-height:90vh; overflow-y:auto; border-radius:14px; padding:20px; position:relative; box-shadow:0 15px 35px rgba(0,0,0,0.3); direction:rtl;">
            <button type="button" onclick="document.getElementById('barcodeDesignerModal').style.display='none'" style="position:absolute; left:16px; top:14px; background:#ef4444; color:#fff; border:none; border-radius:8px; padding:4px 12px; font-size:1.1rem; cursor:pointer;">×</button>
            <h3 style="color:#1e3a8a; margin-bottom:14px;"><i class="bi bi-upc-scan"></i> إعدادات ومقاس استيكر الباركود</h3>

            <div style="background:#f1f5f9; padding:14px; border-radius:10px; margin-bottom:14px; text-align:center; border:1px dashed #64748b;">
                <div style="font-size:0.82rem; color:#475569; margin-bottom:6px; font-weight:bold;">معاينة حية لشكل الاستيكر:</div>
                <div id="barcodeLivePreviewBox" style="display:inline-flex; justify-content:center; align-items:center; background:#fff; border:1.5px solid #000; border-radius:4px; overflow:hidden; box-shadow:0 2px 8px rgba(0,0,0,0.1);"></div>
            </div>

            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;">
                <div>
                    <label style="font-size:0.85rem; font-weight:bold;">عرض الاستيكر (مم):</label>
                    <input type="number" id="bc_widthMm" value="${s.widthMm}" step="1" min="20" max="120" oninput="updateBarcodePreviewLive()" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;">
                </div>
                <div>
                    <label style="font-size:0.85rem; font-weight:bold;">ارتفاع الاستيكر (مم):</label>
                    <input type="number" id="bc_heightMm" value="${s.heightMm}" step="1" min="15" max="100" oninput="updateBarcodePreviewLive()" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;">
                </div>
                <div>
                    <label style="font-size:0.85rem; font-weight:bold;">سُمك خطوط الباركود (1 - 2.5):</label>
                    <input type="number" id="bc_barWidth" value="${s.barWidth}" step="0.1" min="0.8" max="3" oninput="updateBarcodePreviewLive()" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;">
                </div>
                <div>
                    <label style="font-size:0.85rem; font-weight:bold;">ارتفاع خطوط الباركود (15 - 50):</label>
                    <input type="number" id="bc_barHeight" value="${s.barHeight}" step="1" min="12" max="60" oninput="updateBarcodePreviewLive()" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;">
                </div>
                <div>
                    <label style="font-size:0.85rem; font-weight:bold;">حجم خط اسم الشركة:</label>
                    <input type="number" id="bc_compSize" value="${s.companyFontSize}" step="0.5" min="6" max="16" oninput="updateBarcodePreviewLive()" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;">
                </div>
                <div>
                    <label style="font-size:0.85rem; font-weight:bold;">حجم خط اسم الصنف:</label>
                    <input type="number" id="bc_nameSize" value="${s.nameFontSize}" step="0.5" min="6" max="18" oninput="updateBarcodePreviewLive()" style="width:100%; padding:7px; border:1px solid #cbd5e1; border-radius:6px;">
                </div>
            </div>

            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; background:#f8fafc; padding:10px; border-radius:8px; border:1px solid #e2e8f0; margin-bottom:14px;">
                <label style="display:flex; align-items:center; gap:6px; font-weight:bold; cursor:pointer;">
                    <input type="checkbox" id="bc_showCompany" ${s.showCompany ? 'checked' : ''} onchange="updateBarcodePreviewLive()"> إظهار اسم الشركة
                </label>
                <label style="display:flex; align-items:center; gap:6px; font-weight:bold; cursor:pointer;">
                    <input type="checkbox" id="bc_showName" ${s.showName ? 'checked' : ''} onchange="updateBarcodePreviewLive()"> إظهار اسم الصنف
                </label>
                <label style="display:flex; align-items:center; gap:6px; font-weight:bold; cursor:pointer;">
                    <input type="checkbox" id="bc_showCode" ${s.showCode ? 'checked' : ''} onchange="updateBarcodePreviewLive()"> إظهار رقم الكود
                </label>
                <label style="display:flex; align-items:center; gap:6px; font-weight:bold; cursor:pointer;">
                    <input type="checkbox" id="bc_showPrice" ${s.showPrice ? 'checked' : ''} onchange="updateBarcodePreviewLive()"> إظهار السعر
                </label>
            </div>

            <div style="text-align:center;">
                <button type="button" class="btn-save" style="padding:9px 24px; font-size:0.95rem;" onclick="saveBarcodeDesignerChanges()">
                    <i class="bi bi-check-circle"></i> حفظ الإعدادات
                </button>
            </div>
        </div>
    `;

    modal.style.display = 'flex';
    updateBarcodePreviewLive();
}
function updateBarcodePreviewLive() {
    barcodeSettings.widthMm = parseFloat(document.getElementById('bc_widthMm').value) || 50;
    barcodeSettings.heightMm = parseFloat(document.getElementById('bc_heightMm').value) || 25;
    barcodeSettings.barWidth = parseFloat(document.getElementById('bc_barWidth').value) || 1.4;
    barcodeSettings.barHeight = parseInt(document.getElementById('bc_barHeight').value) || 30;
    barcodeSettings.companyFontSize = parseFloat(document.getElementById('bc_compSize').value) || 8.5;
    barcodeSettings.nameFontSize = parseFloat(document.getElementById('bc_nameSize').value) || 10;
    barcodeSettings.showCompany = document.getElementById('bc_showCompany').checked;
    barcodeSettings.showName = document.getElementById('bc_showName').checked;
    barcodeSettings.showCode = document.getElementById('bc_showCode').checked;
    barcodeSettings.showPrice = document.getElementById('bc_showPrice').checked;

    const previewBox = document.getElementById('barcodeLivePreviewBox');
    if (!previewBox) return;

    previewBox.style.width = `${barcodeSettings.widthMm}mm`;
    previewBox.style.height = `${barcodeSettings.heightMm}mm`;
    previewBox.innerHTML = generateSingleStickerHtml('100025', 'صنف تجريبي للمعاينة', '150.00');
    const inner = previewBox.querySelector('.single-barcode-sticker');
    if (inner) {
        inner.style.width = '100%';
        inner.style.height = '100%';
        inner.style.display = 'flex';
        inner.style.flexDirection = 'column';
        inner.style.justifyContent = 'center';
        inner.style.alignItems = 'center';
        inner.style.padding = '1mm 1.5mm';
    }
    renderBarcodeSvgsInContainer(previewBox);
}

function saveBarcodeDesignerChanges() {
    updateBarcodePreviewLive();
    saveBarcodeSettings();
    document.getElementById('barcodeDesignerModal').style.display = 'none';
    alert('✅ تم حفظ إعدادات ومقاس الباركود بنجاح!');
}

// إضافة خيار "إعدادات ومقاس الباركود" داخل قائمة "أدوات المخزن" المنسدلة
(function attachBarcodeSettingsOption() {
    const oldSel = document.getElementById('inventoryToolsSelect');
    if (!oldSel) return;

    const newSel = oldSel.cloneNode(true);
    if (!newSel.querySelector('option[value="barcode_settings"]')) {
        const opt = document.createElement('option');
        opt.value = 'barcode_settings';
        opt.innerText = '⚙️ إعدادات ومقاس الباركود';
        newSel.appendChild(opt);
    }
    oldSel.parentNode.replaceChild(newSel, oldSel);

    newSel.addEventListener('change', function() {
        const val = this.value;
        this.value = '';
        if (val === 'export_excel') exportInventoryToExcelCSV();
        else if (val === 'import_excel') runGuaranteedCsvImport();
        else if (val === 'download_tpl') downloadExcelImportTemplate();
        else if (val === 'check_unpriced') showUnpricedProductsAlert();
        else if (val === 'barcode_settings') openBarcodeDesignerModal();
    });
})();
// --- ترقية محرك الباركود: رسم الشرط كصورة واضحة 100% + التحكم في رفع/خفض كل عنصر ---
barcodeSettings = Object.assign({
    widthMm: 50,
    heightMm: 25,
    barWidth: 1.5,
    barHeight: 28,
    companyFontSize: 8.5,
    nameFontSize: 10,
    footerFontSize: 8.5,
    showCompany: true,
    showName: true,
    showCode: true,
    showPrice: false,
    offsetCompany: 0,
    offsetName: 0,
    offsetBarcode: 0,
    offsetFooter: 0
}, barcodeSettings || {}, JSON.parse(localStorage.getItem('erp_barcode_settings') || '{}'));

function buildBarcodeDataUrl(codeText) {
    const s = barcodeSettings;
    const canvas = document.createElement('canvas');
    if (typeof JsBarcode === 'function') {
        try {
            JsBarcode(canvas, String(codeText || '100025'), {
                format: 'CODE128',
                width: parseFloat(s.barWidth) || 1.5,
                height: parseInt(s.barHeight) || 28,
                displayValue: false,
                margin: 0,
                background: '#ffffff',
                lineColor: '#000000'
            });
            return canvas.toDataURL('image/png');
        } catch (e) {}
    }
    return '';
}

generateSingleStickerHtml = function(code, itemName, itemPrice) {
    const s = barcodeSettings;
    const imgSrc = buildBarcodeDataUrl(code);
    const footerParts = [];
    if (s.showCode) footerParts.push(code);
    if (s.showPrice) footerParts.push(`${itemPrice} ج.م`);

    const compHtml = s.showCompany
        ? `<div style="font-size:${s.companyFontSize}px; font-weight:bold; line-height:1.1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; width:100%; transform:translateY(${s.offsetCompany || 0}px);">${COMPANY_INFO.name}</div>`
        : '';

    const nameHtml = s.showName
        ? `<div style="font-size:${s.nameFontSize}px; font-weight:900; line-height:1.15; margin:0.5mm 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; width:100%; transform:translateY(${s.offsetName || 0}px);">${itemName}</div>`
        : '';

    const barsHtml = imgSrc
        ? `<img src="${imgSrc}" alt="barcode" style="display:block; max-width:94%; height:${parseInt(s.barHeight) || 28}px; object-fit:contain; transform:translateY(${s.offsetBarcode || 0}px);">`
        : `<div style="font-family:monospace; font-size:12px; font-weight:bold; letter-spacing:2px;">||| || ||| || |||</div>`;

    const footerHtml = footerParts.length > 0
        ? `<div style="font-size:${s.footerFontSize || 8.5}px; font-weight:900; line-height:1.1; margin-top:0.4mm; transform:translateY(${s.offsetFooter || 0}px);">${footerParts.join(' &nbsp;|&nbsp; ')}</div>`
        : '';

    return `
        <div class="single-barcode-sticker" style="font-family:Tahoma, Arial, sans-serif; color:#000; background:#fff;">
            ${compHtml}
            ${nameHtml}
            ${barsHtml}
            ${footerHtml}
        </div>
    `;
};

renderBarcodeSvgsInContainer = function() {
    // لم نعد بحاجة لرسم SVG لأن الباركود أصبح صورة جاهزة 100%
};
// --- دعم تحريك كل عنصر في الاستيكر في الـ 4 اتجاهات (فوق / تحت / يمين / شمال) ---
barcodeSettings = Object.assign({
    offsetCompanyX: 0, offsetCompanyY: 0,
    offsetNameX: 0, offsetNameY: 0,
    offsetBarcodeX: 0, offsetBarcodeY: 0,
    offsetFooterX: 0, offsetFooterY: 0
}, barcodeSettings || {});

generateSingleStickerHtml = function(code, itemName, itemPrice) {
    const s = barcodeSettings;
    const imgSrc = buildBarcodeDataUrl(code);
    const footerParts = [];
    if (s.showCode) footerParts.push(code);
    if (s.showPrice) footerParts.push(`${itemPrice} ج.م`);

    const compHtml = s.showCompany
        ? `<div style="font-size:${s.companyFontSize}px; font-weight:bold; line-height:1.1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; width:100%; transform:translate(${s.offsetCompanyX || 0}px, ${s.offsetCompanyY || 0}px);">${COMPANY_INFO.name}</div>`
        : '';

    const nameHtml = s.showName
        ? `<div style="font-size:${s.nameFontSize}px; font-weight:900; line-height:1.15; margin:0.5mm 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; width:100%; transform:translate(${s.offsetNameX || 0}px, ${s.offsetNameY || 0}px);">${itemName}</div>`
        : '';

    const barsHtml = imgSrc
        ? `<img src="${imgSrc}" alt="barcode" style="display:block; max-width:94%; height:${parseInt(s.barHeight) || 28}px; object-fit:contain; transform:translate(${s.offsetBarcodeX || 0}px, ${s.offsetBarcodeY || 0}px);">`
        : `<div style="font-family:monospace; font-size:12px; font-weight:bold; letter-spacing:2px;">||| || ||| || |||</div>`;

    const footerHtml = footerParts.length > 0
        ? `<div style="font-size:${s.footerFontSize || 8.5}px; font-weight:900; line-height:1.1; margin-top:0.4mm; transform:translate(${s.offsetFooterX || 0}px, ${s.offsetFooterY || 0}px);">${footerParts.join(' &nbsp;|&nbsp; ')}</div>`
        : '';

    return `
        <div class="single-barcode-sticker" style="font-family:Tahoma, Arial, sans-serif; color:#000; background:#fff;">
            ${compHtml}
            ${nameHtml}
            ${barsHtml}
            ${footerHtml}
        </div>
    `;
};

function nudgeBarcodeElement(target, dx, dy) {
    if (target === 'company') {
        barcodeSettings.offsetCompanyX = (barcodeSettings.offsetCompanyX || 0) + dx;
        barcodeSettings.offsetCompanyY = (barcodeSettings.offsetCompanyY || 0) + dy;
    } else if (target === 'name') {
        barcodeSettings.offsetNameX = (barcodeSettings.offsetNameX || 0) + dx;
        barcodeSettings.offsetNameY = (barcodeSettings.offsetNameY || 0) + dy;
    } else if (target === 'barcode') {
        barcodeSettings.offsetBarcodeX = (barcodeSettings.offsetBarcodeX || 0) + dx;
        barcodeSettings.offsetBarcodeY = (barcodeSettings.offsetBarcodeY || 0) + dy;
    } else if (target === 'footer') {
        barcodeSettings.offsetFooterX = (barcodeSettings.offsetFooterX || 0) + dx;
        barcodeSettings.offsetFooterY = (barcodeSettings.offsetFooterY || 0) + dy;
    }
    updateBarcodePreviewLive();
}

function resetBarcodeOffsets() {
    barcodeSettings.offsetCompanyX = 0; barcodeSettings.offsetCompanyY = 0;
    barcodeSettings.offsetNameX = 0; barcodeSettings.offsetNameY = 0;
    barcodeSettings.offsetBarcodeX = 0; barcodeSettings.offsetBarcodeY = 0;
    barcodeSettings.offsetFooterX = 0; barcodeSettings.offsetFooterY = 0;
    updateBarcodePreviewLive();
}
// --- شاشة التحكم الكاملة بالأسهم (فوق / تحت / يمين / شمال) لكل عنصر في الاستيكر ---
openBarcodeDesignerModal = function() {
    let modal = document.getElementById('barcodeDesignerModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'barcodeDesignerModal';
        modal.style.cssText = 'display:none; position:fixed; inset:0; background:rgba(15,23,42,0.72); z-index:99999; justify-content:center; align-items:center; padding:12px;';
        document.body.appendChild(modal);
    }

    const s = barcodeSettings;
    const makePad = (title, key) => `
        <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:8px; text-align:center;">
            <div style="font-size:0.82rem; font-weight:bold; color:#1e3a8a; margin-bottom:5px;">${title}</div>
            <div style="display:inline-grid; grid-template-columns:repeat(3, 28px); gap:3px; justify-content:center;">
                <span></span>
                <button type="button" class="btn-primary" style="padding:2px;" onclick="nudgeBarcodeElement('${key}', 0, -2)" title="أعلى">⬆️</button>
                <span></span>
                <button type="button" class="btn-primary" style="padding:2px;" onclick="nudgeBarcodeElement('${key}', 2, 0)" title="يمين">➡️</button>
                <span style="font-size:0.7rem; line-height:24px; color:#64748b;">تحريك</span>
                <button type="button" class="btn-primary" style="padding:2px;" onclick="nudgeBarcodeElement('${key}', -2, 0)" title="يسار">⬅️</button>
                <span></span>
                <button type="button" class="btn-primary" style="padding:2px;" onclick="nudgeBarcodeElement('${key}', 0, 2)" title="أسفل">⬇️</button>
                <span></span>
            </div>
        </div>
    `;

    modal.innerHTML = `
        <div style="background:#fff; width:96%; max-width:620px; max-height:92vh; overflow-y:auto; border-radius:14px; padding:18px; position:relative; box-shadow:0 15px 35px rgba(0,0,0,0.3); direction:rtl;">
            <button type="button" onclick="document.getElementById('barcodeDesignerModal').style.display='none'" style="position:absolute; left:16px; top:14px; background:#ef4444; color:#fff; border:none; border-radius:8px; padding:4px 12px; font-size:1.1rem; cursor:pointer;">×</button>
            <h3 style="color:#1e3a8a; margin-bottom:10px;"><i class="bi bi-upc-scan"></i> مصمم ومقاس استيكر الباركود</h3>

            <div style="background:#f1f5f9; padding:12px; border-radius:10px; margin-bottom:12px; text-align:center; border:1px dashed #64748b;">
                <div style="font-size:0.8rem; color:#475569; margin-bottom:5px; font-weight:bold;">معاينة حية (1:1):</div>
                <div id="barcodeLivePreviewBox" style="display:inline-flex; justify-content:center; align-items:center; background:#fff; border:1.5px solid #000; border-radius:4px; overflow:hidden;"></div>
            </div>

            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-bottom:12px;">
                <div>
                    <label style="font-size:0.8rem; font-weight:bold;">العرض (مم):</label>
                    <input type="number" id="bc_widthMm" value="${s.widthMm}" oninput="updateBarcodePreviewLive()" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:6px;">
                </div>
                <div>
                    <label style="font-size:0.8rem; font-weight:bold;">الارتفاع (مم):</label>
                    <input type="number" id="bc_heightMm" value="${s.heightMm}" oninput="updateBarcodePreviewLive()" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:6px;">
                </div>
                <div>
                    <label style="font-size:0.8rem; font-weight:bold;">ارتفاع الشرط:</label>
                    <input type="number" id="bc_barHeight" value="${s.barHeight}" oninput="updateBarcodePreviewLive()" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:6px;">
                </div>
                <div>
                    <label style="font-size:0.8rem; font-weight:bold;">سُمك الشرط:</label>
                    <input type="number" id="bc_barWidth" value="${s.barWidth}" step="0.1" oninput="updateBarcodePreviewLive()" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:6px;">
                </div>
                <div>
                    <label style="font-size:0.8rem; font-weight:bold;">خط الشركة:</label>
                    <input type="number" id="bc_compSize" value="${s.companyFontSize}" step="0.5" oninput="updateBarcodePreviewLive()" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:6px;">
                </div>
                <div>
                    <label style="font-size:0.8rem; font-weight:bold;">خط الصنف:</label>
                    <input type="number" id="bc_nameSize" value="${s.nameFontSize}" step="0.5" oninput="updateBarcodePreviewLive()" style="width:100%; padding:6px; border:1px solid #cbd5e1; border-radius:6px;">
                </div>
            </div>

            <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:6px; margin-bottom:12px;">
                ${makePad('اسم الشركة', 'company')}
                ${makePad('اسم الصنف', 'name')}
                ${makePad('شرط الباركود', 'barcode')}
                ${makePad('الكود والسعر', 'footer')}
            </div>

            <div style="display:flex; flex-wrap:wrap; gap:12px; justify-content:center; background:#f8fafc; padding:8px; border-radius:8px; border:1px solid #e2e8f0; margin-bottom:12px; font-size:0.85rem;">
                <label style="cursor:pointer;"><input type="checkbox" id="bc_showCompany" ${s.showCompany ? 'checked' : ''} onchange="updateBarcodePreviewLive()"> اسم الشركة</label>
                <label style="cursor:pointer;"><input type="checkbox" id="bc_showName" ${s.showName ? 'checked' : ''} onchange="updateBarcodePreviewLive()"> اسم الصنف</label>
                <label style="cursor:pointer;"><input type="checkbox" id="bc_showCode" ${s.showCode ? 'checked' : ''} onchange="updateBarcodePreviewLive()"> رقم الكود</label>
                <label style="cursor:pointer;"><input type="checkbox" id="bc_showPrice" ${s.showPrice ? 'checked' : ''} onchange="updateBarcodePreviewLive()"> السعر</label>
            </div>

            <div style="display:flex; gap:10px; justify-content:center;">
                <button type="button" class="btn-clear" style="padding:8px 14px;" onclick="resetBarcodeOffsets()"><i class="bi bi-arrow-counterclockwise"></i> توسيط الكل</button>
                <button type="button" class="btn-save" style="padding:8px 22px;" onclick="saveBarcodeDesignerChanges()"><i class="bi bi-check-circle"></i> حفظ الإعدادات</button>
            </div>
        </div>
    `;

    modal.style.display = 'flex';
    updateBarcodePreviewLive();
};
// --- إصلاح التحكم الكامل في شرط الباركود (العرض + الارتفاع + التحريك يمين وشمال وفوق وتحت) ---
generateSingleStickerHtml = function(code, itemName, itemPrice) {
    const s = barcodeSettings;
    const imgSrc = buildBarcodeDataUrl(code);
    const footerParts = [];
    if (s.showCode) footerParts.push(code);
    if (s.showPrice) footerParts.push(`${itemPrice} ج.م`);

    const compHtml = s.showCompany
        ? `<div style="font-size:${s.companyFontSize}px; font-weight:bold; line-height:1.1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; width:100%; transform:translate(${s.offsetCompanyX || 0}px, ${s.offsetCompanyY || 0}px);">${COMPANY_INFO.name}</div>`
        : '';

    const nameHtml = s.showName
        ? `<div style="font-size:${s.nameFontSize}px; font-weight:900; line-height:1.15; margin:0.5mm 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; width:100%; transform:translate(${s.offsetNameX || 0}px, ${s.offsetNameY || 0}px);">${itemName}</div>`
        : '';

    const barScaleW = Math.min(100, Math.max(30, Math.round((parseFloat(s.barWidth) || 1.5) * 55)));
    const barH = parseInt(s.barHeight) || 28;

    const barsHtml = imgSrc
        ? `<div style="width:100%; display:flex; justify-content:center; align-items:center; overflow:visible; transform:translate(${s.offsetBarcodeX || 0}px, ${s.offsetBarcodeY || 0}px);">
               <img src="${imgSrc}" alt="barcode" style="display:block; width:${barScaleW}%; height:${barH}px; object-fit:fill;">
           </div>`
        : `<div style="font-family:monospace; font-size:12px; font-weight:bold; letter-spacing:2px;">||| || ||| || |||</div>`;

    const footerHtml = footerParts.length > 0
        ? `<div style="font-size:${s.footerFontSize || 8.5}px; font-weight:900; line-height:1.1; margin-top:0.4mm; width:100%; transform:translate(${s.offsetFooterX || 0}px, ${s.offsetFooterY || 0}px);">${footerParts.join(' &nbsp;|&nbsp; ')}</div>`
        : '';

    return `
        <div class="single-barcode-sticker" style="font-family:Tahoma, Arial, sans-serif; color:#000; background:#fff;">
            ${compHtml}
            ${nameHtml}
            ${barsHtml}
            ${footerHtml}
        </div>
    `;
};
// --- إصلاح نهائي ومضمون 100% للتحكم في شرط الباركود وجميع عناصر الاستيكر ---
window.moveStickerPart = function(part, dx, dy) {
    if (part === 'company') {
        barcodeSettings.offsetCompanyX = (Number(barcodeSettings.offsetCompanyX) || 0) + dx;
        barcodeSettings.offsetCompanyY = (Number(barcodeSettings.offsetCompanyY) || 0) + dy;
    } else if (part === 'name') {
        barcodeSettings.offsetNameX = (Number(barcodeSettings.offsetNameX) || 0) + dx;
        barcodeSettings.offsetNameY = (Number(barcodeSettings.offsetNameY) || 0) + dy;
    } else if (part === 'barcode') {
        barcodeSettings.offsetBarcodeX = (Number(barcodeSettings.offsetBarcodeX) || 0) + dx;
        barcodeSettings.offsetBarcodeY = (Number(barcodeSettings.offsetBarcodeY) || 0) + dy;
    } else if (part === 'footer') {
        barcodeSettings.offsetFooterX = (Number(barcodeSettings.offsetFooterX) || 0) + dx;
        barcodeSettings.offsetFooterY = (Number(barcodeSettings.offsetFooterY) || 0) + dy;
    }
    if (typeof updateBarcodePreviewLive === 'function') updateBarcodePreviewLive();
};

window.nudgeBarcodeElement = window.moveStickerPart;

window.generateSingleStickerHtml = function(code, itemName, itemPrice) {
    const s = barcodeSettings;
    const imgSrc = typeof buildBarcodeDataUrl === 'function' ? buildBarcodeDataUrl(code) : '';
    const footerParts = [];
    if (s.showCode) footerParts.push(code);
    if (s.showPrice) footerParts.push(`${itemPrice} ج.م`);

    const compX = Number(s.offsetCompanyX) || 0;
    const compY = Number(s.offsetCompanyY) || 0;
    const nameX = Number(s.offsetNameX) || 0;
    const nameY = Number(s.offsetNameY) || 0;
    const barX = Number(s.offsetBarcodeX) || 0;
    const barY = Number(s.offsetBarcodeY) || 0;
    const footX = Number(s.offsetFooterX) || 0;
    const footY = Number(s.offsetFooterY) || 0;

    // حساب عرض الشرط كنسبة مئوية واضحة (من 30% إلى 100%)
    const barWidthPct = Math.min(100, Math.max(30, Math.round((parseFloat(s.barWidth) || 1.5) * 50)));
    const barHeightPx = Math.max(10, parseInt(s.barHeight) || 28);

    const compHtml = s.showCompany
        ? `<div style="position:relative; left:${compX}px; top:${compY}px; font-size:${s.companyFontSize}px; font-weight:bold; line-height:1.1; white-space:nowrap; width:100%; text-align:center;">${COMPANY_INFO.name}</div>`
        : '';

    const nameHtml = s.showName
        ? `<div style="position:relative; left:${nameX}px; top:${nameY}px; font-size:${s.nameFontSize}px; font-weight:900; line-height:1.15; margin:0.5mm 0; white-space:nowrap; width:100%; text-align:center;">${itemName}</div>`
        : '';

    const barsHtml = imgSrc
        ? `<div style="position:relative; left:${barX}px; top:${barY}px; width:100%; text-align:center; line-height:0;">
               <img src="${imgSrc}" alt="barcode" style="display:inline-block; width:${barWidthPct}%; height:${barHeightPx}px; object-fit:fill;">
           </div>`
        : `<div style="position:relative; left:${barX}px; top:${barY}px; font-family:monospace; font-size:14px; font-weight:bold; letter-spacing:2px;">||| || ||| || |||</div>`;

    const footerHtml = footerParts.length > 0
        ? `<div style="position:relative; left:${footX}px; top:${footY}px; font-size:${s.footerFontSize || 8.5}px; font-weight:900; line-height:1.1; margin-top:0.4mm; width:100%; text-align:center;">${footerParts.join(' &nbsp;|&nbsp; ')}</div>`
        : '';

    return `
        <div class="single-barcode-sticker" style="font-family:Tahoma, Arial, sans-serif; color:#000; background:#fff; overflow:hidden;">
            ${compHtml}
            ${nameHtml}
            ${barsHtml}
            ${footerHtml}
        </div>
    `;
};
// --- ربط مباشر 100% لسُمك (عرض) وارتفاع شرط الباركود في المعاينة الحية والطباعة ---
window.generateSingleStickerHtml = function(code, itemName, itemPrice) {
    const s = barcodeSettings;
    const imgSrc = typeof buildBarcodeDataUrl === 'function' ? buildBarcodeDataUrl(code) : '';
    const footerParts = [];
    if (s.showCode) footerParts.push(code);
    if (s.showPrice) footerParts.push(`${itemPrice} ج.م`);

    const compX = Number(s.offsetCompanyX) || 0;
    const compY = Number(s.offsetCompanyY) || 0;
    const nameX = Number(s.offsetNameX) || 0;
    const nameY = Number(s.offsetNameY) || 0;
    const barX = Number(s.offsetBarcodeX) || 0;
    const barY = Number(s.offsetBarcodeY) || 0;
    const footX = Number(s.offsetFooterX) || 0;
    const footY = Number(s.offsetFooterY) || 0;

    // ربط مباشر: سُمك الشرط يتحكم في العرض (من 20% إلى 100%)، وارتفاع الشرط يتحكم في الطول بالبكسل
    const rawThickness = parseFloat(s.barWidth) || 1.5;
    const barWidthPct = Math.min(100, Math.max(20, Math.round(rawThickness * 50)));
    const barHeightPx = Math.min(80, Math.max(8, parseInt(s.barHeight) || 28));

    const compHtml = s.showCompany
        ? `<div style="position:relative; left:${compX}px; top:${compY}px; font-size:${s.companyFontSize}px; font-weight:bold; line-height:1.1; white-space:nowrap; width:100%; text-align:center;">${COMPANY_INFO.name}</div>`
        : '';

    const nameHtml = s.showName
        ? `<div style="position:relative; left:${nameX}px; top:${nameY}px; font-size:${s.nameFontSize}px; font-weight:900; line-height:1.15; margin:0.5mm 0; white-space:nowrap; width:100%; text-align:center;">${itemName}</div>`
        : '';

    const barsHtml = imgSrc
        ? `<div style="position:relative; left:${barX}px; top:${barY}px; width:100%; text-align:center; line-height:0;">
               <img src="${imgSrc}" alt="barcode" style="display:inline-block; width:${barWidthPct}% !important; height:${barHeightPx}px !important; max-width:none !important; max-height:none !important; object-fit:fill !important;">
           </div>`
        : `<div style="position:relative; left:${barX}px; top:${barY}px; width:${barWidthPct}%; height:${barHeightPx}px; line-height:${barHeightPx}px; margin:0 auto; font-family:monospace; font-size:${Math.max(10, Math.round(barHeightPx * 0.7))}px; font-weight:900; letter-spacing:${Math.max(1, Math.round(rawThickness * 2))}px; overflow:hidden;">||| || ||| || |||</div>`;

    const footerHtml = footerParts.length > 0
        ? `<div style="position:relative; left:${footX}px; top:${footY}px; font-size:${s.footerFontSize || 8.5}px; font-weight:900; line-height:1.1; margin-top:0.4mm; width:100%; text-align:center;">${footerParts.join(' &nbsp;|&nbsp; ')}</div>`
        : '';

    return `
        <div class="single-barcode-sticker" style="font-family:Tahoma, Arial, sans-serif; color:#000; background:#fff; overflow:hidden;">
            ${compHtml}
            ${nameHtml}
            ${barsHtml}
            ${footerHtml}
        </div>
    `;
};
// --- تأمين تحميل مكتبة JsBarcode الحقيقية وضمان قراءة مسدس الاسكانر 100% ---
(function ensureScannerReadableBarcode() {
    if (typeof JsBarcode === 'undefined' && !document.getElementById('jsbarcode-cdn-lib')) {
        const s = document.createElement('script');
        s.id = 'jsbarcode-cdn-lib';
       
        s.onload = function() {
            if (typeof updateBarcodePreviewLive === 'function' && document.getElementById('barcodeDesignerModal')?.style.display === 'flex') {
                updateBarcodePreviewLive();
            }
        };
        document.head.appendChild(s);
    }

    // ضمان توليد صورة باركود CODE128 حقيقية بهوامش بيضاء (Quiet Zone) ليقرأها الاسكانر فوراً
    window.buildBarcodeDataUrl = function(codeText) {
        const s = barcodeSettings;
        const canvas = document.createElement('canvas');
        if (typeof JsBarcode === 'function') {
            try {
                JsBarcode(canvas, String(codeText || '100025').trim(), {
                    format: 'CODE128',
                    width: Math.max(1.2, parseFloat(s.barWidth) || 1.5),
                    height: Math.max(20, parseInt(s.barHeight) || 30),
                    displayValue: false,
                    margin: 6, // هامش أبيض ضروري لبداية ونهاية قراءة الاسكانر
                    background: '#ffffff',
                    lineColor: '#000000'
                });
                return canvas.toDataURL('image/png');
            } catch (e) {}
        }
        return '';
    };
})();
// --- محرك توليد باركود CODE128 حقيقي مدمج بالكامل (يعمل أوفلاين 100% بدون نت أو ملفات خارجية) ---
(function installBuiltinOfflineCode128Engine() {
    const CODE128_PATTERNS = [
        "11011001100","11001101100","11001100110","10010011000","10010001100","10001001100",
        "10011001000","10011000100","10001100100","11001001000","11001000100","11000100100",
        "10110011100","10011011100","10011001110","10111001100","10011101100","10011100110",
        "11001110010","11001011100","11001001110","11011100100","11001110100","11101101110",
        "11101001100","11100101100","11100100110","11101100100","11100110100","11100110010",
        "11011011000","11011000110","11000110110","10100011000","10001011000","10001000110",
        "10110001000","10001101000","10001100010","11010001000","11000101000","11000100010",
        "10110111000","10110001110","10001101110","10111011000","10111000110","10001110110",
        "11101110110","11010001110","11000101110","11011101000","11011100010","11011101110",
        "11101011000","11101000110","11100010110","11101101000","11101100010","11100011010",
        "11101111010","11001000010","11110001010","10100110000","10100001100","10010110000",
        "10010000110","10000101100","10000100110","10110010000","10110000100","10011010000",
        "10011000010","10000110100","10000110010","11000010010","11001010000","11110111010",
        "11000010100","10001111010","10100111100","10010111100","10010011110","10111100100",
        "10011110100","10011110010","11110100100","11110010100","11110010010","11011011110",
        "11011110110","11110110110","10101111000","10100011110","10001011110","10111101000",
        "10111100010","11110101000","11110100010","10111011110","10111101110","11101011110",
        "11110101110","11010000100","11010010000","11010011100","1100011101011"
    ];

    function encodeCode128B(text) {
        const str = String(text || '100001').replace(/[^\x20-\x7E]/g, '0');
        let checksum = 104; // Start Code B
        let bits = CODE128_PATTERNS[104];

        for (let i = 0; i < str.length; i++) {
            const val = str.charCodeAt(i) - 32;
            checksum += val * (i + 1);
            bits += CODE128_PATTERNS[val];
        }

        const checkDigit = checksum % 103;
        bits += CODE128_PATTERNS[checkDigit];
        bits += CODE128_PATTERNS[106]; // Stop pattern
        return bits;
    }

    window.buildBarcodeDataUrl = function(codeText) {
        const s = typeof barcodeSettings !== 'undefined' ? barcodeSettings : { barWidth: 1.5, barHeight: 30 };
        const bits = encodeCode128B(codeText);
        const unitW = Math.max(1, Math.round(parseFloat(s.barWidth) || 2));
        const height = Math.max(20, parseInt(s.barHeight) || 32);
        const quietZone = 10 * unitW;

        const canvas = document.createElement('canvas');
        canvas.width = (bits.length * unitW) + (quietZone * 2);
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = '#000000';
        for (let i = 0; i < bits.length; i++) {
            if (bits[i] === '1') {
                ctx.fillRect(quietZone + (i * unitW), 0, unitW, height);
            }
        }
        return canvas.toDataURL('image/png');
    };
})();
// --- إخفاء رأس وتذييل المتصفح (التاريخ واللينك) عند طباعة الباركود ---
(function enforceZeroMarginBarcodePrint() {
    const styleId = 'barcode-zero-margin-print-style';
    if (!document.getElementById(styleId)) {
        const st = document.createElement('style');
        st.id = styleId;
        st.innerHTML = `
            @media print {
                @page {
                    margin: 0 !important;
                }
                body {
                    margin: 0 !important;
                    padding: 0 !important;
                }
            }
        `;
        document.head.appendChild(st);
    }
})();
// --- إضافة خيار التحكم المباشر في اتجاه الطباعة (بالعرض / بالطول) داخل إعدادات الباركود ---
barcodeSettings.orientationMode = barcodeSettings.orientationMode || 'horizontal';

(function upgradeBarcodeOrientationControl() {
    // 1. حقن قائمة اختيار الاتجاه داخل نافذة مصمم الباركود عند فتحها
    const _prevOpenDesigner = openBarcodeDesignerModal;
    openBarcodeDesignerModal = function() {
        _prevOpenDesigner();

        const previewBox = document.getElementById('barcodeLivePreviewBox');
        if (!previewBox || document.getElementById('bc_orientationMode')) return;

        const barWrap = document.createElement('div');
        barWrap.style.cssText = 'margin-bottom:10px; background:#eff6ff; padding:8px 12px; border-radius:8px; border:1px solid #93c5fd; display:flex; align-items:center; justify-content:center; gap:10px; flex-wrap:wrap;';
        barWrap.innerHTML = `
            <label for="bc_orientationMode" style="font-weight:bold; color:#1e3a8a; font-size:0.9rem;">
                <i class="bi bi-arrow-repeat"></i> اتجاه طباعة الاستيكر:
            </label>
            <select id="bc_orientationMode" onchange="updateBarcodePreviewLive()" style="padding:6px 12px; border:2px solid #2563eb; border-radius:6px; font-weight:bold; color:#1e3a8a; background:#fff; cursor:pointer;">
                <option value="horizontal" ${barcodeSettings.orientationMode === 'horizontal' ? 'selected' : ''}>↔️ بالعرض الطبيعي (استيكر واحد أفقي)</option>
                <option value="vertical_rotate" ${barcodeSettings.orientationMode === 'vertical_rotate' ? 'selected' : ''}>↕️ بالطول (لف محتوى الاستيكر 90 درجة)</option>
                <option value="swap_dims" ${barcodeSettings.orientationMode === 'swap_dims' ? 'selected' : ''}>🔄 عكس العرض والارتفاع (25×50 بدل 50×25)</option>
            </select>
        `;
        previewBox.parentNode.parentNode.insertBefore(barWrap, previewBox.parentNode.nextSibling);
    };

    // 2. تحديث المعاينة الحية لتعكس الاتجاه المختار فوراً
    const _prevUpdatePreview = updateBarcodePreviewLive;
    updateBarcodePreviewLive = function() {
        const sel = document.getElementById('bc_orientationMode');
        if (sel) barcodeSettings.orientationMode = sel.value;

        _prevUpdatePreview();

        const previewBox = document.getElementById('barcodeLivePreviewBox');
        if (!previewBox) return;

        const w = barcodeSettings.widthMm;
        const h = barcodeSettings.heightMm;
        const mode = barcodeSettings.orientationMode;

        if (mode === 'swap_dims') {
            previewBox.style.width = `${h}mm`;
            previewBox.style.height = `${w}mm`;
        } else {
            previewBox.style.width = `${w}mm`;
            previewBox.style.height = `${h}mm`;
        }

        const inner = previewBox.querySelector('.single-barcode-sticker');
        if (inner) {
            inner.style.transform = mode === 'vertical_rotate' ? 'rotate(90deg)' : 'none';
        }
    };

    // 3. تطبيق الاتجاه المختار عند الطباعة الفعلية على استيكر واحد بدون سحب استيكر ثانٍ
    printProductBarcode = function(code, name, defaultQty) {
        const prod = (products || []).find(p => String(p.code).trim() === String(code).trim());
        const itemName = name || (prod ? prod.name : 'صنف');
        const itemPrice = prod ? (parseFloat(prod.sellPrice) || 0).toFixed(2) : '0.00';

        const qtyInput = prompt(`طباعة باركود للصنف: ${itemName}\nأدخل عدد الاستيكرات المطلوب طباعتها:`, defaultQty && defaultQty > 0 ? String(defaultQty) : '1');
        if (qtyInput === null) return;
        const copies = Math.max(1, parseInt(qtyInput) || 1);

        const rawW = parseFloat(barcodeSettings.widthMm) || 50;
        const rawH = parseFloat(barcodeSettings.heightMm) || 25;
        const mode = barcodeSettings.orientationMode || 'horizontal';

        const pageW = mode === 'swap_dims' ? rawH : rawW;
        const pageH = mode === 'swap_dims' ? rawW : rawH;
        const safeH = Math.max(10, pageH - 2);

        if (typeof setDynamicPageRule === 'function') {
            setDynamicPageRule(`
                @page {
                    size: ${pageW}mm ${pageH}mm;
                    margin: 0mm !important;
                }
                @media print {
                    html, body {
                        width: ${pageW}mm !important;
                        margin: 0 !important;
                        padding: 0 !important;
                    }
                    .single-barcode-sticker {
                        width: ${pageW}mm !important;
                        height: ${safeH}mm !important;
                        max-height: ${safeH}mm !important;
                        box-sizing: border-box !important;
                        padding: 0.5mm 1mm !important;
                        margin: 0 !important;
                        overflow: hidden !important;
                        display: flex !important;
                        flex-direction: column !important;
                        justify-content: center !important;
                        align-items: center !important;
                        text-align: center !important;
                        page-break-after: always !important;
                        break-after: page !important;
                        ${mode === 'vertical_rotate' ? 'transform: rotate(90deg) !important;' : ''}
                    }
                    .single-barcode-sticker:last-child {
                        page-break-after: auto !important;
                        break-after: auto !important;
                    }
                }
            `);
        }

        let printDiv = document.getElementById('printArea') || Object.assign(document.createElement('div'), { id: 'printArea' });
        document.body.appendChild(printDiv);

        let stickersHtml = '';
        for (let i = 0; i < copies; i++) {
            stickersHtml += generateSingleStickerHtml(code, itemName, itemPrice);
        }
        printDiv.innerHTML = stickersHtml;

        setTimeout(() => window.print(), 120);
    };
})();
// --- تأكيد حفظ اتجاه طباعة الباركود مع باقي الإعدادات ---
const _prevSaveBcDesigner = saveBarcodeDesignerChanges;
saveBarcodeDesignerChanges = function() {
    const sel = document.getElementById('bc_orientationMode');
    if (sel) barcodeSettings.orientationMode = sel.value;
    _prevSaveBcDesigner();
};
// --- تسريع الفتح والريفرش أوفلاين (0 ثانية انتظار) عند عدم وجود إنترنت ---
(function instantOfflineBoot() {
    if (!navigator.onLine || location.protocol === 'file:') {
        document.querySelectorAll('link[href^="http"], script[src^="http"]').forEach(el => {
            el.remove();
        });
    }
})();
// --- ضبط تلقائي ومباشر لمقاس الاستيكر الواحد بالعرض (بدون سحب استيكر ثانٍ) ---
(function autoFitSingleHorizontalSticker() {
    const _basePrint = printProductBarcode;
    printProductBarcode = function(code, name, defaultQty) {
        _basePrint(code, name, defaultQty);

        const w = parseFloat(barcodeSettings.widthMm) || 50;
        const h = parseFloat(barcodeSettings.heightMm) || 25;

        let autoStyle = document.getElementById('auto-single-sticker-fit');
        if (!autoStyle) {
            autoStyle = document.createElement('style');
            autoStyle.id = 'auto-single-sticker-fit';
            document.head.appendChild(autoStyle);
        }

        autoStyle.innerHTML = `
            @media print {
                @page {
                    size: ${w}mm ${h}mm;
                    margin: 0 !important;
                }
                html, body {
                    width: ${w}mm !important;
                    height: ${h - 3}mm !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    overflow: hidden !important;
                }
                .single-barcode-sticker {
                    width: ${w}mm !important;
                    height: ${h - 3}mm !important;
                    max-height: ${h - 3}mm !important;
                    margin: 0 !important;
                    padding: 0.5mm 1mm !important;
                    box-sizing: border-box !important;
                    overflow: hidden !important;
                }
            }
        `;
    };
})();
// --- تفعيل وإصلاح استيراد الأصناف من ملف Excel/CSV أوفلاين 100% ---
window.importProductsOfflineCSV = function() {
    const oldInp = document.getElementById('offlineCsvFileInput');
    if (oldInp) oldInp.remove();

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.id = 'offlineCsvFileInput';
    fileInput.accept = '.csv,.txt';
    fileInput.style.display = 'none';
    document.body.appendChild(fileInput);

    fileInput.onchange = function(e) {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = function(evt) {
            try {
                const buffer = evt.target.result;
                let text = new TextDecoder('utf-8').decode(buffer);
                if (text.includes('\uFFFD')) {
                    text = new TextDecoder('windows-1256').decode(buffer);
                }
                text = text.replace(/^\uFEFF/, '');

                const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
                if (lines.length < 2) {
                    return alert('⚠️ الملف فارغ أو لا يحتوي على صفوف أصناف!');
                }

                const header = lines[0];
                const sep = header.includes(';') ? ';' : (header.includes('\t') ? '\t' : ',');

                const existingMap = new Map();
                (products || []).forEach(p => existingMap.set(String(p.code).trim(), p));

                let added = 0;
                let updated = 0;

                for (let i = 1; i < lines.length; i++) {
                    const cols = lines[i].split(sep).map(c => c.replace(/^"|"$/g, '').trim());
                    const name = cols[1] || '';
                    if (!name) continue;

                    const code = cols[0] || String(100000 + i);
                    const qMain = parseFloat(cols[2]) || 0;
                    const qSub = parseFloat(cols[3]) || 0;
                    const buy = parseFloat(cols[4]) || 0;
                    const whole = parseFloat(cols[5]) || parseFloat(cols[6]) || 0;
                    const sell = parseFloat(cols[6]) || whole || 0;

                    const ex = existingMap.get(code);
                    if (ex) {
                        ex.name = name;
                        ex.stockMain = (ex.stockMain || 0) + qMain;
                        ex.stockSub = (ex.stockSub || 0) + qSub;
                        if (buy > 0) { ex.buyPrice = buy; ex.avgCost = buy; }
                        if (whole > 0) ex.wholesalePrice = whole;
                        if (sell > 0) ex.sellPrice = sell;
                        updated++;
                    } else {
                        const obj = {
                            code: code, name: name, stockMain: qMain, stockSub: qSub,
                            buyPrice: buy, avgCost: buy, wholesalePrice: whole, sellPrice: sell
                        };
                        products.push(obj);
                        existingMap.set(code, obj);
                        added++;
                    }
                }

                if (typeof window.saveProductsDirectMin === 'function') {
                    window.saveProductsDirectMin();
                } else {
                    try { localStorage.setItem('erp_products', JSON.stringify(products)); } catch (err) {}
                }

                if (typeof filterInventory === 'function') filterInventory();
                if (typeof updateExecutiveKPIs === 'function') updateExecutiveKPIs();

                alert(`✅ تم استيراد الأصناف بنجاح!\n• أصناف جديدة: ${added}\n• أصناف محدّثة: ${updated}`);
            } catch (err) {
                alert('❌ خطأ في قراءة الملف: ' + err.message);
            }
        };
        reader.readAsArrayBuffer(file);
    };

    fileInput.click();
};

// ربط مباشر ونهائي لقائمة "أدوات المخزن" بكل خياراتها
(function bindInventoryMenuFinal() {
    const sel = document.getElementById('inventoryToolsSelect');
    if (!sel) return;

    sel.onchange = function() {
        const val = this.value;
        this.value = '';
        if (val === 'export_excel' && typeof exportInventoryToExcelCSV === 'function') exportInventoryToExcelCSV();
        else if (val === 'import_excel') window.importProductsOfflineCSV();
        else if (val === 'download_tpl' && typeof downloadExcelImportTemplate === 'function') downloadExcelImportTemplate();
        else if (val === 'check_unpriced' && typeof showUnpricedProductsAlert === 'function') showUnpricedProductsAlert();
        else if (val === 'barcode_settings' && typeof openBarcodeDesignerModal === 'function') openBarcodeDesignerModal();
    };
})();
// --- إعادة بناء قائمة أدوات المخزن بمستمع واحد نظيف + مستورد ملفات فوري ---
(function rebuildCleanInventoryToolsMenu() {
    // 1. إنشاء عنصر اختيار الملف مسبقاً في الصفحة لضمان استجابة المتصفح الفورية
    let fileInput = document.getElementById('permanentOfflineCsvInput');
    if (!fileInput) {
        fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.id = 'permanentOfflineCsvInput';
        fileInput.accept = '.csv,.txt';
        fileInput.style.cssText = 'position:fixed; left:-9999px; top:-9999px; opacity:0;';
        document.body.appendChild(fileInput);
    }

    fileInput.onchange = function(e) {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = function(evt) {
            try {
                const buffer = evt.target.result;
                let text = new TextDecoder('utf-8').decode(buffer);
                if (text.includes('\uFFFD')) {
                    text = new TextDecoder('windows-1256').decode(buffer);
                }
                text = text.replace(/^\uFEFF/, '');

                const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
                if (lines.length < 2) {
                    fileInput.value = '';
                    return alert('⚠️ الملف فارغ أو لا يحتوي على صفوف أصناف!');
                }

                const header = lines[0];
                const sep = header.includes(';') ? ';' : (header.includes('\t') ? '\t' : ',');

                const existingMap = new Map();
                (products || []).forEach(p => existingMap.set(String(p.code).trim(), p));

                let added = 0;
                let updated = 0;

                for (let i = 1; i < lines.length; i++) {
                    const cols = lines[i].split(sep).map(c => c.replace(/^"|"$/g, '').trim());
                    const name = cols[1] || '';
                    if (!name) continue;

                    const code = cols[0] || String(100000 + i);
                    const qMain = parseFloat(cols[2]) || 0;
                    const qSub = parseFloat(cols[3]) || 0;
                    const buy = parseFloat(cols[4]) || 0;
                    const whole = parseFloat(cols[5]) || parseFloat(cols[6]) || 0;
                    const sell = parseFloat(cols[6]) || whole || 0;

                    const ex = existingMap.get(code);
                    if (ex) {
                        ex.name = name;
                        ex.stockMain = (ex.stockMain || 0) + qMain;
                        ex.stockSub = (ex.stockSub || 0) + qSub;
                        if (buy > 0) { ex.buyPrice = buy; ex.avgCost = buy; }
                        if (whole > 0) ex.wholesalePrice = whole;
                        if (sell > 0) ex.sellPrice = sell;
                        updated++;
                    } else {
                        const obj = {
                            code: code, name: name, stockMain: qMain, stockSub: qSub,
                            buyPrice: buy, avgCost: buy, wholesalePrice: whole, sellPrice: sell
                        };
                        products.push(obj);
                        existingMap.set(code, obj);
                        added++;
                    }
                }

                fileInput.value = '';

                if (typeof window.saveProductsDirectMin === 'function') {
                    window.saveProductsDirectMin();
                } else {
                    try { localStorage.setItem('erp_products', JSON.stringify(products)); } catch (err) {}
                }

                if (typeof filterInventory === 'function') filterInventory();
                if (typeof updateExecutiveKPIs === 'function') updateExecutiveKPIs();

                alert(`✅ تم استيراد الأصناف بنجاح!\n• أصناف جديدة: ${added}\n• أصناف محدّثة: ${updated}`);
            } catch (err) {
                fileInput.value = '';
                alert('❌ خطأ في قراءة الملف: ' + err.message);
            }
        };
        reader.readAsArrayBuffer(file);
    };

    // 2. استبدال القائمة المنسدلة بنسخة نظيفة تماماً بمستمع واحد فقط
    const oldSel = document.getElementById('inventoryToolsSelect');
    if (!oldSel) return;

    const cleanSel = document.createElement('select');
    cleanSel.id = 'inventoryToolsSelect';
    cleanSel.style.cssText = oldSel.style.cssText;
    cleanSel.innerHTML = oldSel.innerHTML;
    oldSel.parentNode.replaceChild(cleanSel, oldSel);

    cleanSel.addEventListener('change', function() {
        const val = this.value;
        this.value = '';

        if (val === 'import_excel') {
            fileInput.click();
        } else if (val === 'export_excel' && typeof exportInventoryToExcelCSV === 'function') {
            exportInventoryToExcelCSV();
        } else if (val === 'download_tpl' && typeof downloadExcelImportTemplate === 'function') {
            downloadExcelImportTemplate();
        } else if (val === 'check_unpriced' && typeof showUnpricedProductsAlert === 'function') {
            showUnpricedProductsAlert();
        } else if (val === 'barcode_settings' && typeof openBarcodeDesignerModal === 'function') {
            openBarcodeDesignerModal();
        }
    });
})();
// --- إجبار المتصفح وتطبيق الديسك توب على سحب آخر تحديث من GitHub فوراً ---
(function autoRefreshPwaCache() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
        navigator.serviceWorker.getRegistrations().then(regs => {
            regs.forEach(reg => reg.update());
        });
    }
})();
// --- منع الصفحة البيضاء ورسالة (Wait) نهائياً عند تحميل أو استيراد آلاف البنود ---
(function eliminateWhiteScreenAndWaitDialog() {
    const fileInput = document.getElementById('permanentOfflineCsvInput');
    if (!fileInput) return;

    fileInput.onchange = function(e) {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async function(evt) {
            try {
                const buffer = evt.target.result;
                let text = new TextDecoder('utf-8').decode(buffer);
                if (text.includes('\uFFFD')) {
                    text = new TextDecoder('windows-1256').decode(buffer);
                }
                text = text.replace(/^\uFEFF/, '');

                const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
                if (lines.length < 2) {
                    fileInput.value = '';
                    return alert('⚠️ الملف فارغ أو لا يحتوي على صفوف أصناف!');
                }

                const replaceAll = confirm(
                    'اختر طريقة استيراد ملف الإكسيل:\n\n' +
                    '• اضغط [OK / موافق] لمسح المخزن القديم بالكامل وتنزيل الملف الجديد على نظافة.\n' +
                    '• اضغط [Cancel / إلغاء] للإضافة وتحديث الكميات على الأصناف الموجودة حالياً.'
                );

                if (replaceAll) products.length = 0;

                // إظهار شريط صغير جداً لمتابعة التقدم ومنع تجميد المتصفح
                let toast = document.getElementById('antiFreezeToast');
                if (!toast) {
                    toast = document.createElement('div');
                    toast.id = 'antiFreezeToast';
                    toast.style.cssText = 'position:fixed; bottom:18px; left:18px; background:#1e3a8a; color:#fff; padding:10px 18px; border-radius:8px; font-weight:bold; z-index:999999; box-shadow:0 4px 15px rgba(0,0,0,0.25); font-size:0.9rem;';
                    document.body.appendChild(toast);
                }

                const header = lines[0];
                const sep = header.includes(';') ? ';' : (header.includes('\t') ? '\t' : ',');

                const existingMap = new Map();
                for (let k = 0; k < products.length; k++) {
                    existingMap.set(String(products[k].code).trim(), products[k]);
                }

                let added = 0;
                let updated = 0;
                const total = lines.length;

                // معالجة على دفعات كل 1500 سطر مع إراحة المتصفح لمنع رسالة Wait نهائياً
                for (let i = 1; i < total; i++) {
                    if (i % 1500 === 0) {
                        toast.innerText = `⏳ جاري التحميل: ${i} من ${total}...`;
                        await new Promise(r => setTimeout(r, 0));
                    }

                    const cols = lines[i].split(sep);
                    const name = (cols[1] || '').replace(/^"|"$/g, '').trim();
                    if (!name) continue;

                    const code = (cols[0] || '').replace(/^"|"$/g, '').trim() || String(100000 + i);
                    const qMain = parseFloat((cols[2] || '').replace(/^"|"$/g, '')) || 0;
                    const qSub = parseFloat((cols[3] || '').replace(/^"|"$/g, '')) || 0;
                    const buy = parseFloat((cols[4] || '').replace(/^"|"$/g, '')) || 0;
                    const whole = parseFloat((cols[5] || '').replace(/^"|"$/g, '')) || parseFloat((cols[6] || '').replace(/^"|"$/g, '')) || 0;
                    const sell = parseFloat((cols[6] || '').replace(/^"|"$/g, '')) || whole || 0;

                    const ex = existingMap.get(code);
                    if (ex) {
                        ex.name = name;
                        ex.stockMain = (ex.stockMain || 0) + qMain;
                        ex.stockSub = (ex.stockSub || 0) + qSub;
                        if (buy > 0) { ex.buyPrice = buy; ex.avgCost = buy; }
                        if (whole > 0) ex.wholesalePrice = whole;
                        if (sell > 0) ex.sellPrice = sell;
                        updated++;
                    } else {
                        const obj = {
                            code: code, name: name, stockMain: qMain, stockSub: qSub,
                            buyPrice: buy, avgCost: buy, wholesalePrice: whole, sellPrice: sell
                        };
                        products.push(obj);
                        existingMap.set(code, obj);
                        added++;
                    }
                }

                toast.innerText = '💾 جاري الحفظ السريع...';
                await new Promise(r => setTimeout(r, 0));

                fileInput.value = '';
                localStorage.removeItem('erp_products');
                localStorage.removeItem('erp_products_compact');

                if (typeof window.saveProductsDirectMin === 'function') {
                    window.saveProductsDirectMin();
                } else {
                    try { localStorage.setItem('erp_products', JSON.stringify(products)); } catch (err) {}
                }

                if (typeof filterInventory === 'function') filterInventory();
                if (typeof updateExecutiveKPIs === 'function') updateExecutiveKPIs();

                toast.remove();
                alert(`✅ تم التحميل بسلاسة تامة بدون أي تجميد!\n• أصناف جديدة: ${added}\n• أصناف محدّثة: ${updated}`);
            } catch (err) {
                const t = document.getElementById('antiFreezeToast');
                if (t) t.remove();
                fileInput.value = '';
                alert('❌ خطأ في قراءة الملف: ' + err.message);
            }
        };
        reader.readAsArrayBuffer(file);
    };
})();
// --- قفل أمان لمنع التكرار المتداخل (Infinite Loop) وتجميد المعالج نهائياً ---
(function breakInfiniteRenderLoops() {
    let isFiltering = false;
    const _prevFilter = filterInventory;
    filterInventory = function() {
        if (isFiltering) return;
        isFiltering = true;
        try {
            if (typeof _prevFilter === 'function') _prevFilter();
        } finally {
            setTimeout(() => { isFiltering = false; }, 100);
        }
    };

    let isSaving = false;
    const _prevSave = saveAll;
    saveAll = function() {
        if (isSaving) return;
        isSaving = true;
        try {
            if (typeof _prevSave === 'function') _prevSave();
        } finally {
            setTimeout(() => { isSaving = false; }, 100);
        }
    };
})();

// =========================================================================
// كود السرعة الفائقة (0 ثانية فتح + منع الصفحة البيضاء ورسالة Wait نهائياً)
// =========================================================================

// 1. إزالة الروابط الخارجية فوراً عند العمل أوفلاين لمنع انتظار المتصفح
if (!navigator.onLine || location.protocol === 'file:') {
    document.querySelectorAll('link[href^="http"], script[src^="http"]').forEach(el => el.remove());
}

// 2. تسريع جدول المخزن والقائمة المنسدلة (عرض أول 120 صنف فقط + البحث الفوري في الكل)
(function enableUltraFastInventoryRender() {
    let isRenderingNow = false;

    const _origFilter = typeof filterInventory === 'function' ? filterInventory : null;
    filterInventory = function() {
        if (isRenderingNow) return;
        isRenderingNow = true;
        try {
            const tbody = document.getElementById('inventoryBody');
            if (!tbody) return;

            const lowStockCount = (products || []).filter(p => ((p.stockMain || 0) + (p.stockSub || 0)) <= 5).length;
            const lowBtn = document.getElementById('btnLowStockFilter');
            if (lowBtn && typeof showOnlyLowStock !== 'undefined') {
                lowBtn.innerHTML = showOnlyLowStock
                    ? `<i class="bi bi-eye"></i> عرض كل الأصناف (النواقص: ${lowStockCount})`
                    : `<i class="bi bi-exclamation-triangle-fill"></i> نواقص المخزن (${lowStockCount})`;
            }

            const searchEl = document.getElementById('inventorySearch');
            const query = searchEl ? searchEl.value.trim().toLowerCase() : '';

            const matched = (products || []).filter(p => {
                const totalQty = (p.stockMain || 0) + (p.stockSub || 0);
                if (typeof showOnlyLowStock !== 'undefined' && showOnlyLowStock && totalQty > 5) return false;
                return !query || String(p.code).toLowerCase().includes(query) || String(p.name).toLowerCase().includes(query);
            });

            const table = tbody.closest('table');
            if (table) {
                const headRow = table.querySelector('thead tr');
                if (headRow && !headRow.querySelector('.item-card-th')) {
                    const th = document.createElement('th');
                    th.className = 'item-card-th';
                    th.innerText = 'حركة الصنف';
                    headRow.appendChild(th);
                }
            }

            const visibleList = matched.slice(0, 120);
            let html = visibleList.map(p => {
                const totalQty = (p.stockMain || 0) + (p.stockSub || 0);
                const avgCost = typeof getProductAvgCost === 'function' ? getProductAvgCost(p) : (p.buyPrice || 0);
                const totalCost = totalQty * avgCost;
                const safeName = String(p.name || '').replace(/'/g, "\\'");
                const rowBg = ((typeof showOnlyLowStock !== 'undefined' && showOnlyLowStock) || totalQty <= 5) ? 'background:#fef2f2;' : '';

                return `<tr style="${rowBg}">
                    <td>${p.code}</td>
                    <td><strong>${p.name}</strong></td>
                    <td>${p.stockMain || 0}</td>
                    <td>${p.stockSub || 0}</td>
                    <td><strong style="color:${totalQty <= 5 ? '#dc2626' : '#1e3a8a'};">${totalQty}</strong></td>
                    <td>${(p.buyPrice || 0).toFixed(2)}</td>
                    <td style="color:#0369a1; font-weight:bold;">${avgCost.toFixed(2)}</td>
                    <td>${(p.wholesalePrice || p.sellPrice || 0).toFixed(2)}</td>
                    <td>${(p.sellPrice || 0).toFixed(2)}</td>
                    <td><strong style="color:#16a34a;">${totalCost.toFixed(2)} ج.م</strong></td>
                    <td><button class="btn-primary" onclick="editInventoryItem('${p.code}')"><i class="bi bi-pencil-square"></i> تعديل</button></td>
                    <td><button class="btn-save" onclick="printProductBarcode('${p.code}', '${safeName}', ${totalQty})"><i class="bi bi-upc-scan"></i> باركود</button></td>
                    <td><button class="btn-clear" onclick="deleteInventoryItem('${p.code}')"><i class="bi bi-trash"></i> حذف</button></td>
                    <td><button type="button" class="btn-primary" style="background:#0f4c81; padding:5px 9px; font-size:0.82rem;" onclick="openProductMovementCard('${p.code}')"><i class="bi bi-clock-history"></i> الحركة</button></td>
                </tr>`;
            }).join('');

            if (matched.length > 120) {
                html += `<tr><td colspan="14" style="background:#eff6ff; color:#1e3a8a; font-weight:bold; padding:10px;">يتم عرض أول 120 صنف من إجمالي (${matched.length}) صنف لسرعة الأداء — اكتب اسم أو كود الصنف في البحث للوصول الفوري.</td></tr>`;
            }

            tbody.innerHTML = html || '<tr><td colspan="14" style="color:#64748b; padding:15px;">لا توجد أصناف مطابقة للبحث.</td></tr>';
        } finally {
            isRenderingNow = false;
        }
    };

    // تقليل قائمة الاقتراحات لأول 400 صنف لمنع تجميد المتصفح أثناء الكتابة
    const _origRenderAll = typeof renderAll === 'function' ? renderAll : null;
    if (_origRenderAll) {
        renderAll = function() {
            const fullList = products;
            if (Array.isArray(products) && products.length > 400) {
                products = fullList.slice(0, 400);
                try { _origRenderAll(); } finally { products = fullList; }
                filterInventory();
            } else {
                _origRenderAll();
            }
        };
    }

    filterInventory();
})();
// =========================================================================
// تسريع تبويب المخزن وبيانات الأصناف ومحضر الجرد (0.001 ثانية فتح)
// =========================================================================
(function speedUpInventorySubTabs() {
    // 1. تسريع جدول الجرد حتى لا يرسم 9000 صنف في الخلفية عند فتح المخزن
    if (typeof renderInventoryAuditTable === 'function') {
        const _origAudit = renderInventoryAuditTable;
        renderInventoryAuditTable = function() {
            const fullList = products;
            const query = document.getElementById('auditSearchInput') ? document.getElementById('auditSearchInput').value.trim().toLowerCase() : '';
            const filtered = query
                ? fullList.filter(p => String(p.code).toLowerCase().includes(query) || String(p.name).toLowerCase().includes(query))
                : fullList;

            products = filtered.slice(0, 120);
            try {
                _origAudit();
            } finally {
                products = fullList;
            }
        };
    }

    // 2. تسريع جدول "بيانات الأصناف" (حركة الأصناف) ليعرض أحدث 120 حركة فقط
    if (typeof renderItemHistory === 'function') {
        renderItemHistory = function() {
            const tbody = document.getElementById('itemHistoryBody');
            if (!tbody) return;

            const query = document.getElementById('itemHistorySearch') ? document.getElementById('itemHistorySearch').value.trim().toLowerCase() : '';
            const typeFilter = document.getElementById('itemHistoryTypeFilter') ? document.getElementById('itemHistoryTypeFilter').value : '';

            let rows = [];
            for (let i = 0; i < (invoices || []).length; i++) {
                const inv = invoices[i];
                if (typeFilter && inv.type !== typeFilter) continue;

                for (let itemIdx = 0; itemIdx < (inv.items || []).length; itemIdx++) {
                    const item = inv.items[itemIdx];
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
                        if (rows.length >= 120) break;
                    }
                }
                if (rows.length >= 120) break;
            }

            tbody.innerHTML = rows.length ? rows.join('') : '<tr><td colspan="11" style="color:#64748b; padding:15px;">لا توجد حركات مسجلة مطابقة للبحث.</td></tr>';
        };
    }
})();
// =========================================================================
// تعديل حذف المشتريات: خصم الكمية المشتراة فقط وإرجاع المخزن لرصيده الأصلي (580)
// =========================================================================
(function fixPurchaseDeleteKeepExistingStock() {
    // 1. حذف بند واحد من سلة المشتريات -> يطرح كميته فقط ويعيد حساب الفاتورة
    const _origRemoveCartItem = typeof removeCartItem === 'function' ? removeCartItem : null;
    removeCartItem = function(mode, index) {
        if (mode !== 'purchase') {
            if (_origRemoveCartItem) return _origRemoveCartItem(mode, index);
            return;
        }
        const item = (carts.purchase || [])[index];
        if (!item) return;

        if (!confirm(`هل تريد حذف "${item.name}" (الكمية: ${item.qty}) من فاتورة المشتريات وخصم كميتها فقط من المخزن؟`)) return;

        carts.purchase.splice(index, 1);
        syncAutoPaidAmount('purchase');
        syncCurrentInvoiceToSystem('purchase');
    };

    // 2. مسح فاتورة المشتريات بالكامل -> يعكس كمياتها وفلوسها فقط ويبقي على رصيد المخزن السابق
    const _origClearCurrentCart = typeof clearCurrentCart === 'function' ? clearCurrentCart : null;
    clearCurrentCart = function() {
        const mode = tabToMode[currentTab];
        if (mode !== 'purchase') {
            if (_origClearCurrentCart) return _origClearCurrentCart();
            return;
        }

        const pageNum = document.getElementById('purchaseLedger').value.trim() || '1';
        const savedIndex = invoices.findIndex(inv => inv.type === 'مشتريات' && String(inv.ledger).trim() === pageNum);

        if (savedIndex !== -1) {
            if (!confirm(`⚠️ هل تريد حذف فاتورة المشتريات رقم (${pageNum}) وخصم كمياتها فقط من المخزن وعكس تأثيرها من الخزينة والمورد؟`)) return;
            revertInvoiceEffects(invoices[savedIndex]);
            invoices.splice(savedIndex, 1);
        } else {
            if (!carts.purchase.length && !document.getElementById('purchaseParty').value.trim()) return;
            if (!confirm('هل تريد مسح بيانات فاتورة المشتريات المفتوحة؟')) return;
        }

        carts.purchase = [];
        document.getElementById('purchaseParty').value = '';
        document.getElementById('purchasePayment').value = 'cash';
        if (document.getElementById('purchasePaid')) document.getElementById('purchasePaid').value = '';
        if (document.getElementById('purchaseInvDiscCash')) document.getElementById('purchaseInvDiscCash').value = '0';
        if (document.getElementById('purchaseInvDiscPct')) document.getElementById('purchaseInvDiscPct').value = '0';
        localStorage.removeItem(`erp_draft_purchase_${pageNum}`);

        saveAll();
        renderCart('purchase');
    };

    // 3. حذف بند مشتريات من تبويب "بيانات الأصناف / سجل الحركات" -> يطرح كميته فقط
    const _origDeleteHistoryItem = typeof deleteHistoryItem === 'function' ? deleteHistoryItem : null;
    deleteHistoryItem = function(invId, itemIdx) {
        const invIndex = invoices.findIndex(i => i.id === invId);
        if (invIndex === -1) return;
        const inv = invoices[invIndex];

        if (inv.type !== 'مشتريات') {
            if (_origDeleteHistoryItem) return _origDeleteHistoryItem(invId, itemIdx);
            return;
        }

        const item = inv.items[itemIdx];
        if (!item) return;

        if (!confirm(`⚠️ هل تريد حذف حركة شراء "${item.name}" (الكمية: ${item.qty}) وخصم هذه الكمية فقط من المخزن؟`)) return;

        revertInvoiceEffects(inv);
        inv.items.splice(itemIdx, 1);

        if (inv.items.length === 0) {
            invoices.splice(invIndex, 1);
            if (String(activePageNum.purchase) === String(inv.ledger)) {
                carts.purchase = [];
                syncAutoPaidAmount('purchase');
                renderCart('purchase');
            }
        } else {
            const { itemsSubtotal, invDiscCash, invDiscPctValue, finalNetTotal } = getInvoiceDiscountDetails('purchase');
            inv.total = inv.items.reduce((s, it) => s + it.netTotal, 0);
            if (inv.method !== 'credit') inv.paid = inv.total;
            if (inv.paid > inv.total) inv.paid = inv.total;
            inv.remaining = inv.total - inv.paid;

            const wh = inv.warehouse || 'main';
            inv.items.forEach(it => {
                const p = products.find(prod => String(prod.code) === String(it.code));
                if (!p) return;
                if (wh === 'main') p.stockMain += it.qty;
                else p.stockSub += it.qty;
            });

            const paidMethod = inv.paidMethod || (inv.method === 'credit' ? 'cash' : inv.method);
            if (inv.paid > 0) {
                const invRef = `${inv.type}_${inv.ledger}`;
                treasury.transactions.unshift({ date: inv.date, type: 'صرف مشتريات', method: paidMethod, amount: inv.paid, note: `شراء من ${inv.partyName} (فاتورة ${inv.ledger})`, invRef });
            }

            if (inv.remaining > 0) {
                const party = parties.find(p => p.name === inv.partyName && p.type === inv.partyType);
                if (party) party.balance += inv.remaining;
            }

            if (String(activePageNum.purchase) === String(inv.ledger)) {
                carts.purchase = JSON.parse(JSON.stringify(inv.items));
                syncAutoPaidAmount('purchase');
                renderCart('purchase');
            }
        }

        saveAll();
        alert('✅ تم حذف بند المشتريات وخصم كميته فقط من المخزن مع الإبقاء على الرصيد السابق!');
    };
})();
// =========================================================================
// إضافة فلاتر (المخزن الرئيسي / المخزن الفرعي / إخفاء وإظهار المصفّر) في أدوات المخزن
// =========================================================================
(function addWarehouseAndZeroStockFilters() {
    window.invWarehouseFilterMode = 'all'; // 'all' | 'main' | 'sub'
    window.hideZeroStockItems = false;

    // 1. تحديث دالة عرض جدول المخزن لدعم الفلاتر الثلاثة مع الحفاظ على السرعة الفائقة
    const _prevFilterInv = typeof filterInventory === 'function' ? filterInventory : null;
    filterInventory = function() {
        const tbody = document.getElementById('inventoryBody');
        if (!tbody) return;

        const lowStockCount = (products || []).filter(p => ((p.stockMain || 0) + (p.stockSub || 0)) <= 5).length;
        const lowBtn = document.getElementById('btnLowStockFilter');
        if (lowBtn && typeof showOnlyLowStock !== 'undefined') {
            lowBtn.innerHTML = showOnlyLowStock
                ? `<i class="bi bi-eye"></i> عرض كل الأصناف (النواقص: ${lowStockCount})`
                : `<i class="bi bi-exclamation-triangle-fill"></i> نواقص المخزن (${lowStockCount})`;
        }

        const searchEl = document.getElementById('inventorySearch');
        const query = searchEl ? searchEl.value.trim().toLowerCase() : '';

        const matched = (products || []).filter(p => {
            const mainQty = parseFloat(p.stockMain) || 0;
            const subQty = parseFloat(p.stockSub) || 0;
            const totalQty = mainQty + subQty;

            if (typeof showOnlyLowStock !== 'undefined' && showOnlyLowStock && totalQty > 5) return false;
            if (window.invWarehouseFilterMode === 'main' && mainQty <= 0) return false;
            if (window.invWarehouseFilterMode === 'sub' && subQty <= 0) return false;
            if (window.hideZeroStockItems && totalQty <= 0) return false;

            return !query || String(p.code).toLowerCase().includes(query) || String(p.name).toLowerCase().includes(query);
        });

        // تحديث نص الخيارات في القائمة المنسدلة وشريط الحالة
        updateInventoryFilterLabels(matched.length);

        const table = tbody.closest('table');
        if (table) {
            const headRow = table.querySelector('thead tr');
            if (headRow && !headRow.querySelector('.item-card-th')) {
                const th = document.createElement('th');
                th.className = 'item-card-th';
                th.innerText = 'حركة الصنف';
                headRow.appendChild(th);
            }
        }

        const visibleList = matched.slice(0, 120);
        let html = visibleList.map(p => {
            const mainQty = p.stockMain || 0;
            const subQty = p.stockSub || 0;
            const totalQty = mainQty + subQty;
            const avgCost = typeof getProductAvgCost === 'function' ? getProductAvgCost(p) : (p.buyPrice || 0);
            const totalCost = totalQty * avgCost;
            const safeName = String(p.name || '').replace(/'/g, "\\'");
            const rowBg = ((typeof showOnlyLowStock !== 'undefined' && showOnlyLowStock) || totalQty <= 5) ? 'background:#fef2f2;' : '';

            return `<tr style="${rowBg}">
                <td>${p.code}</td>
                <td><strong>${p.name}</strong></td>
                <td style="${window.invWarehouseFilterMode === 'main' ? 'background:#dbeafe; font-weight:900; color:#1e3a8a;' : ''}">${mainQty}</td>
                <td style="${window.invWarehouseFilterMode === 'sub' ? 'background:#dcfce7; font-weight:900; color:#15803d;' : ''}">${subQty}</td>
                <td><strong style="color:${totalQty <= 5 ? '#dc2626' : '#1e3a8a'};">${totalQty}</strong></td>
                <td>${(p.buyPrice || 0).toFixed(2)}</td>
                <td style="color:#0369a1; font-weight:bold;">${avgCost.toFixed(2)}</td>
                <td>${(p.wholesalePrice || p.sellPrice || 0).toFixed(2)}</td>
                <td>${(p.sellPrice || 0).toFixed(2)}</td>
                <td><strong style="color:#16a34a;">${totalCost.toFixed(2)} ج.م</strong></td>
                <td><button class="btn-primary" onclick="editInventoryItem('${p.code}')"><i class="bi bi-pencil-square"></i> تعديل</button></td>
                <td><button class="btn-save" onclick="printProductBarcode('${p.code}', '${safeName}', ${totalQty})"><i class="bi bi-upc-scan"></i> باركود</button></td>
                <td><button class="btn-clear" onclick="deleteInventoryItem('${p.code}')"><i class="bi bi-trash"></i> حذف</button></td>
                <td><button type="button" class="btn-primary" style="background:#0f4c81; padding:5px 9px; font-size:0.82rem;" onclick="openProductMovementCard('${p.code}')"><i class="bi bi-clock-history"></i> الحركة</button></td>
            </tr>`;
        }).join('');

        if (matched.length > 120) {
            html += `<tr><td colspan="14" style="background:#eff6ff; color:#1e3a8a; font-weight:bold; padding:10px;">يتم عرض أول 120 صنف من إجمالي (${matched.length}) صنف لسرعة الأداء — اكتب اسم أو كود الصنف في البحث للوصول الفوري.</td></tr>`;
        }

        tbody.innerHTML = html || '<tr><td colspan="14" style="color:#64748b; padding:15px;">لا توجد أصناف مطابقة للفلتر أو البحث الحالي.</td></tr>';
    };

    function updateInventoryFilterLabels(matchedCount) {
        const sel = document.getElementById('inventoryToolsSelect');
        if (sel) {
            const optMain = sel.querySelector('option[value="filter_main_wh"]');
            const optSub = sel.querySelector('option[value="filter_sub_wh"]');
            const optZero = sel.querySelector('option[value="toggle_zero_items"]');

            if (optMain) {
                optMain.innerText = window.invWarehouseFilterMode === 'main'
                    ? '✅ المخزن الرئيسي فقط (مفعّل - اضغط لإلغائه)'
                    : '🏢 عرض أصناف المخزن الرئيسي فقط';
            }
            if (optSub) {
                optSub.innerText = window.invWarehouseFilterMode === 'sub'
                    ? '✅ المخزن الفرعي فقط (مفعّل - اضغط لإلغائه)'
                    : '🏬 عرض أصناف المخزن الفرعي فقط';
            }
            if (optZero) {
                optZero.innerText = window.hideZeroStockItems
                    ? '👁️ إظهار البنود المصفّرة (رصيد 0)'
                    : '🚫 إخفاء البنود المصفّرة (رصيد 0)';
            }
        }

        // شريط حالة يظهر بجانب القائمة المنسدلة يوضح الفلتر النشط وعدد الأصناف
        let badge = document.getElementById('activeInvFilterBadge');
        const wrap = document.getElementById('inventoryToolsSelectWrapper');
        if (wrap && !badge) {
            badge = document.createElement('span');
            badge.id = 'activeInvFilterBadge';
            badge.style.cssText = 'display:inline-flex; align-items:center; gap:6px; background:#fef3c7; color:#92400e; border:1px solid #f59e0b; padding:5px 10px; border-radius:8px; font-weight:bold; font-size:0.85rem;';
            wrap.appendChild(badge);
        }

        if (badge) {
            const activeParts = [];
            if (window.invWarehouseFilterMode === 'main') activeParts.push('المخزن الرئيسي فقط');
            if (window.invWarehouseFilterMode === 'sub') activeParts.push('المخزن الفرعي فقط');
            if (window.hideZeroStockItems) activeParts.push('مخفي المصفّر');

            if (activeParts.length > 0) {
                badge.style.display = 'inline-flex';
                badge.innerHTML = `<span>الفلتر: ${activeParts.join(' + ')} (${matchedCount} صنف)</span> <button type="button" onclick="window.invWarehouseFilterMode='all'; window.hideZeroStockItems=false; filterInventory();" style="background:#dc2626; color:#fff; border:none; border-radius:5px; padding:2px 7px; cursor:pointer; font-size:0.78rem;">عرض الكل</button>`;
            } else {
                badge.style.display = 'none';
            }
        }
    }

    // 2. حقن الخيارات الثلاثة داخل قائمة "أدوات المخزن"
    const sel = document.getElementById('inventoryToolsSelect');
    if (sel) {
        const newOptions = [
            { value: 'filter_main_wh', text: '🏢 عرض أصناف المخزن الرئيسي فقط' },
            { value: 'filter_sub_wh', text: '🏬 عرض أصناف المخزن الفرعي فقط' },
            { value: 'toggle_zero_items', text: '🚫 إخفاء البنود المصفّرة (رصيد 0)' }
        ];

        newOptions.forEach(item => {
            if (!sel.querySelector(`option[value="${item.value}"]`)) {
                const opt = document.createElement('option');
                opt.value = item.value;
                opt.innerText = item.text;
                sel.appendChild(opt);
            }
        });

        sel.addEventListener('change', function() {
            const val = this.value;
            if (val === 'filter_main_wh') {
                this.value = '';
                window.invWarehouseFilterMode = (window.invWarehouseFilterMode === 'main') ? 'all' : 'main';
                filterInventory();
            } else if (val === 'filter_sub_wh') {
                this.value = '';
                window.invWarehouseFilterMode = (window.invWarehouseFilterMode === 'sub') ? 'all' : 'sub';
                filterInventory();
            } else if (val === 'toggle_zero_items') {
                this.value = '';
                window.hideZeroStockItems = !window.hideZeroStockItems;
                filterInventory();
            }
        });
    }

    filterInventory();
})();
// =========================================================================
// ربط فوري ومباشر 100% لفلاتر (المخزن الرئيسي / الفرعي / إخفاء المصفّر)
// =========================================================================
document.addEventListener('change', function(e) {
    if (!e.target || e.target.id !== 'inventoryToolsSelect') return;

    const val = e.target.value;
    if (val === 'filter_main_wh') {
        e.target.value = '';
        window.invWarehouseFilterMode = (window.invWarehouseFilterMode === 'main') ? 'all' : 'main';
        if (typeof filterInventory === 'function') filterInventory();
    } else if (val === 'filter_sub_wh') {
        e.target.value = '';
        window.invWarehouseFilterMode = (window.invWarehouseFilterMode === 'sub') ? 'all' : 'sub';
        if (typeof filterInventory === 'function') filterInventory();
    } else if (val === 'toggle_zero_items') {
        e.target.value = '';
        window.hideZeroStockItems = !window.hideZeroStockItems;
        if (typeof filterInventory === 'function') filterInventory();
    }
}, true);
// =========================================================================
// أزرار مباشرة فوق المخزن: إخفاء المخزن الآخر بالكامل + إخفاء/إظهار المصفّر
// =========================================================================
(function installDirectWarehouseToggleButtons() {
    window.invWarehouseFilterMode = 'all'; // 'all' | 'main' | 'sub'
    window.hideZeroStockItems = false;

    // 1. إنشاء شريط الأزرار المباشرة فوق جدول المخزن مباشرةً
    function ensureWarehouseButtonsBar() {
        const invSec = document.getElementById('inventory');
        if (!invSec) return;

        let bar = document.getElementById('directWarehouseToggleBar');
        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'directWarehouseToggleBar';
            bar.style.cssText = 'display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:8px 0 12px 0;';

            bar.innerHTML = `
                <button type="button" id="btnToggleMainWhOnly" class="btn-primary" style="background:#1e40af;">
                    <i class="bi bi-building"></i> المخزن الرئيسي فقط
                </button>
                <button type="button" id="btnToggleSubWhOnly" class="btn-primary" style="background:#0f766e;">
                    <i class="bi bi-shop"></i> المخزن الفرعي فقط
                </button>
                <button type="button" id="btnToggleHideZeroStock" class="btn-primary" style="background:#64748b;">
                    <i class="bi bi-eye-slash"></i> إخفاء المصفّر (0)
                </button>
            `;

            const stockTable = document.querySelector('#invStockSection table');
            if (stockTable && stockTable.parentNode) {
                stockTable.parentNode.insertBefore(bar, stockTable);
            } else {
                invSec.insertBefore(bar, invSec.firstChild);
            }

            document.getElementById('btnToggleMainWhOnly').onclick = function() {
                window.invWarehouseFilterMode = (window.invWarehouseFilterMode === 'main') ? 'all' : 'main';
                filterInventory();
            };

            document.getElementById('btnToggleSubWhOnly').onclick = function() {
                window.invWarehouseFilterMode = (window.invWarehouseFilterMode === 'sub') ? 'all' : 'sub';
                filterInventory();
            };

            document.getElementById('btnToggleHideZeroStock').onclick = function() {
                window.hideZeroStockItems = !window.hideZeroStockItems;
                filterInventory();
            };
        }
    }

    function updateWarehouseButtonsAppearance() {
        const btnMain = document.getElementById('btnToggleMainWhOnly');
        const btnSub = document.getElementById('btnToggleSubWhOnly');
        const btnZero = document.getElementById('btnToggleHideZeroStock');

        if (btnMain) {
            if (window.invWarehouseFilterMode === 'main') {
                btnMain.style.background = '#16a34a';
                btnMain.style.outline = '3px solid #fbbf24';
                btnMain.innerHTML = '<i class="bi bi-check-circle-fill"></i> المخزن الرئيسي فقط (مفعّل)';
            } else {
                btnMain.style.background = '#1e40af';
                btnMain.style.outline = 'none';
                btnMain.innerHTML = '<i class="bi bi-building"></i> المخزن الرئيسي فقط';
            }
        }

        if (btnSub) {
            if (window.invWarehouseFilterMode === 'sub') {
                btnSub.style.background = '#16a34a';
                btnSub.style.outline = '3px solid #fbbf24';
                btnSub.innerHTML = '<i class="bi bi-check-circle-fill"></i> المخزن الفرعي فقط (مفعّل)';
            } else {
                btnSub.style.background = '#0f766e';
                btnSub.style.outline = 'none';
                btnSub.innerHTML = '<i class="bi bi-shop"></i> المخزن الفرعي فقط';
            }
        }

        if (btnZero) {
            if (window.hideZeroStockItems) {
                btnZero.style.background = '#dc2626';
                btnZero.style.outline = '3px solid #fbbf24';
                btnZero.innerHTML = '<i class="bi bi-eye"></i> إظهار البنود المصفّرة (0)';
            } else {
                btnZero.style.background = '#64748b';
                btnZero.style.outline = 'none';
                btnZero.innerHTML = '<i class="bi bi-eye-slash"></i> إخفاء المصفّر (0)';
            }
        }
    }

    // 2. تحديث دالة عرض جدول المخزن لإخفاء عمود المخزن الآخر بالكامل وحساب الكمية والقيمة للمخزن المختار فقط
    filterInventory = function() {
        ensureWarehouseButtonsBar();
        updateWarehouseButtonsAppearance();

        const tbody = document.getElementById('inventoryBody');
        if (!tbody) return;

        const mode = window.invWarehouseFilterMode; // 'all' | 'main' | 'sub'
        const hideMainCol = (mode === 'sub');
        const hideSubCol = (mode === 'main');

        // إخفاء أو إظهار رأس العمود (th) للمخزن الرئيسي والفرعي في رأس الجدول
        const table = tbody.closest('table');
        if (table) {
            const headRow = table.querySelector('thead tr');
            if (headRow) {
                if (!headRow.querySelector('.item-card-th')) {
                    const th = document.createElement('th');
                    th.className = 'item-card-th';
                    th.innerText = 'حركة الصنف';
                    headRow.appendChild(th);
                }
                const ths = headRow.querySelectorAll('th');
                if (ths[2]) ths[2].style.display = hideMainCol ? 'none' : '';
                if (ths[3]) ths[3].style.display = hideSubCol ? 'none' : '';
            }
        }

        const lowStockCount = (products || []).filter(p => ((p.stockMain || 0) + (p.stockSub || 0)) <= 5).length;
        const lowBtn = document.getElementById('btnLowStockFilter');
        if (lowBtn && typeof showOnlyLowStock !== 'undefined') {
            lowBtn.innerHTML = showOnlyLowStock
                ? `<i class="bi bi-eye"></i> عرض كل الأصناف (النواقص: ${lowStockCount})`
                : `<i class="bi bi-exclamation-triangle-fill"></i> نواقص المخزن (${lowStockCount})`;
        }

        const searchEl = document.getElementById('inventorySearch');
        const query = searchEl ? searchEl.value.trim().toLowerCase() : '';

        const matched = (products || []).filter(p => {
            const mainQty = parseFloat(p.stockMain) || 0;
            const subQty = parseFloat(p.stockSub) || 0;
            const activeQty = mode === 'main' ? mainQty : (mode === 'sub' ? subQty : (mainQty + subQty));

            if (typeof showOnlyLowStock !== 'undefined' && showOnlyLowStock && activeQty > 5) return false;
            if (mode === 'main' && mainQty <= 0) return false;
            if (mode === 'sub' && subQty <= 0) return false;
            if (window.hideZeroStockItems && activeQty <= 0) return false;

            return !query || String(p.code).toLowerCase().includes(query) || String(p.name).toLowerCase().includes(query);
        });

        const visibleColsCount = 14 - (hideMainCol ? 1 : 0) - (hideSubCol ? 1 : 0);
        const visibleList = matched.slice(0, 120);

        let html = visibleList.map(p => {
            const mainQty = parseFloat(p.stockMain) || 0;
            const subQty = parseFloat(p.stockSub) || 0;
            const displayedTotalQty = mode === 'main' ? mainQty : (mode === 'sub' ? subQty : (mainQty + subQty));
            const avgCost = typeof getProductAvgCost === 'function' ? getProductAvgCost(p) : (p.buyPrice || 0);
            const totalCost = displayedTotalQty * avgCost;
            const safeName = String(p.name || '').replace(/'/g, "\\'");
            const rowBg = ((typeof showOnlyLowStock !== 'undefined' && showOnlyLowStock) || displayedTotalQty <= 5) ? 'background:#fef2f2;' : '';

            return `<tr style="${rowBg}">
                <td>${p.code}</td>
                <td><strong>${p.name}</strong></td>
                <td style="${hideMainCol ? 'display:none;' : ''}">${mainQty}</td>
                <td style="${hideSubCol ? 'display:none;' : ''}">${subQty}</td>
                <td><strong style="color:${displayedTotalQty <= 5 ? '#dc2626' : '#1e3a8a'};">${displayedTotalQty}</strong></td>
                <td>${(p.buyPrice || 0).toFixed(2)}</td>
                <td style="color:#0369a1; font-weight:bold;">${avgCost.toFixed(2)}</td>
                <td>${(p.wholesalePrice || p.sellPrice || 0).toFixed(2)}</td>
                <td>${(p.sellPrice || 0).toFixed(2)}</td>
                <td><strong style="color:#16a34a;">${totalCost.toFixed(2)} ج.م</strong></td>
                <td><button class="btn-primary" onclick="editInventoryItem('${p.code}')"><i class="bi bi-pencil-square"></i> تعديل</button></td>
                <td><button class="btn-save" onclick="printProductBarcode('${p.code}', '${safeName}', ${displayedTotalQty})"><i class="bi bi-upc-scan"></i> باركود</button></td>
                <td><button class="btn-clear" onclick="deleteInventoryItem('${p.code}')"><i class="bi bi-trash"></i> حذف</button></td>
                <td><button type="button" class="btn-primary" style="background:#0f4c81; padding:5px 9px; font-size:0.82rem;" onclick="openProductMovementCard('${p.code}')"><i class="bi bi-clock-history"></i> الحركة</button></td>
            </tr>`;
        }).join('');

        if (matched.length > 120) {
            html += `<tr><td colspan="${visibleColsCount}" style="background:#eff6ff; color:#1e3a8a; font-weight:bold; padding:10px;">يتم عرض أول 120 صنف من إجمالي (${matched.length}) صنف لسرعة الأداء — اكتب اسم أو كود الصنف في البحث للوصول الفوري.</td></tr>`;
        }

        tbody.innerHTML = html || `<tr><td colspan="${visibleColsCount}" style="color:#64748b; padding:15px;">لا توجد أصناف مطابقة للفلتر أو البحث الحالي.</td></tr>`;
    };

    filterInventory();
})();
// =========================================================================
// كود تيربو السرعة الفائقة (يلزق في آخر الملف القديم بدون مسح أي كود)
// =========================================================================
(function applyTurboSpeedPatch() {
    // 1. منع انتظار الإنترنت عند الفتح أوفلاين
    if (!navigator.onLine || location.protocol === 'file:') {
        document.querySelectorAll('link[href^="http"], script[src^="http"]').forEach(function(el) { el.remove(); });
    }

    // 2. تقليم القوائم الضخمة لحظة الرسم فقط لـ 50 بند (مع الحفاظ على كل البيانات في البحث والحسابات)
    let currentViewLimit = 50;

    window.turboLoadMore = function() {
        currentViewLimit += 50;
        if (typeof renderAll === 'function') renderAll();
    };

    function wrapHeavyRenderFunction(fnName, tbodyId, colSpanCount) {
        if (typeof window[fnName] !== 'function') return;
        const origFn = window[fnName];
        window[fnName] = function() {
            const searchEl = document.getElementById('inventorySearch') || document.getElementById('auditSearchInput') || document.getElementById('itemHistorySearch');
            const isSearching = searchEl && searchEl.value.trim().length > 0;

            if (!isSearching && Array.isArray(window.products) && window.products.length > currentViewLimit) {
                const fullProducts = window.products;
                const remaining = fullProducts.length - currentViewLimit;
                window.products = fullProducts.slice(0, currentViewLimit);
                try {
                    origFn.apply(this, arguments);
                } finally {
                    window.products = fullProducts;
                }

                const tbody = document.getElementById(tbodyId);
                if (tbody && !tbody.querySelector('.turbo-more-row')) {
                    const tr = document.createElement('tr');
                    tr.className = 'turbo-more-row';
                    const td = document.createElement('td');
                    td.colSpan = colSpanCount;
                    td.style.cssText = 'background:#eff6ff; color:#1e3a8a; font-weight:bold; padding:12px; text-align:center;';
                    td.innerHTML = 'يتم عرض أول ' + currentViewLimit + ' بند من إجمالي (' + fullProducts.length + ') لسرعة الأداء &nbsp; <button type="button" class="btn-primary" style="padding:6px 14px;" onclick="turboLoadMore()">+ عرض المزيد (+50 من ' + remaining + ' متبقي)</button>';
                    tr.appendChild(td);
                    tbody.appendChild(tr);
                }
            } else {
                origFn.apply(this, arguments);
            }
        };
    }

    // تطبيق التسريع على جدول المخزن وجدول الجرد
    wrapHeavyRenderFunction('filterInventory', 'inventoryBody', 14);
    wrapHeavyRenderFunction('renderInventoryAuditTable', 'auditTableBody', 8);

    // 3. تسريع جدول سجل حركة الأصناف (عرض أحدث 50 حركة فقط)
    if (typeof window.renderItemHistory === 'function') {
        const origHist = window.renderItemHistory;
        window.renderItemHistory = function() {
            const qEl = document.getElementById('itemHistorySearch');
            const isSearching = qEl && qEl.value.trim().length > 0;
            if (!isSearching && Array.isArray(window.invoices) && window.invoices.length > 40) {
                const fullInvoices = window.invoices;
                window.invoices = fullInvoices.slice(0, 40);
                try {
                    origHist.apply(this, arguments);
                } finally {
                    window.invoices = fullInvoices;
                }
            } else {
                origHist.apply(this, arguments);
            }
        };
    }

    // 4. منع تجمد المتصفح أثناء الحفظ المتكرر وتخفيف قائمة الاقتراحات
    if (typeof window.renderAll === 'function') {
        const origRenderAll = window.renderAll;
        window.renderAll = function() {
            origRenderAll.apply(this, arguments);
            const dl = document.getElementById('productsDatalist');
            if (dl && dl.children.length > 150) {
                dl.innerHTML = (window.products || new Array()).slice(0, 150).map(function(p) {
                    return '<option value="' + p.name + '">';
                }).join('');
            }
        };
    }

    // تشغيل التحديث السريع فوراً
    if (typeof window.filterInventory === 'function') window.filterInventory();
})();
