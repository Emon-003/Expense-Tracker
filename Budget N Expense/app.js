let transactions = [];
const STORAGE_KEY = 'expanse_tracker_transactions';
const BUDGET_KEY = 'expanse_tracker_budget';
const THEME_KEY = 'expanse_tracker_theme';
const LAST_CHECK_KEY = 'expanse_tracker_last_check';
let expenseChart = null;
let currentBudget = 0;

const chartColors = [
    '#FF6B6B',
    '#4ECDC4',
    '#FFE66D',
    '#95E1D3',
    '#F38181',
    '#AA96DA',
    '#FCBAD3',
    '#A8D8EA'
];

const sampleTransactions = [
    { id: 1, description: 'Salary', amount: 5000, category: 'Salary', date: new Date().toISOString(), recurring: true },
    { id: 2, description: 'Groceries', amount: -150, category: 'Food', date: new Date().toISOString(), recurring: false },
    { id: 3, description: 'Rent', amount: -1200, category: 'Rent', date: new Date().toISOString(), recurring: true }
];

// Theme Management
function getSystemPreference() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

// Recurring Transactions Management
function isSameMonth(d1, d2) {
    const date1 = new Date(d1);
    const date2 = new Date(d2);
    return date1.getMonth() === date2.getMonth() && 
           date1.getFullYear() === date2.getFullYear();
}

function hasMonthPassed(lastDateStr) {
    const lastDate = new Date(lastDateStr);
    const now = new Date();
    const oneMonthLater = new Date(lastDate);
    oneMonthLater.setMonth(lastDate.getMonth() + 1);
    return now >= oneMonthLater;
}

function processRecurringTransactions() {
    let updated = false;
    const today = new Date().toISOString();
    const lastCheckStr = localStorage.getItem(LAST_CHECK_KEY);
    
    if (lastCheckStr) {
        const lastCheck = new Date(lastCheckStr);
        if (isSameMonth(lastCheck, today)) {
            return false; // Already checked this month
        }
    }
    
    const recurringTxs = transactions.filter(tx => tx.recurring);
    
    recurringTxs.forEach(tx => {
        if (hasMonthPassed(tx.date)) {
            const newTx = {
                id: Date.now() + Math.random(),
                description: tx.description,
                amount: tx.amount,
                category: tx.category,
                date: today,
                recurring: true
            };
            transactions.unshift(newTx);
            // Update original transaction's date to today (so we don't reprocess it until next month)
            tx.date = today;
            updated = true;
        }
    });
    
    if (updated) {
        saveTransactions();
    }
    
    localStorage.setItem(LAST_CHECK_KEY, today);
    return updated;
}

function saveTheme(theme) {
    localStorage.setItem(THEME_KEY, theme);
}

function loadTheme() {
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme) {
        return savedTheme;
    }
    return getSystemPreference();
}

function applyTheme(theme) {
    if (theme === 'dark') {
        document.body.classList.add('dark-theme');
    } else {
        document.body.classList.remove('dark-theme');
    }
}

function toggleTheme() {
    const currentTheme = document.body.classList.contains('dark-theme') ? 'dark' : 'light';
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    applyTheme(newTheme);
    saveTheme(newTheme);
}

function loadTransactions() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
        transactions = JSON.parse(stored);
    } else {
        transactions = [...sampleTransactions];
        saveTransactions();
    }
}

function saveTransactions() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function loadBudget() {
    const stored = localStorage.getItem(BUDGET_KEY);
    if (stored) {
        currentBudget = parseFloat(stored);
        document.getElementById('budget-input').value = currentBudget;
    }
}

function saveBudget(amount) {
    currentBudget = amount;
    localStorage.setItem(BUDGET_KEY, amount.toString());
}

