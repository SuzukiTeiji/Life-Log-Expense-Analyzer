/**
 * App.js - UIの制御とイベントハンドリング
 */

document.addEventListener('DOMContentLoaded', () => {
    // === DOM要素の取得 ===
    const form = document.getElementById('expense-form');
    const dateInput = document.getElementById('expense-date');
    const itemsContainer = document.getElementById('items-container');
    const btnAddItem = document.getElementById('btn-add-item');
    const totalAmountDisplay = document.getElementById('total-amount-display');
    const expenseList = document.getElementById('expense-list');
    
    // ダッシュボード用DOM要素
    const monthSelector = document.getElementById('month-selector');
    const dashboardTotal = document.getElementById('dashboard-total');
    const categoryBreakdownList = document.getElementById('category-breakdown-list');
    const btnExportCsv = document.getElementById('btn-export-csv');

    let availableCategories = [];

    // === 初期化処理 ===
    initApp();

    function initApp() {
        availableCategories = db.getCategories();
        
        const today = new Date();
        const localDateString = new Date(today.getTime() - (today.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
        dateInput.value = localDateString;

        // 初期状態で1行だけ追加
        renderNewItemRow(false);
        
        // データの描画
        updateMonthSelector();
        renderExpenses();
    }

    // === 入力フォーム制御 ===
    function renderNewItemRow(isRemovable = true) {
        const row = document.createElement('div');
        row.className = 'expense-item-row';
        
        const optionsHtml = availableCategories.map(cat => 
            `<option value="${cat.id}">${cat.name}</option>`
        ).join('');

        row.innerHTML = `
            <div class="form-group">
                <label>金額 <span class="required">*</span></label>
                <div class="input-with-icon">
                    <span class="currency-symbol">¥</span>
                    <input type="number" class="item-amount" placeholder="0" min="0" required>
                </div>
            </div>
            <div class="form-group" style="flex: 1.5;">
                <label>カテゴリ <span class="required">*</span></label>
                <select class="item-category" required>
                    <option value="" disabled selected>選択</option>
                    ${optionsHtml}
                </select>
            </div>
            <div class="form-group" style="flex: 2;">
                <label>品名 <span class="optional">(任意)</span></label>
                <input type="text" class="item-name" placeholder="例: コーヒー">
            </div>
            ${isRemovable ? `<button type="button" class="btn-remove-item" title="削除">×</button>` : ''}
        `;

        const amountInput = row.querySelector('.item-amount');
        amountInput.addEventListener('input', calculateTotal);

        if (isRemovable) {
            const removeBtn = row.querySelector('.btn-remove-item');
            removeBtn.addEventListener('click', () => {
                row.remove();
                calculateTotal();
            });
        }

        itemsContainer.appendChild(row);
    }

    btnAddItem.addEventListener('click', () => renderNewItemRow(true));

    function calculateTotal() {
        let total = 0;
        document.querySelectorAll('.item-amount').forEach(input => {
            total += Number(input.value) || 0;
        });
        totalAmountDisplay.textContent = formatCurrency(total);
    }

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const date = dateInput.value;
        const rows = document.querySelectorAll('.expense-item-row');
        const items = [];
        let hasError = false;

        rows.forEach(row => {
            const amount = row.querySelector('.item-amount').value;
            const category_id = row.querySelector('.item-category').value;
            const item_name = row.querySelector('.item-name').value;

            if (!amount || !category_id) hasError = true;

            items.push({ amount: Number(amount), category_id, item_name });
        });

        if (hasError) {
            alert('金額とカテゴリは必須です。');
            return;
        }

        db.addExpense(date, items);

        // リセットして再描画
        itemsContainer.innerHTML = '';
        renderNewItemRow(false);
        calculateTotal();
        
        updateMonthSelector();
        renderExpenses();
    });

    // === ダッシュボード＆リスト表示 ===
    
    function updateMonthSelector() {
        const expenses = db.getExpenses();
        const months = new Set();
        expenses.forEach(exp => {
            months.add(exp.date.substring(0, 7)); // YYYY-MM
        });

        const sortedMonths = Array.from(months).sort().reverse();
        const currentVal = monthSelector.value;
        
        monthSelector.innerHTML = '<option value="">月を選択...</option>';
        sortedMonths.forEach(m => {
            const opt = document.createElement('option');
            opt.value = m;
            opt.textContent = m;
            monthSelector.appendChild(opt);
        });

        if (currentVal && sortedMonths.includes(currentVal)) {
            monthSelector.value = currentVal;
        } else if (sortedMonths.length > 0) {
            monthSelector.value = sortedMonths[0]; // デフォルトで最新月を選択
        }
        
        renderDashboard(monthSelector.value);
    }

    monthSelector.addEventListener('change', (e) => {
        renderDashboard(e.target.value);
    });

    function renderDashboard(targetMonth) {
        if (!targetMonth) {
            dashboardTotal.textContent = '¥0';
            categoryBreakdownList.innerHTML = '<p class="empty-state">月を選択してください</p>';
            return;
        }

        const expenses = db.getExpenses();
        // 指定された月でフィルタリング
        const filtered = expenses.filter(exp => exp.date.startsWith(targetMonth));

        let monthTotal = 0;
        const catSums = {};

        // 集計処理
        filtered.forEach(exp => {
            monthTotal += exp.total_amount;
            exp.items.forEach(item => {
                if (!catSums[item.category_id]) catSums[item.category_id] = 0;
                catSums[item.category_id] += item.amount;
            });
        });

        // 合計表示
        dashboardTotal.textContent = formatCurrency(monthTotal);

        // カテゴリ別内訳の描画
        categoryBreakdownList.innerHTML = '';
        
        const categoryMap = availableCategories.reduce((map, cat) => {
            map[cat.id] = cat.name;
            return map;
        }, {});

        // 金額が大きい順にソート
        const sortedCats = Object.keys(catSums).sort((a, b) => catSums[b] - catSums[a]);
        
        if (sortedCats.length === 0) {
            categoryBreakdownList.innerHTML = '<p class="empty-state">この月のデータはありません</p>';
        } else {
            sortedCats.forEach(catId => {
                const catName = categoryMap[catId] || '不明';
                const amount = catSums[catId];
                const percentage = monthTotal > 0 ? ((amount / monthTotal) * 100).toFixed(1) : 0;

                const row = document.createElement('div');
                row.className = 'breakdown-item';
                row.innerHTML = `
                    <div class="breakdown-info">
                        <span class="breakdown-name">${catName}</span>
                        <span class="breakdown-percent">${percentage}%</span>
                    </div>
                    <div class="breakdown-bar-container">
                        <div class="breakdown-bar" style="width: ${percentage}%;"></div>
                    </div>
                    <span class="breakdown-amount">${formatCurrency(amount)}</span>
                `;
                categoryBreakdownList.appendChild(row);
            });
        }
    }

    function renderExpenses() {
        const expenses = db.getExpenses();
        const categoryMap = availableCategories.reduce((map, cat) => {
            map[cat.id] = cat.name;
            return map;
        }, {});

        expenseList.innerHTML = '';

        if (expenses.length === 0) {
            expenseList.innerHTML = '<p class="empty-state">まだ記録がありません。</p>';
            return;
        }

        expenses.forEach(exp => {
            const card = document.createElement('div');
            card.className = 'expense-receipt-card';
            
            const itemsHtml = exp.items.map(item => {
                const catName = categoryMap[item.category_id] || '不明';
                const desc = item.item_name ? `<div class="item-desc">${item.item_name}</div>` : '';
                return `
                    <div class="receipt-item">
                        <div class="item-info">
                            <span class="item-cat-name">${catName}</span>
                            ${desc}
                        </div>
                        <span class="item-cost">${formatCurrency(item.amount)}</span>
                    </div>
                `;
            }).join('');

            card.innerHTML = `
                <div class="receipt-header">
                    <span class="receipt-date">${exp.date}</span>
                    <span class="receipt-total">${formatCurrency(exp.total_amount)}</span>
                </div>
                <div class="receipt-items">${itemsHtml}</div>
            `;
            
            expenseList.appendChild(card);
        });
    }

    // === CSVエクスポート処理 ===
    btnExportCsv.addEventListener('click', () => {
        const expenses = db.getExpenses();
        if (expenses.length === 0) {
            alert('エクスポートするデータがありません。');
            return;
        }

        const headers = ['Receipt_ID', 'Date', 'Category', 'Amount', 'Item_Name', 'Receipt_Total', 'Created_At'];
        const csvRows = [headers.join(',')];

        const categoryMap = availableCategories.reduce((map, cat) => {
            map[cat.id] = cat.name;
            return map;
        }, {});

        expenses.forEach(exp => {
            exp.items.forEach(item => {
                const catName = categoryMap[item.category_id] || item.category_id;
                // ダブルクォーテーションのエスケープ処理
                const itemName = item.item_name ? '"' + item.item_name.replace(/"/g, '""') + '"' : '""';
                
                const row = [
                    exp.id,
                    exp.date,
                    '"' + catName + '"',
                    item.amount,
                    itemName,
                    exp.total_amount,
                    exp.created_at
                ];
                csvRows.push(row.join(','));
            });
        });

        // BOMを付与してUTF-8での文字化けを防ぐ（Excel対策）
        const csvString = csvRows.join('\\n');
        const bom = new Uint8Array([0xEF, 0xBB, 0xBF]);
        const blob = new Blob([bom, csvString], { type: 'text/csv;charset=utf-8;' });
        
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `expenses_export_${new Date().toISOString().split('T')[0]}.csv`;
        a.style.display = 'none';
        
        document.body.appendChild(a);
        a.click();
        
        setTimeout(() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 100);
    });

    // ユーティリティ: 通貨フォーマット
    function formatCurrency(amount) {
        return new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' }).format(amount);
    }
});
