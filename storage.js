/**
 * Storage.js - LocalStorageとのやり取りを管理するモジュール
 */

const STORAGE_KEYS = {
    EXPENSES: 'app_expenses',
    CATEGORIES: 'app_categories',
    LIFE_LOGS: 'app_life_logs'
};

const DEFAULT_CATEGORIES = [
    { id: 'cat_food', name: '食費', type: 'variable' },
    { id: 'cat_daily', name: '日用品', type: 'variable' },
    { id: 'cat_transport', name: '交通費', type: 'variable' },
    { id: 'cat_fixed', name: '固定費', type: 'fixed' }
];

class StorageManager {
    constructor() {
        this.initializeCategories();
    }

    generateUUID() {
        if (crypto && crypto.randomUUID) {
            return crypto.randomUUID();
        }
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }

    getTimestamp() {
        return new Date().toISOString();
    }

    initializeCategories() {
        const categories = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
        if (!categories) {
            localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(DEFAULT_CATEGORIES));
        }
    }

    getCategories() {
        const data = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
        return data ? JSON.parse(data) : [];
    }

    getExpenses() {
        const data = localStorage.getItem(STORAGE_KEYS.EXPENSES);
        if (!data) return [];
        
        let expenses = JSON.parse(data);
        
        // 【重要】既存データ（古いフラット構造）との競合を防ぐための移行処理
        let needsMigration = false;
        expenses = expenses.map(exp => {
            // items配列がない古いデータ構造の場合、新しい構造に変換する
            if (!exp.items) {
                needsMigration = true;
                return {
                    id: exp.id,
                    date: exp.date,
                    total_amount: Number(exp.amount),
                    items: [
                        {
                            category_id: exp.category_id,
                            amount: Number(exp.amount),
                            item_name: exp.item_name || ''
                        }
                    ],
                    created_at: exp.created_at,
                    updated_at: exp.updated_at
                };
            }
            return exp;
        });

        // 移行が実施された場合は上書き保存しておく
        if (needsMigration) {
            localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
        }

        return expenses;
    }

    // 新しい構造での追加処理
    addExpense(date, items) {
        const expenses = this.getExpenses();
        
        // 合計金額を算出
        const totalAmount = items.reduce((sum, item) => sum + Number(item.amount), 0);
        
        const newRecord = {
            id: this.generateUUID(),
            date: date,
            total_amount: totalAmount,
            items: items,
            created_at: this.getTimestamp(),
            updated_at: this.getTimestamp()
        };

        expenses.push(newRecord);
        
        // 日付の降順でソート
        expenses.sort((a, b) => new Date(b.date) - new Date(a.date));
        
        localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
        return newRecord;
    }

    // --- 将来の拡張用スタブ ---
    addLifeLog(logData) {
        const logs = JSON.parse(localStorage.getItem(STORAGE_KEYS.LIFE_LOGS) || '[]');
        const newLog = {
            id: this.generateUUID(),
            ...logData,
            created_at: this.getTimestamp(),
            updated_at: this.getTimestamp()
        };
        logs.push(newLog);
        localStorage.setItem(STORAGE_KEYS.LIFE_LOGS, JSON.stringify(logs));
        return newLog;
    }
}

const db = new StorageManager();