function updateBudgetProgress() {
    const { totalExpenses } = calculateTotals();
    const expenseAmount = Math.abs(totalExpenses);
    
    // Update labels
    document.getElementById('expense-label').textContent = `Expenses: ${formatCurrency(expenseAmount)}`;
    document.getElementById('budget-label').textContent = `Budget: ${formatCurrency(currentBudget)}`;
    
    // Update progress bar
    const progressBar = document.getElementById('budget-progress-bar');
    const budgetAlert = document.getElementById('budget-alert');
    
    if (currentBudget > 0) {
        const percentage = Math.min((expenseAmount / currentBudget) * 100, 200); // Cap at 200%
        progressBar.style.width = `${percentage}%`;
        
        // Reset classes
        progressBar.classList.remove('warning', 'danger');
        budgetAlert.textContent = '';
        
        if (percentage >= 100) {
            progressBar.classList.add('danger');
            budgetAlert.textContent = 'Warning: Budget Exceeded!';
        } else if (percentage >= 80) {
            progressBar.classList.add('warning');
        }
    } else {
        progressBar.style.width = '0%';
        progressBar.classList.remove('warning', 'danger');
        budgetAlert.textContent = '';
    }
}

function exportToCSV() {
    // Load transactions from localStorage
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return;
    
    let transactions = JSON.parse(stored);
    
    // Prepare CSV headers and data
    const headers = ['Date', 'Description', 'Category', 'Amount'];
    
    // Escape function to handle commas and quotes
    function escapeCSVField(field) {
        if (field === null || field === undefined) return '';
        const str = String(field);
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
            return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
    }
    
    // Format date to readable string
    function formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        });
    }
    
    // Build CSV rows
    const rows = transactions.map(t => [
        formatDate(t.date),
        t.description,
        t.category,
        t.amount
    ]);
    
    // Combine headers and rows into CSV string
    const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(escapeCSVField).join(','))
    ].join('\n');
    
    // Create Blob and download link
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'expense_report.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

function calculateTotals() {
    const totalIncome = transactions
        .filter(t => t.amount > 0)
        .reduce((sum, t) => sum + t.amount, 0);
    
    const totalExpenses = transactions
        .filter(t => t.amount < 0)
        .reduce((sum, t) => sum + t.amount, 0);
    
    const totalBalance = totalIncome + totalExpenses;
    
    return { totalBalance, totalIncome, totalExpenses };
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    }).format(amount);
}

function updateDashboard() {
    const { totalBalance, totalIncome, totalExpenses } = calculateTotals();
    
    document.getElementById('total-balance').textContent = formatCurrency(totalBalance);
    document.getElementById('total-income').textContent = formatCurrency(totalIncome);
    document.getElementById('total-expenses').textContent = formatCurrency(totalExpenses);
}

function updateChart() {
    const expenses = transactions.filter(t => t.amount < 0);
    
    const categoryTotals = {};
    expenses.forEach(t => {
        if (!categoryTotals[t.category]) {
            categoryTotals[t.category] = 0;
        }
        categoryTotals[t.category] += Math.abs(t.amount);
    });
    
    const categories = Object.keys(categoryTotals);
    const amounts = Object.values(categoryTotals);
    
    const ctx = document.getElementById('expenseChart').getContext('2d');
    const isDarkMode = document.body.classList.contains('dark-theme');
    
    if (expenseChart) {
        expenseChart.destroy();
    }
    
    if (categories.length === 0) {
        expenseChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['No Expenses'],
                datasets: [{
                    data: [1],
                    backgroundColor: [isDarkMode ? '#3a3a5a' : '#e5e7eb'],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: true,
                        position: 'bottom',
                        labels: {
                            color: isDarkMode ? '#a0a0b0' : '#666666'
                        }
                    }
                }
            }
        });
    } else {
        expenseChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: categories,
                datasets: [{
                    data: amounts,
                    backgroundColor: categories.map((_, i) => chartColors[i % chartColors.length]),
                    borderWidth: 2,
                    borderColor: isDarkMode ? '#2d2d4a' : '#ffffff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: true,
                        position: 'bottom',
                        labels: {
                            padding: 15,
                            font: {
                                size: 12
                            },
                            color: isDarkMode ? '#a0a0b0' : '#666666'
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return `${context.label}: ${formatCurrency(context.raw)}`;
                            }
                        }
                    }
                },
                animation: {
                    animateRotate: true,
                    animateScale: true
                }
            }
        });
    }
}

