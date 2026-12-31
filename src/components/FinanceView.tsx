import React, {useMemo, useState} from 'react';
import {Check, Plus, Trash2} from 'lucide-react';
import {
  AppDataState,
  AssetCategory,
  AssetRecord,
  FinanceTransaction,
  FinanceTxType,
  FinancialGoal,
  WorkSkillLog,
} from '../types';
import {formatUZS, genId, todayISO} from '../lib/utils';
import {copy} from '../lib/i18n';
import {
  Card,
  EmptyState,
  GlassPageHeader,
  GlassStatTile,
  GlassTabBar,
  Sheet,
  inputCls,
  labelCls,
  primaryBtnCls,
  secondaryBtnCls,
} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

const CURRENCIES = ['UZS', 'USD', 'EUR', 'RUB'];

function formatMoney(amount: number, currency = 'UZS'): string {
  if (currency === 'UZS') return formatUZS(amount);
  return `${Math.round(amount).toLocaleString('en-US')} ${currency}`;
}

export const FinanceView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const today = todayISO();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [tab, setTab] = useState<'tx' | 'assets' | 'goals' | 'skills'>('tx');

  const [txSheet, setTxSheet] = useState(false);
  const [assetSheet, setAssetSheet] = useState(false);
  const [goalSheet, setGoalSheet] = useState(false);
  const [skillSheet, setSkillSheet] = useState(false);

  const [txType, setTxType] = useState<FinanceTxType>('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txCurrency, setTxCurrency] = useState('UZS');
  const [txCategory, setTxCategory] = useState('');
  const [txDesc, setTxDesc] = useState('');
  const [txDate, setTxDate] = useState(today);
  const [txGoalId, setTxGoalId] = useState('');

  const [aName, setAName] = useState('');
  const [aCat, setACat] = useState<AssetCategory>('cash');
  const [aValue, setAValue] = useState('');
  const [aCurrency, setACurrency] = useState('UZS');
  const [aNotes, setANotes] = useState('');

  const [gTitle, setGTitle] = useState('');
  const [gTarget, setGTarget] = useState('');
  const [gCurrent, setGCurrent] = useState('0');
  const [gCurrency, setGCurrency] = useState('UZS');
  const [gPurpose, setGPurpose] = useState('');
  const [gDeadline, setGDeadline] = useState('');

  const [sKind, setSKind] = useState<'skill' | 'project' | 'work_hours'>('skill');
  const [sTitle, setSTitle] = useState('');
  const [sHours, setSHours] = useState('1');
  const [sNotes, setSNotes] = useState('');

  const monthTx = useMemo(
    () => state.transactions.filter((x) => x.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date)),
    [state.transactions, month],
  );

  // Separate totals by currency — never invent offline conversion rates!
  const summaryUZS = useMemo(() => {
    const uzsTx = monthTx.filter((x) => (x.currency ?? 'UZS') === 'UZS');
    const income = uzsTx.filter((x) => x.type === 'income').reduce((s, x) => s + x.amount, 0);
    const expense = uzsTx.filter((x) => x.type === 'expense').reduce((s, x) => s + x.amount, 0);
    const saving = uzsTx.filter((x) => x.type === 'saving').reduce((s, x) => s + x.amount, 0);
    const withdrawal = uzsTx.filter((x) => x.type === 'withdrawal').reduce((s, x) => s + x.amount, 0);
    const totalAssetsUZS = state.assets.filter((a) => a.currency === 'UZS').reduce((s, a) => s + a.estimatedValue, 0);
    const totalGoalSavedUZS = state.financialGoals.filter((g) => (g.currency ?? 'UZS') === 'UZS').reduce((s, g) => s + g.currentAmount, 0);
    return {income, expense, saving, withdrawal, totalAssetsUZS, totalGoalSavedUZS};
  }, [monthTx, state.assets, state.financialGoals]);

  const otherCurrencyAssets = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of state.assets) {
      if (a.currency === 'UZS') continue;
      m.set(a.currency, (m.get(a.currency) ?? 0) + a.estimatedValue);
    }
    return Array.from(m.entries());
  }, [state.assets]);

  const totalWorkHoursMonth = useMemo(
    () => state.workSkillLogs.filter((w) => w.date.startsWith(month)).reduce((s, w) => s + w.hours, 0),
    [state.workSkillLogs, month],
  );

  const saveTx = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(txAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    const rounded = Math.round(amount);
    const item: FinanceTransaction = {
      id: genId('tx'),
      date: txDate,
      type: txType,
      amount: rounded,
      currency: txCurrency,
      category: txCategory.trim() || typeText(txType),
      description: txDesc.trim(),
      savingsGoalId: txGoalId || undefined,
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({
      ...prev,
      transactions: [item, ...prev.transactions],
      financialGoals:
        txGoalId && (txType === 'saving' || txType === 'withdrawal')
          ? prev.financialGoals.map((g) =>
              g.id === txGoalId && (g.currency ?? 'UZS') === txCurrency
                ? {
                    ...g,
                    currentAmount: Math.max(0, g.currentAmount + (txType === 'saving' ? rounded : -rounded)),
                  }
                : g,
            )
          : prev.financialGoals,
    }));
    setTxAmount('');
    setTxCategory('');
    setTxDesc('');
    setTxGoalId('');
    setTxSheet(false);
  };

  const saveAsset = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(aValue);
    if (!aName.trim() || !Number.isFinite(val) || val < 0) return;
    const item: AssetRecord = {
      id: genId('ast'),
      name: aName.trim(),
      category: aCat,
      estimatedValue: Math.round(val),
      currency: aCurrency,
      recordedDate: today,
      notes: aNotes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({...prev, assets: [item, ...prev.assets]}));
    setAName('');
    setAValue('');
    setANotes('');
    setAssetSheet(false);
  };

  const saveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(gTarget);
    if (!gTitle.trim() || !Number.isFinite(target) || target <= 0) return;
    const item: FinancialGoal = {
      id: genId('fg'),
      title: gTitle.trim(),
      targetAmount: Math.round(target),
      currentAmount: Math.max(0, Math.round(Number(gCurrent) || 0)),
      currency: gCurrency,
      purpose: gPurpose.trim() || undefined,
      deadline: gDeadline || undefined,
      notes: '',
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({...prev, financialGoals: [...prev.financialGoals, item]}));
    setGTitle('');
    setGTarget('');
    setGCurrent('0');
    setGPurpose('');
    setGDeadline('');
    setGoalSheet(false);
  };

  const saveSkillLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sTitle.trim()) return;
    const item: WorkSkillLog = {
      id: genId('ws'),
      date: today,
      kind: sKind,
      title: sTitle.trim(),
      hours: Math.max(0, Number(sHours) || 0),
      completed: sKind === 'project',
      notes: sNotes.trim(),
    };
    onUpdate((prev) => ({...prev, workSkillLogs: [item, ...prev.workSkillLogs]}));
    setSTitle('');
    setSNotes('');
    setSkillSheet(false);
  };

  const typeText = (tp: FinanceTxType) => {
    if (tp === 'income') return lang === 'uz' ? 'Daromad' : 'Income';
    if (tp === 'expense') return lang === 'uz' ? 'Xarajat' : 'Expense';
    if (tp === 'withdrawal') return lang === 'uz' ? 'Yechib olish' : 'Withdrawal';
    return lang === 'uz' ? 'Jamgʻarma' : 'Saving';
  };

  const assetCatLabel = (c: AssetCategory) => {
    if (c === 'cash') return lang === 'uz' ? 'Naqd pul' : 'Cash';
    if (c === 'savings') return lang === 'uz' ? 'Jamgʻarma' : 'Savings';
    if (c === 'property') return lang === 'uz' ? 'Shaxsiy mulk' : 'Property';
    return lang === 'uz' ? 'Boshqa' : 'Other';
  };

  return (
    <div className="os-page">
      <GlassPageHeader
        eyebrow={
          lang === 'uz'
            ? 'Shaxsiy moliyangiz · Banklarga ulanmaydi · Valyuta kurslari taxmin qilinmaydi'
            : 'Personal privacy · No bank sync · No invented offline exchange rates'
        }
        title={lang === 'uz' ? 'Moliya, aktivlar va jamgʻarma' : 'Assets, Savings & Finance'}
        actions={<input type="month" className={`${inputCls} w-auto`} value={month} onChange={(e) => setMonth(e.target.value)} />}
      />

      {/* Financial Dashboard Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <GlassStatTile label={lang === 'uz' ? 'Oylik daromad' : 'Monthly income'} value={formatUZS(summaryUZS.income)} accent />
        <GlassStatTile label={lang === 'uz' ? 'Oylik xarajat' : 'Monthly expenses'} value={formatUZS(summaryUZS.expense)} />
        <GlassStatTile label={lang === 'uz' ? 'Jami jamgʻarma' : 'Recorded savings'} value={formatUZS(summaryUZS.totalGoalSavedUZS)} />
        <GlassStatTile
          label={lang === 'uz' ? 'Jami aktivlar (UZS)' : 'Total assets (UZS)'}
          value={formatUZS(summaryUZS.totalAssetsUZS)}
          sub={otherCurrencyAssets.length > 0 ? otherCurrencyAssets.map(([cur, val]) => formatMoney(val, cur)).join(' · ') : undefined}
        />
      </div>

      {/* Sub-tabs */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <GlassTabBar
          tabs={[
            {id: 'tx', label: lang === 'uz' ? 'Amaliyotlar' : 'Transactions'},
            {id: 'assets', label: lang === 'uz' ? 'Aktivlar' : 'Assets'},
            {id: 'goals', label: lang === 'uz' ? 'Jamgʻarma maqsad' : 'Savings Goals'},
            {id: 'skills', label: lang === 'uz' ? `Ish (${totalWorkHoursMonth.toFixed(1)}s)` : 'Work & Skills'},
          ]}
          activeId={tab}
          onChange={(id) => setTab(id as typeof tab)}
        />
        {tab === 'tx' && <button type="button" onClick={() => setTxSheet(true)} className={primaryBtnCls}><Plus className="w-4 h-4" />{lang === 'uz' ? 'Yozish' : 'Add entry'}</button>}
        {tab === 'assets' && <button type="button" onClick={() => setAssetSheet(true)} className={primaryBtnCls}><Plus className="w-4 h-4" />{lang === 'uz' ? 'Aktiv qoʻshish' : 'Add asset'}</button>}
        {tab === 'goals' && <button type="button" onClick={() => setGoalSheet(true)} className={primaryBtnCls}><Plus className="w-4 h-4" />{lang === 'uz' ? 'Maqsad qoʻshish' : 'Add goal'}</button>}
        {tab === 'skills' && <button type="button" onClick={() => setSkillSheet(true)} className={primaryBtnCls}><Plus className="w-4 h-4" />{lang === 'uz' ? 'Yozuv qoʻshish' : 'Log session'}</button>}
      </div>

      {tab === 'tx' && (
        <Card className="overflow-hidden">
          {monthTx.length === 0 ? (
            <EmptyState illustration="finance" title={lang === 'uz' ? 'Ushbu oyda yozuvlar yoʻq' : 'No transactions for this month'} />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.08]">
              {monthTx.map((x) => (
                <li key={x.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{x.description || x.category}</p>
                    <p className="text-xs text-slate-500 tabular-nums">{typeText(x.type)} · {x.category} · {x.date}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-sm font-semibold tabular-nums ${x.type === 'income' ? 'text-[var(--lg-accent)]' : x.type === 'expense' || x.type === 'withdrawal' ? 'text-red-700 dark:text-red-400' : 'text-slate-700 dark:text-slate-300'}`}>
                      {x.type === 'income' ? '+' : x.type === 'expense' || x.type === 'withdrawal' ? '-' : ''}{formatMoney(x.amount, x.currency ?? 'UZS')}
                    </span>
                    <button type="button" onClick={() => onUpdate((prev) => ({...prev, transactions: prev.transactions.filter((i) => i.id !== x.id)}))} aria-label={t.delete} className="min-w-[34px] min-h-[34px] flex items-center justify-center text-slate-400 hover:text-red-700 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'assets' && (
        <Card className="overflow-hidden">
          {state.assets.length === 0 ? (
            <EmptyState title={lang === 'uz' ? 'Aktivlar kiritilmagan' : 'No assets recorded yet'} description={lang === 'uz' ? 'Naqd pul, jamgʻarma va shaxsiy mulkingizni yozib boring.' : 'Track cash, savings, and personal property locally.'} />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.08]">
              {state.assets.map((a) => (
                <li key={a.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{a.name}</p>
                    <p className="text-xs text-slate-500 tabular-nums">{assetCatLabel(a.category)} · {a.recordedDate}{a.notes ? ` · ${a.notes}` : ''}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-semibold tabular-nums">{formatMoney(a.estimatedValue, a.currency)}</span>
                    <button type="button" onClick={() => onUpdate((prev) => ({...prev, assets: prev.assets.filter((x) => x.id !== a.id)}))} aria-label={t.delete} className="min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-400 hover:text-red-700 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'goals' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {state.financialGoals.length === 0 ? (
            <Card className="md:col-span-2"><EmptyState title={t.noData} /></Card>
          ) : (
            state.financialGoals.map((g) => {
              const cur = g.currency ?? 'UZS';
              const pct = Math.min(100, Math.round((g.currentAmount / Math.max(1, g.targetAmount)) * 100));
              return (
                <Card key={g.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{g.title}</h3>
                      <p className="text-xs text-slate-500 tabular-nums mt-0.5">{formatMoney(g.currentAmount, cur)} / {formatMoney(g.targetAmount, cur)} ({pct}%)</p>
                      {g.purpose && <p className="text-[11px] text-slate-400 mt-0.5">{g.purpose}</p>}
                    </div>
                    <button type="button" onClick={() => onUpdate((prev) => ({...prev, financialGoals: prev.financialGoals.filter((x) => x.id !== g.id)}))} aria-label={t.delete} className="min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-400 hover:text-red-700 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-white/5 overflow-hidden">
                    <div className="h-full rounded-full bg-[var(--lg-accent)]" style={{width: `${pct}%`}} />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          financialGoals: prev.financialGoals.map((x) => (x.id === g.id ? {...x, currentAmount: x.currentAmount + (cur === 'UZS' ? 100000 : 10)} : x)),
                        }))
                      }
                      className="min-h-[32px] px-3 rounded-lg text-xs border border-slate-200 dark:border-white/[0.09] tabular-nums cursor-pointer"
                    >
                      +{cur === 'UZS' ? '100 000 soʻm' : `10 ${cur}`}
                    </button>
                    {g.deadline && <span className="text-xs text-slate-400 tabular-nums">{g.deadline}</span>}
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      {tab === 'skills' && (
        <Card className="overflow-hidden">
          {state.workSkillLogs.length === 0 ? (
            <EmptyState title={t.noData} />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.08]">
              {state.workSkillLogs.map((w) => (
                <li key={w.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{w.title}</p>
                    <p className="text-xs text-slate-500 tabular-nums">{w.kind} · {w.hours} {t.hoursShort} · {w.date}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    {w.kind === 'project' && (
                      <button
                        type="button"
                        onClick={() => onUpdate((prev) => ({...prev, workSkillLogs: prev.workSkillLogs.map((x) => (x.id === w.id ? {...x, completed: !x.completed} : x))}))}
                        aria-label={w.completed ? (lang === 'uz' ? `${w.title} — bajarilmagan deb belgilash` : `Mark ${w.title} incomplete`) : (lang === 'uz' ? `${w.title} — bajarildi deb belgilash` : `Mark ${w.title} complete`)}
                        aria-pressed={Boolean(w.completed)}
                        className={`min-w-[32px] min-h-[32px] rounded-lg border flex items-center justify-center cursor-pointer ${w.completed ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]' : 'border-slate-300'}`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button type="button" onClick={() => onUpdate((prev) => ({...prev, workSkillLogs: prev.workSkillLogs.filter((x) => x.id !== w.id)}))} aria-label={t.delete} className="min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-400 hover:text-red-700 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {/* Sheets */}
      <Sheet open={txSheet} title={lang === 'uz' ? 'Moliyaviy yozuv' : 'Add Transaction'} onClose={() => setTxSheet(false)}>
        <form onSubmit={saveTx} className="space-y-3.5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(['income', 'expense', 'saving', 'withdrawal'] as FinanceTxType[]).map((tp) => (
              <button key={tp} type="button" onClick={() => setTxType(tp)} className={`min-h-[38px] rounded-xl text-xs font-medium border cursor-pointer ${txType === tp ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]' : 'border-slate-200 dark:border-white/[0.09]'}`}>
                {typeText(tp)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2"><label className={labelCls}>{lang === 'uz' ? 'Summa' : 'Amount'} *</label><input type="number" min={1} className={inputCls} value={txAmount} onChange={(e) => setTxAmount(e.target.value)} required /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Valyuta' : 'Currency'}</label><select className={inputCls} value={txCurrency} onChange={(e) => setTxCurrency(e.target.value)}>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
          </div>
          {(txType === 'saving' || txType === 'withdrawal') && state.financialGoals.length > 0 && (
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Jamgʻarma maqsadiga bogʻlash' : 'Link savings goal'}</label>
              <select className={inputCls} value={txGoalId} onChange={(e) => setTxGoalId(e.target.value)}><option value="">—</option>{state.financialGoals.map((g) => <option key={g.id} value={g.id}>{g.title} ({g.currency ?? 'UZS'})</option>)}</select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Sana' : 'Date'}</label><input type="date" className={inputCls} value={txDate} onChange={(e) => setTxDate(e.target.value)} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Kategoriya' : 'Category'}</label><input className={inputCls} value={txCategory} onChange={(e) => setTxCategory(e.target.value)} /></div>
          </div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Izoh' : 'Description'}</label><input className={inputCls} value={txDesc} onChange={(e) => setTxDesc(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setTxSheet(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>

      <Sheet open={assetSheet} title={lang === 'uz' ? 'Aktiv qoʻshish' : 'Add Asset'} onClose={() => setAssetSheet(false)}>
        <form onSubmit={saveAsset} className="space-y-3.5">
          <div><label className={labelCls}>{lang === 'uz' ? 'Aktiv nomi' : 'Asset name'} *</label><input className={inputCls} value={aName} onChange={(e) => setAName(e.target.value)} required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kategoriya' : 'Category'}</label>
              <select className={inputCls} value={aCat} onChange={(e) => setACat(e.target.value as AssetCategory)}>
                <option value="cash">{assetCatLabel('cash')}</option>
                <option value="savings">{assetCatLabel('savings')}</option>
                <option value="property">{assetCatLabel('property')}</option>
                <option value="other">{assetCatLabel('other')}</option>
              </select>
            </div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Valyuta' : 'Currency'}</label><select className={inputCls} value={aCurrency} onChange={(e) => setACurrency(e.target.value)}>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
          </div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Taxminiy qiymati' : 'Estimated value'} *</label><input type="number" min={0} className={inputCls} value={aValue} onChange={(e) => setAValue(e.target.value)} required /></div>
          <div><label className={labelCls}>{t.notes}</label><input className={inputCls} value={aNotes} onChange={(e) => setANotes(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setAssetSheet(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>

      <Sheet open={goalSheet} title={lang === 'uz' ? 'Jamgʻarma maqsadi' : 'Savings Goal'} onClose={() => setGoalSheet(false)}>
        <form onSubmit={saveGoal} className="space-y-3.5">
          <div><label className={labelCls}>{lang === 'uz' ? 'Maqsad nomi' : 'Title'} *</label><input className={inputCls} value={gTitle} onChange={(e) => setGTitle(e.target.value)} required /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Maqsad / Sabab' : 'Purpose'}</label><input className={inputCls} value={gPurpose} onChange={(e) => setGPurpose(e.target.value)} /></div>
          <div className="grid grid-cols-3 gap-2">
            <div><label className={labelCls}>{lang === 'uz' ? 'Nishon' : 'Target'} *</label><input type="number" min={1} className={inputCls} value={gTarget} onChange={(e) => setGTarget(e.target.value)} required /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Hozir' : 'Saved'}</label><input type="number" min={0} className={inputCls} value={gCurrent} onChange={(e) => setGCurrent(e.target.value)} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Valyuta' : 'Currency'}</label><select className={inputCls} value={gCurrency} onChange={(e) => setGCurrency(e.target.value)}>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
          </div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Muddat' : 'Deadline'}</label><input type="date" className={inputCls} value={gDeadline} onChange={(e) => setGDeadline(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setGoalSheet(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>

      <Sheet open={skillSheet} title={lang === 'uz' ? 'Ish / koʻnikma yozish' : 'Log Skill or Project'} onClose={() => setSkillSheet(false)}>
        <form onSubmit={saveSkillLog} className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {([{id: 'skill', uz: 'Koʻnikma', en: 'Skill'}, {id: 'project', uz: 'Loyiha', en: 'Project'}, {id: 'work_hours', uz: 'Ish soati', en: 'Work hrs'}] as const).map((k) => (
              <button key={k.id} type="button" onClick={() => setSKind(k.id)} className={`min-h-[38px] rounded-xl text-xs font-medium border cursor-pointer ${sKind === k.id ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]' : 'border-slate-200 dark:border-white/[0.09]'}`}>
                {lang === 'uz' ? k.uz : k.en}
              </button>
            ))}
          </div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Nomi' : 'Title'} *</label><input className={inputCls} value={sTitle} onChange={(e) => setSTitle(e.target.value)} required /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Soat' : 'Hours'}</label><input type="number" step="0.5" min={0} className={inputCls} value={sHours} onChange={(e) => setSHours(e.target.value)} /></div>
          <div><label className={labelCls}>{t.notes}</label><input className={inputCls} value={sNotes} onChange={(e) => setSNotes(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setSkillSheet(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>
    </div>
  );
};
