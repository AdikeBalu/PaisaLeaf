import type {
  AppData,
  Category,
  MonthlyBudget,
  PaymentMethod,
  Transaction,
  UserProfile,
} from '../types'
import { daysInMonth, monthKeyOf, monthsBack, pad2, todayISO } from './date'

export const CURRENT_SCHEMA_VERSION = 2

export const DEFAULT_PROFILE: UserProfile = {
  name: '',
  avatar: '',
  currency: 'INR',
  dateFormat: 'd-mmm-yyyy',
  defaultMonthlyBudget: 0,
  monthStartDay: 1,
}

export const CATEGORY_COLORS = [
  '#2F7D5B',
  '#C56B5A',
  '#7C9CB0',
  '#B58B5A',
  '#8A7BB8',
  '#5FA8A0',
  '#C98D9B',
  '#6E8B6B',
  '#D29A5B',
  '#8C9A8F',
]

const EXPENSE_CATEGORIES: Category[] = [
  { id: 'exp-food', name: 'Food', icon: 'food', color: '#2F7D5B' },
  { id: 'exp-transport', name: 'Transport', icon: 'car', color: '#7C9CB0' },
  { id: 'exp-housing', name: 'Housing', icon: 'home', color: '#B58B5A' },
  { id: 'exp-shopping', name: 'Shopping', icon: 'bag', color: '#C56B5A' },
  { id: 'exp-bills', name: 'Bills', icon: 'receipt', color: '#8A7BB8' },
  { id: 'exp-health', name: 'Health', icon: 'heart', color: '#5FA8A0' },
  { id: 'exp-lifestyle', name: 'Lifestyle', icon: 'film', color: '#D29A5B' },
  { id: 'exp-financial', name: 'Financial', icon: 'bank', color: '#6E8B6B' },
  { id: 'exp-personal', name: 'Personal', icon: 'user', color: '#C98D9B' },
]

const INCOME_CATEGORIES: Category[] = [
  { id: 'inc-salary', name: 'Salary', icon: 'briefcase', color: '#2F7D5B' },
  { id: 'inc-freelance', name: 'Freelance', icon: 'laptop', color: '#7C9CB0' },
  { id: 'inc-business', name: 'Business', icon: 'store', color: '#B58B5A' },
  { id: 'inc-interest', name: 'Interest', icon: 'percent', color: '#8A7BB8' },
  { id: 'inc-investments', name: 'Investments', icon: 'trend', color: '#5FA8A0' },
  { id: 'inc-gifts', name: 'Gifts', icon: 'gift', color: '#C98D9B' },
  { id: 'inc-other', name: 'Other income', icon: 'coins', color: '#8C9A8F' },
]

const PAYMENT_METHODS: PaymentMethod[] = [
  { id: 'pm-cash', name: 'Cash', icon: 'cash' },
  { id: 'pm-upi', name: 'UPI', icon: 'upi' },
  { id: 'pm-credit', name: 'Credit Card', icon: 'card' },
  { id: 'pm-debit', name: 'Debit Card', icon: 'card' },
  { id: 'pm-bank', name: 'Bank Transfer', icon: 'bank' },
]