function getFilteredTransactions() {
    const searchText = document.getElementById('search-input').value.toLowerCase();
    const categoryFilter = document.getElementById('category-filter').value;
    
    return transactions.filter(t => {
        const matchesSearch = t.description.toLowerCase().includes(searchText) || 
                              t.category.toLowerCase().includes(searchText);
        const matchesCategory = categoryFilter === 'all' || t.category === categoryFilter;
        return matchesSearch && matchesCategory;
    });
}

function renderTransactionList() {
    const list = document.getElementById('transaction-list');
    const filtered = getFilteredTransactions();
    
    if (transactions.length === 0) {
        list.innerHTML = '<div class="empty-state">No transactions yet. Add your first one!</div>';
        return;
    }
    
    if (filtered.length === 0) {
        list.innerHTML = '<div class="empty-state">No matching transactions found</div>';
        return;
    }
    
    list.innerHTML = filtered
        .map(t => {
            const type = t.amount > 0 ? 'income' : 'expense';
            const sign = t.amount > 0 ? '+' : '';
            const recurringIndicator = t.recurring ? '<span class="recurring-indicator">🔄</span>' : '';
            
            return `
                <div class="transaction-item ${type}">
                    <div class="transaction-info">
                        <div class="transaction-description">
                            ${escapeHtml(t.description)} ${recurringIndicator}
                        </div>
                        <div class="transaction-category">${escapeHtml(t.category)}</div>
                    </div>
                    <div class="transaction-amount ${type}">${sign}${formatCurrency(Math.abs(t.amount))}</div>
                    <button class="delete-btn" onclick="deleteTransaction(${t.id})">&times;</button>
                </div>
            `;
        })
        .join('');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function deleteTransaction(id) {
    transactions = transactions.filter(t => t.id !== id);
    saveTransactions();
    renderTransactionList();
    updateDashboard();
    updateChart();
    updateBudgetProgress();
}

function addTransaction(description, amount, category, isRecurring) {
    const newTransaction = {
        id: Date.now(),
        description,
        amount: parseFloat(amount),
        category,
        date: new Date().toISOString(),
        recurring: isRecurring
    };
    
    transactions.unshift(newTransaction);
    saveTransactions();
    renderTransactionList();
    updateDashboard();
    updateChart();
    updateBudgetProgress();
}

function init() {
    // Load theme first
    const savedTheme = loadTheme();
    applyTheme(savedTheme);
    
    loadTransactions();
    loadBudget();
    
    // Process recurring transactions
    const hasNewTransactions = processRecurringTransactions();
    
    updateDashboard();
    updateChart();
    renderTransactionList();
    updateBudgetProgress();
    
    if (hasNewTransactions) {
        // Show a subtle notification if new transactions were added
        console.log('Recurring transactions have been added!');
    }
    
    const form = document.getElementById('transaction-form');
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const description = document.getElementById('description').value.trim();
        const amount = document.getElementById('amount').value;
        const category = document.getElementById('category').value;
        const isRecurring = document.getElementById('recurring').checked;
        
        if (description && amount && category) {
            addTransaction(description, amount, category, isRecurring);
            form.reset();
        }
    });
    
    const setBudgetBtn = document.getElementById('set-budget-btn');
    setBudgetBtn.addEventListener('click', () => {
        const budgetInput = document.getElementById('budget-input');
        const budgetValue = parseFloat(budgetInput.value);
        
        if (!isNaN(budgetValue) && budgetValue > 0) {
            saveBudget(budgetValue);
            updateBudgetProgress();
        }
    });
    
    const searchInput = document.getElementById('search-input');
    searchInput.addEventListener('input', () => {
        renderTransactionList();
    });
    
    const categoryFilter = document.getElementById('category-filter');
    categoryFilter.addEventListener('change', () => {
        renderTransactionList();
    });
    
    const exportBtn = document.getElementById('export-btn');
    exportBtn.addEventListener('click', exportToCSV);
    
    const themeToggleBtn = document.getElementById('theme-toggle');
    themeToggleBtn.addEventListener('click', () => {
        toggleTheme();
        updateChart();
    });
}

document.addEventListener('DOMContentLoaded', init);
