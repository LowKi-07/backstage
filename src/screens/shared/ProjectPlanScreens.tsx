import React, { useState } from 'react';
import { Image, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { planStyles, ProjectOverview, ProjectSwitcher, scheduleLine, STAGES, stageOf, TaskRow, Timeline } from '../../components/projectPlan';
import { Icon } from '../../components/icons';
import { Text, TextInput } from '../../components/Text';
import { Avatar, Button, EmptyState, Screen, Segmented } from '../../components/ui';
import { PAST_PROJECTS, PROJECT_SPEND, PROJECTS } from '../../data/projects';
import { useNav } from '../../navigation/Nav';
import { CrewTab } from '../manager/CrewDirectoryScreens';
import { BudgetTab } from '../manager/ProjectBudget';
import { managedDepartmentIds } from '../../store/selectors';
import { useStore } from '../../store/Store';
import { colors, font, radius, space } from '../../theme';
import { Task } from '../../types';
import { formatCompact, toISODate } from '../../utils/format';

const DAY = 86400000;
const DUE = [
  { label: 'Today', days: 0 },
  { label: 'Tomorrow', days: 1 },
  { label: 'In 3 days', days: 3 },
  { label: 'Next week', days: 7 },
];
const byDue = (a: Task, b: Task) => a.due.localeCompare(b.due);

function useProject() {
  const { state, chooseProject } = useStore();
  const listing = PROJECTS.find((p) => p.id === state.selectedProjectId) ?? PROJECTS[0];
  return { listing, select: chooseProject };
}

// Manager "Projects" tab: set the production stage, see the plan, and assign tasks to the crew.
export function ManagerProjectScreen() {
  const { state, currentUser, setStage, addTask, toggleTask } = useStore();
  const { listing, select } = useProject();
  const nav = useNav();
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [assignee, setAssignee] = useState<string | null>(null);
  const [due, setDue] = useState(1);
  const [show, setShow] = useState<'open' | 'done'>('open');
  const [flash, setFlash] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [menu, setMenu] = useState(false);
  const [view, setView] = useState<'tasks' | 'budget' | 'crew'>('tasks');
  const [adding, setAdding] = useState(false);
  if (!currentUser) return null;

  const deptIds = managedDepartmentIds(state, currentUser);
  const crew = state.users.filter((u) => u.role === 'crew' && u.departmentIds.some((d) => deptIds.includes(d)));
  const crewIds = crew.map((u) => u.id);
  const tasks = state.tasks.filter((t) => t.projectId === listing.id && (crewIds.includes(t.assigneeId) || t.assignedBy === currentUser.id)).sort(byDue);
  const open = tasks.filter((t) => t.status === 'todo');
  const done = tasks.filter((t) => t.status === 'done');
  const stage = stageOf(state, listing);
  const noOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

  const assign = () => {
    if (title.trim().length < 3) {
      setError(true);
      return setFlash('Type what the task is first.');
    }
    if (!assignee) {
      setError(true);
      return setFlash('Pick a crew member to assign it to.');
    }
    addTask({ projectId: listing.id, title: title.trim(), note: note.trim() || undefined, assigneeId: assignee, due: toISODate(new Date(Date.now() + due * DAY)) });
    setError(false);
    setFlash(`Assigned to ${crew.find((c) => c.id === assignee)?.name.split(' ')[0]}. It's in their Project tab.`);
    setTitle('');
    setNote('');
    setAssignee(null);
    setShow('open');
    setAdding(false);
  };

  return (
    <Screen>
      <View style={{ gap: 12 }}>
        <View style={styles.titleRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.pageTitle} accessibilityRole="header">
              Projects
            </Text>
            <Text style={styles.muted}>Status, timeline and tasks for your crew</Text>
          </View>
          <Pressable onPress={() => nav.push({ name: 'allProjects' })} style={styles.viewAll} accessibilityRole="link">
            <Text style={styles.viewAllText}>View all</Text>
          </Pressable>
        </View>
        <ProjectSwitcher selectedId={listing.id} onSelect={select} />
        <ProjectOverview listing={listing} />
      </View>

      <Segmented
        options={[
          { key: 'tasks', label: 'Tasks' },
          { key: 'budget', label: 'Budget' },
          { key: 'crew', label: 'Crew' },
        ]}
        value={view}
        onChange={setView}
      />

      {view === 'crew' ? (
        <CrewTab />
      ) : view === 'budget' ? (
        <BudgetTab projectId={listing.id} />
      ) : (
        <>
      <View style={[styles.headRow, { zIndex: 5 }]}>
        <Text style={planStyles.section}>Project status</Text>
        <View>
          <Pressable onPress={() => setMenu((m) => !m)} style={styles.dd} accessibilityRole="button" accessibilityState={{ expanded: menu }} accessibilityLabel={`Project status: ${stage}`}>
            <View style={styles.ddDot} />
            <Text style={styles.ddText}>{stage}</Text>
            <Icon name={menu ? 'chevron-up' : 'chevron-down'} size={16} />
          </Pressable>
          {menu ? (
            <View style={styles.menu} accessibilityRole="menu">
              {STAGES.map((st) => {
                const on = st === stage;
                return (
                  <Pressable
                    key={st}
                    onPress={() => {
                      setStage(listing.id, st);
                      setMenu(false);
                    }}
                    style={({ pressed }) => [styles.menuRow, on && { backgroundColor: '#F4F4F4' }, pressed && { opacity: 0.7 }]}
                    accessibilityRole="menuitem"
                    accessibilityState={{ selected: on }}
                  >
                    <Text style={[styles.menuText, on && { fontFamily: font.bold }]}>{st}</Text>
                    {on ? <Icon name="check" size={16} strokeWidth={2.2} /> : null}
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.headRow}>
        <Text style={planStyles.section}>Crew tasks</Text>
        <Pressable onPress={() => (setAdding(true), setFlash(null), setError(false))} style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityLabel="Add task">
          <Icon name="plus" size={15} color={colors.onInk} strokeWidth={2.2} />
          <Text style={styles.addBtnText}>Add task</Text>
        </Pressable>
      </View>
      {flash && !error && !adding ? <Text style={styles.hint}>{flash}</Text> : null}

      <View style={styles.dueRow}>
        {(['open', 'done'] as const).map((k) => {
          // Only the count badge carries colour: orange for Open, green for Done.
          const on = show === k;
          return (
            <Pressable key={k} onPress={() => setShow(k)} style={[styles.stage, styles.tabRow, on && styles.stageOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
              <Text style={[styles.stageText, on && { color: colors.onInk }]}>{k === 'open' ? 'Open' : 'Done'}</Text>
              <View style={[styles.tabBadge, { backgroundColor: TASK_TONE[k] }]}>
                <Text style={styles.tabBadgeText}>{k === 'open' ? open.length : done.length}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={planStyles.card}>
        {(show === 'open' ? open : done).map((t, i) => (
          <View key={t.id} style={i > 0 ? styles.divider : null}>
            <TaskRow task={t} showAssignee onToggle={() => toggleTask(t.id)} />
          </View>
        ))}
        {(show === 'open' ? open : done).length === 0 ? <EmptyState icon="check" title={show === 'open' ? 'No open tasks' : 'Nothing done yet'} message="Tasks you assign to your crew show up here." /> : null}
      </View>

      <Text style={planStyles.section}>Timeline</Text>
      <Timeline listing={listing} />
        </>
      )}
      <Modal visible={adding} transparent animationType="slide" onRequestClose={() => setAdding(false)}>
        <View style={styles.sheetWrap}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setAdding(false)} accessibilityLabel="Close" />
          <View style={styles.sheet} accessibilityViewIsModal>
            <View style={styles.handle} />
            <View style={styles.headRow}>
              <Text style={styles.sheetTitle}>Add a task</Text>
              <Pressable onPress={() => setAdding(false)} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel="Close">
                <Icon name="close" size={17} strokeWidth={2} />
              </Pressable>
            </View>
              <TextInput
                value={title}
                onChangeText={(v) => {
                  setTitle(v);
                  setFlash(null);
                  setError(false);
                }}
                placeholder="What needs doing? e.g. Dress the market set by 4 PM"
                style={[styles.input, noOutline]}
                accessibilityLabel="Task title"
              />
              <TextInput value={note} onChangeText={setNote} placeholder="Details (optional)" multiline style={[styles.input, { minHeight: 56, textAlignVertical: 'top' }, noOutline]} accessibilityLabel="Task details" />
              <Text style={styles.label}>Assign to</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ flexGrow: 0, marginHorizontal: -space.lg }} contentInset={{ left: 0 }}>
                <View style={{ width: space.lg - 8 }} />
                {crew.map((u) => {
                  const on = u.id === assignee;
                  return (
                    <Pressable
                      key={u.id}
                      onPress={() => {
                        setAssignee(u.id);
                        setFlash(null);
                        setError(false);
                      }}
                      style={[styles.person, on && styles.personOn]}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                    >
                      <Avatar name={u.name} size={30} />
                      <View>
                        <Text style={[styles.personName, on && { color: colors.onInk }]}>{u.name.split(' ')[0]}</Text>
                        <Text style={[styles.personRole, on && { color: '#CFCFCF' }]} numberOfLines={1}>
                          {u.title}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
                <View style={{ width: space.lg - 8 }} />
              </ScrollView>
              <Text style={styles.label}>Due</Text>
              <View style={styles.dueRow}>
                {DUE.map((d) => (
                  <Pressable key={d.label} onPress={() => setDue(d.days)} style={[styles.stage, d.days === due && styles.stageOn]} accessibilityRole="radio" accessibilityState={{ checked: d.days === due }}>
                    <Text style={[styles.stageText, d.days === due && { color: colors.onInk }]}>{d.label}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={[styles.hint, error && { color: colors.negative }]}>
                {flash ?? (assignee ? `Assigning to ${crew.find((c) => c.id === assignee)?.name.split(' ')[0]} · due ${DUE.find((d) => d.days === due)?.label.toLowerCase()}` : 'Type the task, pick a crew member, then assign.')}
              </Text>
              <Button label="Assign task" onPress={assign} />

          </View>
        </View>
      </Modal>
    </Screen>
  );
}

// Every project the manager is on, split into current, upcoming and past.
export function AllProjectsScreen() {
  const { state, chooseProject } = useStore();
  const nav = useNav();
  const [tab, setTab] = useState<'current' | 'upcoming' | 'past'>('current');
  const current = PROJECTS.filter((p) => p.status !== 'Pre-production');
  const upcoming = PROJECTS.filter((p) => p.status === 'Pre-production');
  const list = tab === 'current' ? current : upcoming;
  return (
    <Screen title="All projects" subtitle={`${PROJECTS.length + PAST_PROJECTS.length} projects`} onBack={nav.pop}>
      <Segmented
        options={[
          { key: 'current', label: 'Current', count: current.length },
          { key: 'upcoming', label: 'Upcoming', count: upcoming.length },
          { key: 'past', label: 'Past', count: PAST_PROJECTS.length },
        ]}
        value={tab}
        onChange={setTab}
      />
      <View style={{ gap: space.md }}>
        {tab !== 'past'
          ? list.map((p) => (
              <Pressable
                key={p.id}
                onPress={() => {
                  select(p.id);
                  nav.pop();
                }}
                style={({ pressed }) => [styles.projRow, pressed && { opacity: 0.7 }]}
                accessibilityRole="button"
                accessibilityLabel={`Open ${p.name}`}
              >
                <Image source={p.poster} style={styles.projImg} resizeMode="cover" />
                <View style={{ flex: 1, gap: 4, paddingTop: 2, paddingBottom: 10 }}>
                  <StageTag label={stageOf(state, p)} />
                  <Text style={styles.projName} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={styles.muted} numberOfLines={1}>
                    {p.kindLabel}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Icon name="map-pin" size={13} color={colors.inkMuted} />
                    <Text style={[styles.muted, { flexShrink: 1 }]} numberOfLines={1}>
                      {p.location}
                    </Text>
                  </View>
                  <Text style={styles.muted}>{scheduleLine(state, p).text || p.schedule}</Text>
                  <SpendBar budget={PROJECT_SPEND[p.id]?.budget ?? 0} spent={PROJECT_SPEND[p.id]?.spent ?? 0} />
                </View>
              </Pressable>
            ))
          : PAST_PROJECTS.map((p) => (
              <View key={p.id} style={styles.projRow}>
                <View style={[styles.projImg, styles.projPh]}>
                  <Text style={styles.projPhText}>{p.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</Text>
                </View>
                <View style={{ flex: 1, gap: 4, paddingTop: 2, paddingBottom: 10 }}>
                  <StageTag label="Wrapped" />
                  <Text style={styles.projName} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={styles.muted} numberOfLines={1}>
                    {p.kindLabel}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Icon name="map-pin" size={13} color={colors.inkMuted} />
                    <Text style={[styles.muted, { flexShrink: 1 }]} numberOfLines={1}>
                      {p.location}
                    </Text>
                  </View>
                  <Text style={styles.muted}>{p.wrapped}</Text>
                  <SpendBar budget={p.budget} spent={p.spent} />
                </View>
              </View>
            ))}
      </View>
    </Screen>
  );
  function select(id: string) {
    chooseProject(id);
  }
}

// Stage as a small pill; "In shoot" is green, everything else grey.
function StageTag({ label }: { label: string }) {
  const live = label === 'In shoot';
  return (
    <View style={[styles.tag, { backgroundColor: live ? '#E5F4EC' : '#F1F1F1' }]}>
      <View style={[styles.tagDot, { backgroundColor: live ? colors.positive : '#9B9B9B' }]} />
      <Text style={[styles.tagText, { color: live ? '#17784A' : colors.inkSoft }]}>{label.toUpperCase()}</Text>
    </View>
  );
}

// Budget used vs left, as a thin bar like the Expenses page. Over budget turns red.
function SpendBar({ budget, spent }: { budget: number; spent: number }) {
  if (!budget) return null;
  const over = spent > budget;
  const pct = Math.min(100, Math.round((spent / budget) * 100));
  return (
    <View style={{ gap: 6, marginTop: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Text style={styles.muted}>
          <Text style={{ fontFamily: font.bold, color: colors.ink }}>{formatCompact(spent)}</Text> of {formatCompact(budget)} used
        </Text>
        <Text style={[styles.muted, { fontFamily: font.semibold, color: over ? colors.negative : colors.ink }]}>
          {over ? `${formatCompact(spent - budget)} over` : `${formatCompact(budget - spent)} left`}
        </Text>
      </View>
      <View style={{ height: 4, borderRadius: 2, backgroundColor: '#EDEDED', overflow: 'hidden' }}>
        <View style={{ height: 4, width: `${pct}%`, backgroundColor: over ? colors.negative : colors.ink }} />
      </View>
    </View>
  );
}

// Crew "Project" tab: today's tasks, what's coming up, and the project timeline.
export function CrewProjectScreen() {
  const { state, currentUser, toggleTask } = useStore();
  const { listing, select } = useProject();
  if (!currentUser) return null;

  const today = toISODate(new Date());
  const mine = state.tasks.filter((t) => t.projectId === listing.id && t.assigneeId === currentUser.id).sort(byDue);
  // Due today, plus anything overdue that's still open.
  const todays = mine.filter((t) => t.due === today || (t.due < today && t.status === 'todo'));
  const upcoming = mine.filter((t) => t.due > today);
  const leftToday = todays.filter((t) => t.status === 'todo').length;

  return (
    <Screen>
      <View style={{ gap: 12 }}>
        <View style={{ gap: 2 }}>
          <Text style={styles.pageTitle} accessibilityRole="header">
            Project
          </Text>
          <Text style={styles.muted}>Your tasks and the shoot timeline</Text>
        </View>
        <ProjectSwitcher selectedId={listing.id} onSelect={select} />
        <ProjectOverview listing={listing} />
      </View>

      <View style={styles.headRow}>
        <Text style={planStyles.section}>Today</Text>
        <Text style={styles.muted}>{todays.length ? (leftToday ? `${leftToday} left` : 'All done') : ''}</Text>
      </View>
      <View style={planStyles.card}>
        {todays.map((t, i) => (
          <View key={t.id} style={i > 0 ? styles.divider : null}>
            <TaskRow task={t} onToggle={() => toggleTask(t.id)} />
          </View>
        ))}
        {todays.length === 0 ? <Text style={[styles.muted, { paddingVertical: 8 }]}>Nothing assigned for today.</Text> : null}
      </View>

      <Text style={planStyles.section}>Upcoming</Text>
      <View style={planStyles.card}>
        {upcoming.map((t, i) => (
          <View key={t.id} style={i > 0 ? styles.divider : null}>
            <TaskRow task={t} onToggle={() => toggleTask(t.id)} />
          </View>
        ))}
        {upcoming.length === 0 ? <Text style={[styles.muted, { paddingVertical: 8 }]}>No upcoming tasks yet.</Text> : null}
      </View>

      <Text style={planStyles.section}>Timeline</Text>
      <Timeline listing={listing} />
    </Screen>
  );
}

const TASK_TONE = { open: '#D97A0F', done: '#1F9D5C' };

const styles = StyleSheet.create({
  muted: { fontFamily: font.regular, fontSize: 13, color: colors.inkMuted },
  headRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stages: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stage: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  tabRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tabBadge: { minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  tabBadgeText: { fontFamily: font.bold, fontSize: 10.5, color: '#FFFFFF' },
  stageOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  stageText: { fontFamily: font.semibold, fontSize: 13, color: colors.inkSoft },
  label: { fontFamily: font.semibold, fontSize: 13, color: colors.inkSoft },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.ink },
  addBtnText: { fontFamily: font.semibold, fontSize: 13, color: colors.onInk },
  sheetWrap: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: space.xl, paddingTop: 10, paddingBottom: 32, gap: space.md },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#E2E2E2' },
  sheetTitle: { fontFamily: font.display, fontSize: 20, color: colors.ink, letterSpacing: -0.4 },
  closeBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F2F2F2', alignItems: 'center', justifyContent: 'center' },
  addTitle: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  hint: { fontFamily: font.regular, fontSize: 12.5, color: colors.inkMuted },
  input: { borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 11, fontFamily: font.regular, fontSize: 14.5, color: colors.ink },
  person: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 4, paddingRight: 12, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, maxWidth: '100%' },
  personOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  personName: { fontFamily: font.semibold, fontSize: 13.5, color: colors.ink },
  personRole: { fontFamily: font.regular, fontSize: 11.5, color: colors.inkMuted, maxWidth: 140 },
  dueRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dd: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 14, paddingRight: 12, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: '#E2E2E2', backgroundColor: colors.surface },
  ddDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.ink },
  ddText: { fontFamily: font.semibold, fontSize: 13, color: colors.ink },
  menu: { position: 'absolute', right: 0, top: 44, width: 210, padding: 6, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: '#EDEDED', boxShadow: '0 12px 28px rgba(0,0,0,0.14)', zIndex: 10 },
  menuRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10 },
  menuText: { fontFamily: font.medium, fontSize: 13.5, color: colors.ink },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  pageTitle: { fontFamily: font.display, fontSize: 24, color: colors.ink, letterSpacing: -0.6 },
  viewAll: { minHeight: 44, paddingHorizontal: 4, justifyContent: 'center' },
  viewAllText: { fontFamily: font.medium, fontSize: 13.5, color: colors.ink, textDecorationLine: 'underline' },
  projRow: { flexDirection: 'row', alignItems: 'stretch', gap: 14, padding: 10, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: '#EDEDED' },
  projImg: { width: 76, minHeight: 80, alignSelf: 'stretch', borderRadius: 12 },
  projPh: { backgroundColor: '#EFEFEF', alignItems: 'center', justifyContent: 'center' },
  projPhText: { fontFamily: font.bold, fontSize: 18, color: colors.inkMuted },
  tag: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  tagDot: { width: 6, height: 6, borderRadius: 3 },
  tagText: { fontFamily: font.bold, fontSize: 10, letterSpacing: 1 },
  projStage: { fontFamily: font.semibold, fontSize: 10.5, letterSpacing: 1.4, color: colors.inkMuted },
  projName: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  projBudget: { fontFamily: font.semibold, fontSize: 13.5, color: colors.ink, alignSelf: 'flex-start', marginTop: 4 },
  divider: { borderTopWidth: 1, borderTopColor: '#F0F0F0' },
});