const SAMPLE_BUDGET: MonthlyBudget = {
  overall: 60000,
  categories: {
    'exp-food': 10000,
    'exp-transport': 4000,
    'exp-housing': 26000,
    'exp-shopping': 4000,
    'exp-bills': 3000,
    'exp-health': 2000,
    'exp-lifestyle': 3000,
    'exp-financial': 10000,
    'exp-personal': 2000,
  },
  sample: true,
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

export function defaultExpenseCategories(): Category[] {
  return clone(EXPENSE_CATEGORIES)
}

export function defaultIncomeCategories(): Category[] {
  return clone(INCOME_CATEGORIES)
}

export function defaultPaymentMethods(): PaymentMethod[] {
  return clone(PAYMENT_METHODS)
}

export function createEmptyData(): AppData {
  return {
    version: CURRENT_SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    transactions: [],
    expenseCategories: defaultExpenseCategories(),
    incomeCategories: defaultIncomeCategories(),
    paymentMethods: defaultPaymentMethods(),
    budgets: {},
    settings: { theme: 'light' },
    profile: clone(DEFAULT_PROFILE),
    backup: {},
  }
}

/* ------------------------------------------------------------------ */
/* Sample data                                                         */
/* ------------------------------------------------------------------ */

function makeRng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a += 0x6d2b79f5
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function randomInt(rng: () => number, min: number, max: number): number {
  return Math.round(min + rng() * (max - min))
}

function pick<T>(rng: () => number, items: T[]): T {
  return items[Math.floor(rng() * items.length)]
}

function buildSampleTransactions(): Transaction[] {
  const transactions: Transaction[] = []
  const today = new Date()
  const todayDate = today.getDate()
  const currentMonth = monthKeyOf(todayISO())
  const keys = monthsBack(currentMonth, 6)
  let counter = 0

  keys.forEach((monthKey, monthIndex) => {
    const rng = makeRng(9147 + monthIndex * 613 + Number(monthKey.replace('-', '')))
    const dim = daysInMonth(monthKey)
    const isCurrent = monthKey === currentMonth

    const add = (
      day: number,
      type: 'income' | 'expense',
      name: string,
      amount: number,
      categoryId: string,
      paymentMethodId: string,
      notes = '',
    ) => {
      const clampedDay = Math.min(day, dim)
      if (isCurrent && clampedDay > todayDate) return
      const date = `${monthKey}-${pad2(clampedDay)}`
      const createdAt = new Date(`${date}T10:${pad2(counter % 60)}:00`).toISOString()
      transactions.push({
        id: `sample-${monthKey}-${counter++}`,
        type,
        name,
        date,
        amount,
        categoryId,
        paymentMethodId,
        notes,
        createdAt,
        updatedAt: createdAt,
        sample: true,
      })
    }

    // Recurring income
    add(1, 'income', 'Monthly salary', 92000, 'inc-salary', 'pm-bank', 'Credited to HDFC savings')
    if (monthIndex % 2 === 1) {
      add(
        21,
        'income',
        pick(rng, ['Freelance project', 'Design retainer', 'Website copy project']),
        randomInt(rng, 12000, 22000),
        'inc-freelance',
        'pm-bank',
        pick(rng, ['Studio Kite', 'Bloom & Co.', 'Northline Labs']),
      )
    }
    if (monthIndex % 3 === 1) {
      add(26, 'income', 'Savings account interest', randomInt(rng, 420, 560), 'inc-interest', 'pm-bank')
    }

    // Recurring expenses
    add(3, 'expense', 'House rent', 24000, 'exp-housing', 'pm-bank')
    add(5, 'expense', 'Car loan EMI', 8450, 'exp-financial', 'pm-bank')
    add(7, 'expense', 'Airtel Xstream Fiber', 999, 'exp-bills', 'pm-credit')
    add(9, 'expense', 'Jio mobile recharge', 599, 'exp-bills', 'pm-upi')
    add(12, 'expense', 'BESCOM electricity', randomInt(rng, 1450, 2250), 'exp-housing', 'pm-upi')
    add(14, 'expense', 'Indane gas cylinder', 950, 'exp-housing', 'pm-upi')
    add(15, 'expense', 'Netflix + Spotify', 649, 'exp-bills', 'pm-credit')
    if (monthIndex % 3 === 2) {
      add(18, 'expense', 'Health insurance premium', 1240, 'exp-financial', 'pm-bank')
    }

    // Food
    add(4, 'expense', 'BigBasket order', randomInt(rng, 1900, 3100), 'exp-food', 'pm-upi', 'Monthly staples')
    add(11, 'expense', 'Local kirana', randomInt(rng, 620, 1250), 'exp-food', 'pm-cash')
    add(18, 'expense', 'More Supermarket', randomInt(rng, 900, 1700), 'exp-food', 'pm-upi')
    add(25, 'expense', 'BigBasket top-up', randomInt(rng, 700, 1450), 'exp-food', 'pm-upi')
    add(6, 'expense', pick(rng, ['Swiggy order', 'Zomato order']), randomInt(rng, 280, 680), 'exp-food', 'pm-upi')
    add(13, 'expense', pick(rng, ['Zomato order', 'Swiggy order']), randomInt(rng, 260, 620), 'exp-food', 'pm-upi')
    add(20, 'expense', 'Swiggy order', randomInt(rng, 320, 720), 'exp-food', 'pm-upi')
    add(8, 'expense', pick(rng, ['Dinner at Ollie’s', 'Lunch at Rameshwaram Cafe', 'Dinner at Truffles']), randomInt(rng, 850, 1600), 'exp-food', 'pm-credit')
    add(3, 'expense', 'Third Wave Coffee', randomInt(rng, 240, 420), 'exp-food', 'pm-upi')
    add(22, 'expense', 'Filter coffee run', randomInt(rng, 120, 260), 'exp-food', 'pm-cash')

    // Transport
    add(6, 'expense', 'Petrol', randomInt(rng, 2300, 2900), 'exp-transport', 'pm-credit')
    add(10, 'expense', 'Namma Metro recharge', randomInt(rng, 120, 280), 'exp-transport', 'pm-upi')
    add(17, 'expense', 'Auto ride', randomInt(rng, 150, 320), 'exp-transport', 'pm-cash')
    add(23, 'expense', 'Uber cab', randomInt(rng, 240, 480), 'exp-transport', 'pm-upi')

    // Shopping
    add(11, 'expense', 'Myntra order', randomInt(rng, 1300, 3200), 'exp-shopping', 'pm-credit')
    add(23, 'expense', 'Amazon household', randomInt(rng, 520, 1700), 'exp-shopping', 'pm-credit')
    if (monthIndex % 3 === 0) {
      add(27, 'expense', 'Nykaa order', randomInt(rng, 650, 1400), 'exp-shopping', 'pm-upi')
    }

    // Lifestyle
    add(16, 'expense', 'PVR movie night', randomInt(rng, 500, 800), 'exp-lifestyle', 'pm-credit', 'Tickets and popcorn')
    if (monthIndex === 2) {
      add(20, 'expense', 'Weekend trip — Coorg', 6500, 'exp-lifestyle', 'pm-credit', 'Homestay and travel')
    }

    // Health
    add(13, 'expense', 'Apollo Pharmacy', randomInt(rng, 240, 780), 'exp-health', 'pm-upi')
    if (monthIndex % 2 === 0) {
      add(24, 'expense', 'Doctor consultation', 500, 'exp-health', 'pm-cash')
    }

    // Personal
    add(18, 'expense', 'Bookstore', randomInt(rng, 399, 899), 'exp-personal', 'pm-upi')
    if (monthIndex === 4) {
      add(19, 'expense', 'Diwali gifts', 2500, 'exp-personal', 'pm-cash')
    }
  })

  return transactions
}

export function createInitialData(): AppData {
  const data = createEmptyData()
  data.transactions = buildSampleTransactions()
  data.budgets = Object.fromEntries(
    monthsBack(monthKeyOf(todayISO()), 6).map((key) => [key, clone(SAMPLE_BUDGET)]),
  )
  return data
}

export function clearSampleData(data: AppData): AppData {
  const budgets = Object.fromEntries(
    Object.entries(data.budgets).filter(([, budget]) => !budget.sample),
  )
  return {
    ...data,
    transactions: data.transactions.filter((tx) => !tx.sample),
    budgets,
  }
}

export function countSampleData(data: AppData): { transactions: number; budgets: number } {
  return {
    transactions: data.transactions.filter((tx) => tx.sample).length,
    budgets: Object.values(data.budgets).filter((budget) => budget.sample).length,
  }
}
