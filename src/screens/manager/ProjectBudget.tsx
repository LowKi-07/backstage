import React, { useState, useSyncExternalStore } from 'react';
import { Image, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { categoryIcon } from '../../components/rows';
import { planStyles } from '../../components/projectPlan';
import { Icon } from '../../components/icons';
import { Text, TextInput } from '../../components/Text';
import { Button, Screen } from '../../components/ui';
import { PROJECTS } from '../../data/projects';
import { useNav } from '../../navigation/Nav';
import { useStore } from '../../store/Store';
import { colors, font, radius, space } from '../../theme';
import { CATEGORIES } from '../../types';
import { formatINR } from '../../utils/format';

type Period = 'monthly' | 'yearly';

/* ---------- Saved budgets (kept in memory for the demo) ---------- */

interface SavedBudget {
  projectId: string;
  period: Period;
  label: string;
  limit: number;
  categories: string[];
  limits: Record<string, number>;
}

let saved: SavedBudget[] = [];
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => (listeners.add(fn), () => listeners.delete(fn));
function saveBudget(b: SavedBudget) {
  saved = [b, ...saved.filter((x) => !(x.projectId === b.projectId && x.period === b.period && x.label === b.label))];
  listeners.forEach((fn) => fn());
}
const useSaved = () => useSyncExternalStore(subscribe, () => saved, () => saved);

/* ---------- Demo figures ---------- */

const ACTIVE = {
  monthly: { title: 'December 2026', limit: 1200000, spent: 486500, rest: 'December', days: 25, upTitle: 'January 2027', upLimit: 1500000 },
  yearly: { title: '2026', limit: 15000000, spent: 9934350, rest: '2026', days: 25, upTitle: '2027', upLimit: 25000000 },
};

// What the project spent per category in the last full period: a guide for each limit.
const LAST_SPEND: Record<Period, Record<string, number>> = {
  monthly: { Fuel: 124000, Transport: 88500, 'Food & Catering': 146200, 'Equipment Rental': 45000, 'Props & Materials': 62300, 'Labour / Daily Wages': 20500 },
  yearly: { Fuel: 1840000, Transport: 1265000, 'Food & Catering': 2130350, 'Equipment Rental': 2240000, 'Props & Materials': 1420000, 'Labour / Daily Wages': 619000, 'Location Fees': 420000 },
};

const PERIOD_OPTIONS: Record<Period, string[]> = { monthly: ['February 2027', 'March 2027', 'April 2027'], yearly: ['2027', '2028'] };

const ALL = [...CATEGORIES] as string[];
const digits = (v: string, max = 11) => v.replace(/\D/g, '').slice(0, max);
const noOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

/* ---------- Budget tab on the manager's Projects screen ---------- */

export function BudgetTab({ projectId }: { projectId: string }) {
  const nav = useNav();
  const all = useSaved();
  const [period, setPeriod] = useState<Period>('monthly');
  const b = ACTIVE[period];
  const pct = Math.min(1, b.spent / b.limit);
  const theta = Math.PI * (1 - pct);
  const kx = 150 + 120 * Math.cos(theta);
  const ky = 150 - 120 * Math.sin(theta);
  const upcoming = all.filter((s) => s.projectId === projectId && s.period === period);

  return (
    <View style={{ gap: 20 }}>
      <View style={s.headRow}>
        <Text style={planStyles.section}>Budgets</Text>
        <Pressable onPress={() => nav.push({ name: 'addBudget', projectId })} style={({ pressed }) => [s.addBtn, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityLabel="Add budget">
          <Icon name="plus" size={15} strokeWidth={2.2} />
          <Text style={s.addBtnText}>Add budget</Text>
        </Pressable>
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="tablist">
        {(['monthly', 'yearly'] as const).map((k) => {
          const on = k === period;
          return (
            <Pressable key={k} onPress={() => setPeriod(k)} style={[s.pill, on && s.pillOn]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
              <Text style={[s.pillText, on && { color: colors.onInk }]}>{k === 'monthly' ? 'Monthly' : 'Yearly'}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ gap: 10 }}>
        <Text style={s.eyebrow}>ACTIVE</Text>
        <View style={[planStyles.card, { paddingBottom: 16 }]}>
          <Text style={s.cardTitle}>{b.title}</Text>
          <View style={{ marginTop: 10 }}>
            <Svg viewBox="0 0 300 166" width="100%" style={{ aspectRatio: 300 / 166 }}>
              <Path d="M30 150 A120 120 0 0 1 270 150" fill="none" stroke="#EFEFEF" strokeWidth={18} strokeLinecap="round" />
              <Path d={`M30 150 A120 120 0 0 1 ${kx.toFixed(1)} ${ky.toFixed(1)}`} fill="none" stroke={colors.ink} strokeWidth={18} strokeLinecap="round" />
              <Circle cx={kx} cy={ky} r={12} fill={colors.ink} stroke="#FFFFFF" strokeWidth={4} />
            </Svg>
            <View style={s.gaugeLabel} pointerEvents="none">
              <Text style={s.eyebrowDark}>REMAINING</Text>
              <Text style={s.remaining}>{formatINR(b.limit - b.spent)}</Text>
            </View>
          </View>
          <View style={[s.headRow, { alignItems: 'flex-end', marginTop: 8 }]}>
            <View style={{ gap: 3 }}>
              <Text style={s.muted}>Spent · {Math.round(pct * 100)}% used</Text>
              <Text style={s.figure}>{formatINR(b.spent)}</Text>
            </View>
            <Pressable onPress={() => nav.push({ name: 'addBudget', projectId })} style={{ alignItems: 'flex-end', gap: 3 }} accessibilityRole="button" accessibilityLabel="Edit limit">
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <Text style={s.muted}>Limit</Text>
                <Icon name="pen" size={13} color={colors.inkMuted} strokeWidth={1.8} />
              </View>
              <Text style={s.figure}>{formatINR(b.limit)}</Text>
            </Pressable>
          </View>
          <View style={s.safeRow}>
            <Text style={s.safeText}>
              Safe to spend <Text style={{ fontFamily: font.bold, color: colors.positive }}>{formatINR((b.limit - b.spent) / b.days)}/day</Text> for the rest of {b.rest}.
            </Text>
          </View>
        </View>
      </View>

      <View style={{ gap: 10 }}>
        <Text style={s.eyebrow}>UPCOMING</Text>
        {[...upcoming.map((u) => ({ key: u.label, title: u.label, limit: u.limit })), { key: 'default', title: b.upTitle, limit: b.upLimit }]
          .filter((u, i, arr) => arr.findIndex((x) => x.title === u.title) === i)
          .map((u) => (
            <View key={u.key} style={[planStyles.card, { gap: 14 }]}>
              <View style={[s.headRow, { gap: 12 }]}>
                <View style={{ gap: 3 }}>
                  <Text style={s.figure}>{u.title}</Text>
                  <Text style={s.muted}>Budget {formatINR(u.limit)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 3 }}>
                  <Text style={s.figure}>{formatINR(u.limit)}</Text>
                  <Text style={s.muted}>Available</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: '#EDEDED' }} />
                <Text style={{ fontFamily: font.semibold, fontSize: 12, color: colors.positive }}>0% used</Text>
              </View>
            </View>
          ))}
      </View>
    </View>
  );
}

/* ---------- Add budget: step 1 amount & categories, step 2 category limits ---------- */

export function AddBudgetScreen({ projectId }: { projectId?: string }) {
  const nav = useNav();
  const { state } = useStore();
  const listing = PROJECTS.find((p) => p.id === (projectId ?? state.selectedProjectId)) ?? PROJECTS[0];
  const [step, setStep] = useState<1 | 2>(1);
  const [period, setPeriod] = useState<Period>('monthly');
  const [pi, setPi] = useState(0);
  const [pOpen, setPOpen] = useState(false);
  const [amount, setAmount] = useState('1500000');
  const [inc, setInc] = useState<string[]>(ALL);
  const [sheet, setSheet] = useState(false);
  const [draft, setDraft] = useState<string[]>(ALL);
  const [q, setQ] = useState('');
  const [limits, setLimits] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<'spent' | 'name'>('spent');
  const [err, setErr] = useState('');

  const plist = PERIOD_OPTIONS[period];
  const pLabel = plist[pi % plist.length];
  const ref = period === 'monthly' ? 'December' : '2026';
  const amt = Number(amount || 0);
  const spend = LAST_SPEND[period];
  const allocated = inc.reduce((sum, n) => sum + Number(limits[n] || 0), 0);
  const unalloc = amt - allocated;
  const rows = [...inc].sort(sort === 'spent' ? (a, b) => (spend[b] ?? 0) - (spend[a] ?? 0) || a.localeCompare(b) : (a, b) => a.localeCompare(b));

  const next = () => {
    if (!amt) return setErr('Enter the budget amount to continue.');
    if (!inc.length) return setErr('Pick at least one category.');
    setErr('');
    setPOpen(false);
    setStep(2);
  };
  const save = () => {
    if (unalloc < 0) return setErr(`Category limits add up to ${formatINR(allocated)}, more than the ${formatINR(amt)} budget. Lower a limit or raise the budget.`);
    const lim: Record<string, number> = {};
    inc.forEach((n) => limits[n] && (lim[n] = Number(limits[n])));
    saveBudget({ projectId: listing.id, period, label: pLabel, limit: amt, categories: inc, limits: lim });
    nav.pop();
  };
  const openSheet = () => (setDraft(inc), setQ(''), setSheet(true));
  const shown = ALL.filter((n) => !q.trim() || n.toLowerCase().includes(q.trim().toLowerCase()));
  const allOn = draft.length === ALL.length;

  const header = (
    <View style={s.topBar}>
      {step === 1 ? (
        <Pressable onPress={nav.pop} style={s.roundBtn} accessibilityRole="button" accessibilityLabel="Close">
          <Icon name="close" size={17} strokeWidth={2} />
        </Pressable>
      ) : (
        <Pressable onPress={() => (setStep(1), setErr(''))} style={s.roundBtn} accessibilityRole="button" accessibilityLabel="Back to budget amount">
          <Icon name="chevron-left" size={18} strokeWidth={2} />
        </Pressable>
      )}
      <Text style={s.topTitle}>Add budget</Text>
      <Text style={s.stepLabel}>{step} of 2</Text>
    </View>
  );

  return (
    <Screen
      scroll={false}
      footer={step === 1 ? <Button label="Next" onPress={next} /> : <Button label="Save budget" onPress={save} />}
    >
      {header}
      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {step === 1 ? (
          <>
            <View style={s.projectChip}>
              <Image source={listing.poster} style={{ width: 28, height: 28, borderRadius: 14 }} />
              <Text style={s.projectChipText}>{listing.name}</Text>
            </View>

            <View style={s.segTrack} accessibilityRole="tablist">
              {(['monthly', 'yearly'] as const).map((k) => {
                const on = k === period;
                return (
                  <Pressable key={k} onPress={() => (setPeriod(k), setPi(0), setPOpen(false))} style={[s.segItem, on && s.segOn]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
                    <Text style={[s.segText, on && { color: colors.ink }]}>{k === 'monthly' ? 'Monthly' : 'Yearly'}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={[planStyles.card, { gap: 10, zIndex: 5 }]}>
              <Text style={s.label}>Budget period</Text>
              <View>
                <Pressable onPress={() => setPOpen((o) => !o)} style={[s.dd, pOpen && { borderColor: colors.ink }]} accessibilityRole="button" accessibilityState={{ expanded: pOpen }} accessibilityLabel={`Budget period: ${pLabel}`}>
                  <Icon name="calendar" size={22} strokeWidth={1.6} />
                  <Text style={s.ddText}>{pLabel}</Text>
                  <Icon name={pOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.inkSoft} strokeWidth={2} />
                </Pressable>
                {pOpen ? (
                  <View style={s.menu} accessibilityRole="menu">
                    {plist.map((label, i) => {
                      const on = i === pi % plist.length;
                      return (
                        <Pressable key={label} onPress={() => (setPi(i), setPOpen(false))} style={({ pressed }) => [s.menuRow, on && { backgroundColor: '#F4F4F4' }, pressed && { opacity: 0.7 }]} accessibilityRole="menuitem" accessibilityState={{ selected: on }}>
                          <Text style={[s.menuText, on && { fontFamily: font.bold }]}>{label}</Text>
                          {on ? <Icon name="check" size={18} strokeWidth={2.2} /> : null}
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            </View>

            <View style={[planStyles.card, { gap: 10 }]}>
              <Text style={s.cardHead}>What’s your total budget limit?</Text>
              <View style={[s.amountBox, err && !amt && { borderColor: colors.negative }]}>
                <Text style={s.rupeeBig}>₹</Text>
                <TextInput value={amount} onChangeText={(v) => (setAmount(digits(v)), setErr(''))} keyboardType="number-pad" placeholder="0" style={[s.amountInput, noOutline]} accessibilityLabel="Total budget limit" />
              </View>
              <Text style={s.muted}>{amt ? `${formatINR(amt)} for ${pLabel}` : `Type the most ${listing.name} can spend in ${pLabel}.`}</Text>
            </View>

            <View style={[planStyles.card, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={s.cardHead}>Categories included</Text>
                <Text style={s.muted}>{inc.length === ALL.length ? `All ${ALL.length} categories included` : `${inc.length} of ${ALL.length} categories included`}</Text>
              </View>
              <Pressable onPress={openSheet} style={s.outlineBtn} accessibilityRole="button" accessibilityLabel="Edit categories">
                <Text style={s.outlineBtnText}>Edit</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <View style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                <Text style={s.stepTitle}>Category limits</Text>
                <Text style={s.muted}>Optional</Text>
              </View>
              <Text style={[s.muted, { fontSize: 13.5, lineHeight: 19 }]}>Cap any category for {pLabel}. Leave the rest with no limit.</Text>
            </View>

            <View style={[planStyles.card, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={s.muted}>Overall budget</Text>
                <Text style={s.big}>{formatINR(amt)}</Text>
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={s.muted}>Unallocated</Text>
                <Text style={[s.big, unalloc < 0 && { color: colors.negative }]}>{formatINR(unalloc)}</Text>
              </View>
              <Pressable onPress={() => (setStep(1), setErr(''))} style={s.iconBtn} accessibilityRole="button" accessibilityLabel="Edit budget amount">
                <Icon name="pen" size={18} strokeWidth={1.8} />
              </Pressable>
            </View>

            <View style={s.headRow}>
              <Text style={[s.muted, { fontSize: 13.5 }]}>
                {inc.length} {inc.length === 1 ? 'category' : 'categories'} included
              </Text>
              <Pressable onPress={() => setSort((x) => (x === 'spent' ? 'name' : 'spent'))} style={s.sortBtn} accessibilityRole="button" accessibilityLabel={`Sort by ${sort === 'spent' ? 'most spent' : 'A to Z'}. Change`}>
                <Icon name="layers" size={14} strokeWidth={2} />
                <Text style={s.sortText}>{sort === 'spent' ? 'Most spent' : 'A to Z'}</Text>
              </Pressable>
            </View>

            {rows.map((n) => {
              const sp = spend[n] ?? 0;
              return (
                <View key={n} style={[planStyles.card, { padding: 0 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingLeft: 16, paddingRight: 14 }}>
                    <View style={s.catIcon}>
                      <Icon name={categoryIcon[n] ?? 'receipt'} size={20} />
                    </View>
                    <Text style={s.catName} numberOfLines={2}>
                      {n}
                    </Text>
                    <View style={s.limitBox}>
                      <Text style={[s.rupee, { color: limits[n] ? colors.ink : colors.inkMuted }]}>₹</Text>
                      <TextInput value={limits[n] ?? ''} onChangeText={(v) => (setLimits((l) => ({ ...l, [n]: digits(v, 10) })), setErr(''))} keyboardType="number-pad" placeholder="No limit" style={[s.limitInput, noOutline]} accessibilityLabel={`${n} limit`} />
                    </View>
                  </View>
                  <View style={s.noteRow}>
                    <Icon name="sparkles" size={16} color={colors.inkSoft} />
                    <Text style={s.muted}>{sp ? `You spent ${formatINR(sp)} on this in ${ref}.` : `No spending on this in ${ref}.`}</Text>
                  </View>
                </View>
              );
            })}
          </>
        )}
        {err ? (
          <Text style={s.err} accessibilityRole="alert">
            {err}
          </Text>
        ) : null}
      </ScrollView>

      <Modal visible={sheet} transparent animationType="slide" onRequestClose={() => setSheet(false)}>
        <View style={s.sheetWrap}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSheet(false)} accessibilityLabel="Close" />
          <View style={s.sheet} accessibilityViewIsModal>
            <View style={s.handle} />
            <View style={s.headRow}>
              <Text style={s.stepTitle}>Categories included</Text>
              <Pressable onPress={() => setSheet(false)} style={s.roundBtn} accessibilityRole="button" accessibilityLabel="Close">
                <Icon name="close" size={17} strokeWidth={2} />
              </Pressable>
            </View>
            <View style={s.search}>
              <Icon name="search" size={18} color={colors.inkSoft} strokeWidth={1.8} />
              <TextInput value={q} onChangeText={setQ} placeholder="Search categories" style={[{ flex: 1, fontFamily: font.regular, fontSize: 14.5, color: colors.ink }, noOutline]} accessibilityLabel="Search categories" />
            </View>
            <View style={s.headRow}>
              <Text style={[s.muted, { fontSize: 13.5 }]}>
                {draft.length} of {ALL.length} included
              </Text>
              <Pressable onPress={() => setDraft(allOn ? [] : ALL)} style={s.sortBtn} accessibilityRole="button">
                <Text style={s.sortText}>{allOn ? 'Clear all' : 'Select all'}</Text>
              </Pressable>
            </View>
            <ScrollView style={{ flexGrow: 0, maxHeight: 420 }} contentContainerStyle={{ gap: 2 }} showsVerticalScrollIndicator={false}>
              {shown.map((n) => {
                const on = draft.includes(n);
                return (
                  <Pressable
                    key={n}
                    onPress={() => setDraft(on ? draft.filter((x) => x !== n) : ALL.filter((x) => draft.includes(x) || x === n))}
                    style={({ pressed }) => [s.checkRow, pressed && { opacity: 0.7 }]}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                  >
                    <View style={s.catIcon}>
                      <Icon name={categoryIcon[n] ?? 'receipt'} size={20} />
                    </View>
                    <Text style={[s.catName, { fontFamily: font.medium }]}>{n}</Text>
                    <View style={[s.box, on && s.boxOn]}>{on ? <Icon name="check" size={14} color="#FFFFFF" strokeWidth={3} /> : null}</View>
                  </Pressable>
                );
              })}
              {shown.length === 0 ? <Text style={[s.muted, { padding: 12 }]}>No category matches “{q}”.</Text> : null}
            </ScrollView>
            <Button label="Apply categories" onPress={() => (setInc(draft), setSheet(false), setErr(''))} />
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const s = StyleSheet.create({
  headRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1.5, borderColor: '#E8E8E8', backgroundColor: colors.surface },
  addBtnText: { fontFamily: font.semibold, fontSize: 13, color: colors.ink },
  pill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: '#E8E8E8', backgroundColor: colors.surface },
  pillOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  pillText: { fontFamily: font.semibold, fontSize: 12.5, color: colors.inkSoft },
  eyebrow: { paddingHorizontal: 4, fontFamily: font.semibold, fontSize: 11, letterSpacing: 1.6, color: '#9B9B9B' },
  eyebrowDark: { fontFamily: font.semibold, fontSize: 11, letterSpacing: 1.8, color: '#7A7A7A' },
  cardTitle: { fontFamily: font.display, fontSize: 18, letterSpacing: -0.4, color: colors.ink },
  gaugeLabel: { position: 'absolute', left: 0, right: 0, bottom: 14, alignItems: 'center', gap: 4 },
  remaining: { fontFamily: font.display, fontSize: 30, letterSpacing: -1.2, color: colors.ink },
  muted: { fontFamily: font.regular, fontSize: 12.5, color: colors.inkMuted },
  figure: { fontFamily: font.display, fontSize: 16, color: colors.ink },
  safeRow: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: '#F0F0F0' },
  safeText: { textAlign: 'center', fontFamily: font.regular, fontSize: 13.5, lineHeight: 20, color: colors.inkSoft },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.xl, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  roundBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F2F2F2', alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontFamily: font.display, fontSize: 17, letterSpacing: -0.3, color: colors.ink },
  stepLabel: { minWidth: 40, textAlign: 'right', fontFamily: font.semibold, fontSize: 12.5, color: colors.inkMuted },
  body: { paddingHorizontal: space.xl, paddingTop: 18, paddingBottom: 24, gap: 16 },
  projectChip: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 4, paddingRight: 12, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: '#E8E8E8' },
  projectChipText: { fontFamily: font.semibold, fontSize: 13, color: colors.inkSoft },
  segTrack: { flexDirection: 'row', padding: 4, borderRadius: radius.pill, backgroundColor: '#EFEFEF' },
  segItem: { flex: 1, alignItems: 'center', paddingVertical: 13, borderRadius: radius.pill },
  segOn: { backgroundColor: colors.surface, boxShadow: '0 2px 6px rgba(0,0,0,0.10)' },
  segText: { fontFamily: font.semibold, fontSize: 14, color: colors.inkSoft },
  label: { fontFamily: font.semibold, fontSize: 13, color: colors.inkSoft },
  dd: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: '#E8E8E8' },
  ddText: { flex: 1, fontFamily: font.semibold, fontSize: 15.5, color: colors.ink },
  menu: { position: 'absolute', left: 0, right: 0, top: 58, padding: 6, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: '#EDEDED', boxShadow: '0 10px 28px rgba(0,0,0,0.14)', zIndex: 10 },
  menuRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, paddingVertical: 12, borderRadius: 10 },
  menuText: { fontFamily: font.medium, fontSize: 14.5, color: colors.ink },
  cardHead: { fontFamily: font.bold, fontSize: 15.5, color: colors.ink },
  amountBox: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 16, borderWidth: 1, borderColor: '#E8E8E8' },
  rupeeBig: { fontFamily: font.display, fontSize: 22, color: colors.ink },
  amountInput: { flex: 1, minWidth: 0, fontFamily: font.display, fontSize: 24, letterSpacing: -0.6, color: colors.ink, padding: 0 },
  outlineBtn: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 16, borderRadius: radius.pill, borderWidth: 1, borderColor: '#E8E8E8' },
  outlineBtnText: { fontFamily: font.bold, fontSize: 13.5, color: colors.ink },
  stepTitle: { fontFamily: font.display, fontSize: 20, letterSpacing: -0.4, color: colors.ink },
  big: { fontFamily: font.display, fontSize: 18, letterSpacing: -0.4, color: colors.ink },
  iconBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: '#E8E8E8', alignItems: 'center', justifyContent: 'center' },
  sortBtn: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: '#E8E8E8' },
  sortText: { fontFamily: font.bold, fontSize: 12.5, color: colors.ink },
  catIcon: { width: 44, height: 44, borderRadius: 15, backgroundColor: '#F7F7F7', alignItems: 'center', justifyContent: 'center' },
  catName: { flex: 1, minWidth: 0, fontFamily: font.semibold, fontSize: 15, color: colors.ink },
  limitBox: { width: 132, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, borderWidth: 1, borderColor: '#E8E8E8' },
  rupee: { fontFamily: font.bold, fontSize: 14 },
  limitInput: { flex: 1, minWidth: 0, fontFamily: font.bold, fontSize: 14, color: colors.ink, padding: 0 },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: '#F0F0F0' },
  err: { fontFamily: font.semibold, fontSize: 13, lineHeight: 18, color: colors.negative },
  sheetWrap: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: space.xl, paddingTop: 10, paddingBottom: 32, gap: 14, },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#E2E2E2' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 16, backgroundColor: '#F2F2F2' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 9, paddingHorizontal: 4, borderRadius: 16 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: '#CFCFCF', alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.ink, borderColor: colors.ink },
});
