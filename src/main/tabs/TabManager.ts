import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import {
  Menu,
  WebContentsView,
  type BaseWindow,
  type Session,
  type WebContents
} from 'electron';
import { resolveOmniboxInput, type CustomSearchConfig } from '@shared/constants/searchEngines';
import { getNoriPageTitle, isNoriUrl, NORI_URLS } from '@shared/constants/urls';
import type { FindResult, Rect } from '@shared/types/overlay';
import type { PerformanceSettings } from '@shared/types/settings';
import {
  TAB_GROUP_COLORS,
  type SecurityState,
  type SplitViewState,
  type TabGroup,
  type TabGroupColor,
  type TabState
} from '@shared/types/tab';
import { ClosedTabsStack } from './ClosedTabsStack';

export interface TabRecord {
  id: string;
  view: WebContentsView | null;
  state: TabState;
  isInternal: boolean;
  lastActiveAt: number;
}

interface TabManagerCallbacks {
  onStateChange: () => void;
  onTabUpdated: (tab: TabState) => void;
  onShortcut: (input: Electron.Input, event: Electron.Event) => void;
  onInternalThemeSync: (webContents: WebContents) => void;
  onVisitRecorded: (url: string, title: string, favicon: string | null) => void;
  onVisitMetadataUpdated: (url: string, title?: string, favicon?: string | null) => void;
  onFindResult: (result: FindResult) => void;
  onCreateWindowRequest?: (url: string) => void;
  getSearchEngineId: () => string;
  getCustomSearch: () => CustomSearchConfig;
  getHomeUrl: () => string;
  getPerformanceSettings: () => PerformanceSettings;
  getViewportRect: () => Rect;
  raiseOverlay: () => void;
}

const ZOOM_STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5];
const SPLIT_GAP = 6;

function clampBounds(rect: Rect): Rect {
  return {
    x: Math.max(0, Math.round(rect.x)),
    y: Math.max(0, Math.round(rect.y)),
    width: Math.max(0, Math.round(rect.width)),
    height: Math.max(0, Math.round(rect.height))
  };
}

function getSecurityState(url: string): SecurityState {
  if (!url) return 'unknown';
  if (isNoriUrl(url)) return 'internal';
  if (url.startsWith('https://')) return 'secure';
  if (url.startsWith('http://')) return 'insecure';
  return 'unknown';
}

export class TabManager {
  private readonly tabs = new Map<string, TabRecord>();
  private readonly groups = new Map<string, TabGroup>();
  private readonly order: string[] = [];
  private readonly closedStack = new ClosedTabsStack();
  private activeTabId: string | null = null;
  private readonly internalPreloadPath: string;
  private sleepTimer: NodeJS.Timeout | null = null;
  private splitView: SplitViewState = {
    enabled: false,
    secondaryTabId: null,
    ratio: 0.5,
    activePane: 'primary'
  };

  constructor(
    private readonly win: BaseWindow,
    private readonly ses: Session,
    private readonly callbacks: TabManagerCallbacks
  ) {
    this.internalPreloadPath = join(__dirname, '../preload/internal.js');
    this.sleepTimer = setInterval(() => this.sweepIdleTabs(), 30_000);
  }

  public getTabCounts(): { total: number; awake: number; sleeping: number } {
    let awake = 0;
    let sleeping = 0;
    for (const record of this.tabs.values()) {
      if (record.view && !record.state.discarded) awake += 1;
      else sleeping += 1;
    }
    return { total: awake + sleeping, awake, sleeping };
  }

  public getTabStates(): TabState[] {
    return this.order
      .map((id) => this.tabs.get(id)?.state)
      .filter((t): t is TabState => Boolean(t))
      .map((t) => ({ ...t }));
  }

  public getGroups(): TabGroup[] {
    return Array.from(this.groups.values()).map((g) => ({ ...g }));
  }

  public getSplitViewState(): SplitViewState {
    return { ...this.splitView };
  }

  public getActiveTabId(): string | null {
    return this.activeTabId;
  }

  public getActiveRecord(): TabRecord | null {
    if (!this.activeTabId) return null;
    return this.tabs.get(this.activeTabId) ?? null;
  }

  public getFocusedRecord(): TabRecord | null {
    if (this.splitView.enabled && this.splitView.activePane === 'secondary' && this.splitView.secondaryTabId) {
      return this.tabs.get(this.splitView.secondaryTabId) ?? this.getActiveRecord();
    }
    return this.getActiveRecord();
  }

  public getTabRecord(tabId: string): TabRecord | null {
    return this.tabs.get(tabId) ?? null;
  }

  public getTabIdByWebContents(wc: WebContents): string | null {
    for (const [id, record] of this.tabs.entries()) {
      if (record.view && record.view.webContents === wc) return id;
    }
    return null;
  }

  public getInternalWebContents(): WebContents[] {
    const result: WebContents[] = [];
    for (const record of this.tabs.values()) {
      if (record.isInternal && record.view && !record.view.webContents.isDestroyed()) {
        result.push(record.view.webContents);
      }
    }
    return result;
  }

  public createTab(options?: {
    url?: string;
    title?: string;
    active?: boolean;
    index?: number;
    pinned?: boolean;
    muted?: boolean;
    groupId?: string | null;
    lazy?: boolean;
  }): TabState {
    const rawUrl = options?.url?.trim() || NORI_URLS.newtab;
    const resolvedUrl = resolveOmniboxInput(
      rawUrl,
      this.callbacks.getSearchEngineId(),
      this.callbacks.getCustomSearch()
    );
    const internal = isNoriUrl(resolvedUrl);
    const id = randomUUID();
    const shouldActivate = options?.active ?? true;
    const createLazy = Boolean(options?.lazy) && !shouldActivate;

    const state: TabState = {
      id,
      url: resolvedUrl,
      title: options?.title?.trim() || (internal ? getNoriPageTitle(resolvedUrl) : createLazy ? resolvedUrl : 'Новая вкладка'),
      favicon: null,
      isLoading: !createLazy,
      canGoBack: false,
      canGoForward: false,
      pinned: Boolean(options?.pinned),
      muted: Boolean(options?.muted),
      audible: false,
      security: getSecurityState(resolvedUrl),
      zoomFactor: 1,
      errorMessage: null,
      isInternal: internal,
      blockedCount: 0,
      groupId: options?.groupId ?? null,
      discarded: createLazy
    };

    const record: TabRecord = {
      id,
      view: null,
      state,
      isInternal: internal,
      lastActiveAt: Date.now()
    };
    this.tabs.set(id, record);

    const insertIndex = this.computeInsertIndex(options?.index, state.pinned);
    this.order.splice(insertIndex, 0, id);

    if (!createLazy) {
      const view = this.createView(internal);
      if (state.muted) {
        view.webContents.setAudioMuted(true);
      }
      record.view = view;
      this.attachWebContentsListeners(record);

      const viewport = clampBounds(this.callbacks.getViewportRect());
      view.setBounds(viewport);
      view.setVisible(false);
      this.win.contentView.addChildView(view);

      void view.webContents.loadURL(resolvedUrl);
    }

    if (shouldActivate || (!createLazy && !this.activeTabId)) {
      this.activateTab(id);
    } else {
      if (!createLazy) {
        this.enforceAwakeTabLimit();
      }
      this.layoutVisibleViews();
      this.callbacks.raiseOverlay();
      this.callbacks.onStateChange();
    }

    return { ...state };
  }

  public wakeTab(record: TabRecord, overrideUrl?: string): void {
    if (record.view) return;
    const targetUrl = overrideUrl ?? record.state.url;
    const needsInternal = isNoriUrl(targetUrl);
    const view = this.createView(needsInternal);

    record.view = view;
    record.isInternal = needsInternal;
    record.state.isInternal = needsInternal;
    record.state.discarded = false;
    record.state.isLoading = true;
    record.state.errorMessage = null;
    record.state.url = targetUrl;
    record.state.security = getSecurityState(targetUrl);
    if (needsInternal) {
      record.state.title = getNoriPageTitle(targetUrl);
    }
    record.lastActiveAt = Date.now();

    if (record.state.muted) {
      view.webContents.setAudioMuted(true);
    }

    this.attachWebContentsListeners(record);

    const viewport = clampBounds(this.callbacks.getViewportRect());
    view.setBounds(viewport);
    view.setVisible(false);
    this.win.contentView.addChildView(view);

    void view.webContents.loadURL(targetUrl);
  }

  public canDiscardRecord(record: TabRecord, manual = false): boolean {
    if (!record.view) return false;
    if (record.id === this.activeTabId) return false;
    if (this.splitView.enabled && record.id === this.splitView.secondaryTabId) return false;
    if (!manual) {
      if (record.state.audible || record.state.isLoading) return false;
      if (record.state.pinned && !this.callbacks.getPerformanceSettings().sleepPinnedTabs) {
        return false;
      }
    }
    return true;
  }

  public discardTab(tabId: string, manual = true): boolean {
    const record = this.tabs.get(tabId);
    if (!record || !this.canDiscardRecord(record, manual)) return false;

    const view = record.view;
    if (view) {
      try {
        this.win.contentView.removeChildView(view);
      } catch {
        // view may already be detached
      }
      if (!view.webContents.isDestroyed()) {
        view.webContents.close();
      }
    }

    record.view = null;
    record.state.discarded = true;
    record.state.isLoading = false;
    record.state.audible = false;
    this.callbacks.onTabUpdated({ ...record.state });
    return true;
  }

  public discardInactiveTabs(manual = true): number {
    let count = 0;
    for (const id of this.order) {
      if (this.discardTab(id, manual)) {
        count += 1;
      }
    }
    return count;
  }

  public sweepIdleTabs(): void {
    const perf = this.callbacks.getPerformanceSettings();
    if (!perf.memorySaverEnabled) return;
    const thresholdMs = Math.max(1, perf.sleepAfterMinutes) * 60_000;
    const now = Date.now();
    for (const record of this.tabs.values()) {
      if (this.canDiscardRecord(record, false) && now - record.lastActiveAt >= thresholdMs) {
        this.discardTab(record.id, false);
      }
    }
    this.enforceAwakeTabLimit();
  }

  public enforceAwakeTabLimit(): void {
    const perf = this.callbacks.getPerformanceSettings();
    if (!perf.memorySaverEnabled || perf.maxAwakeTabs <= 0) return;

    const awake = Array.from(this.tabs.values()).filter(
      (r) => r.view !== null && !r.state.discarded
    );
    if (awake.length <= perf.maxAwakeTabs) return;

    const candidates = awake
      .filter((r) => this.canDiscardRecord(r, false))
      .sort((a, b) => a.lastActiveAt - b.lastActiveAt);

    let remaining = awake.length;
    for (const candidate of candidates) {
      if (remaining <= perf.maxAwakeTabs) break;
      if (this.discardTab(candidate.id, false)) {
        remaining -= 1;
      }
    }
  }

  public activateTab(tabId: string): void {
    const target = this.tabs.get(tabId);
    if (!target) return;

    const now = Date.now();
    if (this.activeTabId && this.activeTabId !== tabId) {
      const prev = this.tabs.get(this.activeTabId);
      if (prev) {
        prev.lastActiveAt = now;
        if (prev.view && !prev.view.webContents.isDestroyed()) {
          prev.view.webContents.setBackgroundThrottling(true);
        }
      }
    }

    target.lastActiveAt = now;
    if (!target.view) {
      this.wakeTab(target);
    } else if (!target.view.webContents.isDestroyed()) {
      target.view.webContents.setBackgroundThrottling(false);
    }

    if (this.splitView.enabled && this.splitView.secondaryTabId === tabId) {
      this.splitView.activePane = 'secondary';
      this.layoutVisibleViews();
      this.callbacks.raiseOverlay();
      this.callbacks.onStateChange();
      return;
    }

    this.activeTabId = tabId;
    if (this.splitView.enabled) {
      this.splitView.activePane = 'primary';
    }
    this.enforceAwakeTabLimit();
    this.layoutVisibleViews();
    this.callbacks.raiseOverlay();
    this.callbacks.onStateChange();
  }

  public closeTab(tabId: string): void {
    const record = this.tabs.get(tabId);
    if (!record) return;

    const idx = this.order.indexOf(tabId);
    if (idx === -1) return;

    this.closedStack.push({
      url: record.state.url,
      title: record.state.title,
      index: idx,
      pinned: record.state.pinned
    });

    if (this.splitView.enabled && this.splitView.secondaryTabId === tabId) {
      this.splitView = {
        enabled: false,
        secondaryTabId: null,
        ratio: this.splitView.ratio,
        activePane: 'primary'
      };
    }

    const wasActive = this.activeTabId === tabId;
    this.order.splice(idx, 1);
    this.tabs.delete(tabId);

    if (record.view) {
      try {
        this.win.contentView.removeChildView(record.view);
      } catch {
        // view may already be detached
      }
      if (!record.view.webContents.isDestroyed()) {
        record.view.webContents.close();
      }
    }

    if (this.order.length === 0) {
      this.activeTabId = null;
      this.splitView.enabled = false;
      this.splitView.secondaryTabId = null;
      this.createTab({ url: NORI_URLS.newtab, active: true });
      return;
    }

    if (wasActive) {
      if (this.splitView.enabled && this.splitView.secondaryTabId) {
        this.activeTabId = this.splitView.secondaryTabId;
        this.splitView.enabled = false;
        this.splitView.secondaryTabId = null;
        this.splitView.activePane = 'primary';
        this.layoutVisibleViews();
        this.callbacks.raiseOverlay();
        this.callbacks.onStateChange();
      } else {
        const nextIndex = Math.min(idx, this.order.length - 1);
        this.activateTab(this.order[nextIndex]);
      }
    } else {
      this.layoutVisibleViews();
      this.callbacks.onStateChange();
    }
  }

  public duplicateTab(tabId: string): void {
    const record = this.tabs.get(tabId);
    if (!record) return;
    const idx = this.order.indexOf(tabId);
    this.createTab({
      url: record.state.url,
      active: true,
      index: idx >= 0 ? idx + 1 : undefined,
      pinned: record.state.pinned,
      groupId: record.state.groupId
    });
  }

  public reopenClosedTab(): void {
    const entry = this.closedStack.pop();
    if (!entry) return;
    this.createTab({
      url: entry.url,
      active: true,
      index: entry.index,
      pinned: entry.pinned
    });
  }

  public updateTab(options: { tabId: string; pinned?: boolean; muted?: boolean }): void {
    const record = this.tabs.get(options.tabId);
    if (!record) return;

    let changedOrder = false;

    if (typeof options.muted === 'boolean') {
      record.state.muted = options.muted;
      if (record.view && !record.view.webContents.isDestroyed()) {
        record.view.webContents.setAudioMuted(options.muted);
      }
    }

    if (typeof options.pinned === 'boolean' && options.pinned !== record.state.pinned) {
      record.state.pinned = options.pinned;
      if (options.pinned) record.state.groupId = null;
      this.normalizePinnedOrder(record.id);
      changedOrder = true;
    }

    if (changedOrder) {
      this.callbacks.onStateChange();
    } else {
      this.callbacks.onTabUpdated({ ...record.state });
    }
  }

  public reorderTab(tabId: string, newIndex: number): void {
    const record = this.tabs.get(tabId);
    if (!record) return;

    const currentIndex = this.order.indexOf(tabId);
    if (currentIndex === -1) return;

    const pinnedCount = this.countPinned();
    const minIndex = record.state.pinned ? 0 : pinnedCount;
    const maxIndex = record.state.pinned
      ? Math.max(0, pinnedCount - 1)
      : Math.max(minIndex, this.order.length - 1);

    const clamped = Math.max(minIndex, Math.min(maxIndex, newIndex));
    if (clamped === currentIndex) return;

    this.order.splice(currentIndex, 1);
    this.order.splice(clamped, 0, tabId);
    this.callbacks.onStateChange();
  }

  // ==================== Tab Groups ====================
  public createGroup(tabId: string, title?: string, color?: TabGroupColor): TabGroup | null {
    const record = this.tabs.get(tabId);
    if (!record || record.state.pinned) return null;

    const paletteIdx = this.groups.size % TAB_GROUP_COLORS.length;
    const group: TabGroup = {
      id: randomUUID(),
      title: title?.trim() || `Группа ${this.groups.size + 1}`,
      color: color ?? TAB_GROUP_COLORS[paletteIdx].id,
      collapsed: false
    };

    this.groups.set(group.id, group);
    record.state.groupId = group.id;
    this.callbacks.onStateChange();
    return { ...group };
  }

  public updateGroup(
    groupId: string,
    patch: { title?: string; color?: TabGroupColor; collapsed?: boolean }
  ): void {
    const group = this.groups.get(groupId);
    if (!group) return;
    if (typeof patch.title === 'string') {
      group.title = patch.title.trim() || group.title;
    }
    if (patch.color) group.color = patch.color;
    if (typeof patch.collapsed === 'boolean') group.collapsed = patch.collapsed;
    this.callbacks.onStateChange();
  }

  public deleteGroup(groupId: string): void {
    if (!this.groups.has(groupId)) return;
    this.groups.delete(groupId);
    for (const record of this.tabs.values()) {
      if (record.state.groupId === groupId) {
        record.state.groupId = null;
      }
    }
    this.callbacks.onStateChange();
  }

  public setTabGroup(tabId: string, groupId: string | null): void {
    const record = this.tabs.get(tabId);
    if (!record || record.state.pinned) return;
    if (groupId !== null && !this.groups.has(groupId)) return;
    record.state.groupId = groupId;
    this.callbacks.onStateChange();
  }

  // ==================== Split View ====================
  public toggleSplitView(secondaryTabId?: string): void {
    if (this.splitView.enabled && !secondaryTabId) {
      this.splitView = {
        enabled: false,
        secondaryTabId: null,
        ratio: this.splitView.ratio,
        activePane: 'primary'
      };
      this.layoutVisibleViews();
      this.callbacks.raiseOverlay();
      this.callbacks.onStateChange();
      return;
    }

    if (!this.activeTabId) return;

    let targetSecondary = secondaryTabId ?? null;
    if (!targetSecondary || targetSecondary === this.activeTabId || !this.tabs.has(targetSecondary)) {
      const other = this.order.find((id) => id !== this.activeTabId);
      if (other) {
        targetSecondary = other;
      } else {
        const created = this.createTab({ url: NORI_URLS.newtab, active: false });
        targetSecondary = created.id;
      }
    }

    const secondaryRecord = this.tabs.get(targetSecondary);
    if (secondaryRecord) {
      secondaryRecord.lastActiveAt = Date.now();
      if (!secondaryRecord.view) {
        this.wakeTab(secondaryRecord);
      } else if (!secondaryRecord.view.webContents.isDestroyed()) {
        secondaryRecord.view.webContents.setBackgroundThrottling(false);
      }
    }

    this.splitView = {
      enabled: true,
      secondaryTabId: targetSecondary,
      ratio: this.splitView.ratio || 0.5,
      activePane: 'primary'
    };
    this.layoutVisibleViews();
    this.callbacks.raiseOverlay();
    this.callbacks.onStateChange();
  }

  public setSplitRatio(ratio: number): void {
    const clamped = Math.max(0.2, Math.min(0.8, ratio));
    this.splitView.ratio = clamped;
    this.layoutVisibleViews();
    this.callbacks.raiseOverlay();
    this.callbacks.onStateChange();
  }

  public swapSplitPanes(): void {
    if (!this.splitView.enabled || !this.splitView.secondaryTabId || !this.activeTabId) return;
    const prevPrimary = this.activeTabId;
    this.activeTabId = this.splitView.secondaryTabId;
    this.splitView.secondaryTabId = prevPrimary;
    this.splitView.activePane =
      this.splitView.activePane === 'primary' ? 'secondary' : 'primary';
    this.layoutVisibleViews();
    this.callbacks.raiseOverlay();
    this.callbacks.onStateChange();
  }

  public setSplitActivePane(pane: 'primary' | 'secondary'): void {
    if (!this.splitView.enabled || this.splitView.activePane === pane) return;
    this.splitView.activePane = pane;
    this.callbacks.onStateChange();
  }

  public activateRelativeTab(delta: number): void {
    if (this.order.length <= 1 || !this.activeTabId) return;
    const idx = this.order.indexOf(this.activeTabId);
    if (idx === -1) return;
    const nextIdx = (idx + delta + this.order.length) % this.order.length;
    this.activateTab(this.order[nextIdx]);
  }

  public activateTabByPosition(position: number): void {
    if (this.order.length === 0) return;
    if (position === 9) {
      this.activateTab(this.order[this.order.length - 1]);
      return;
    }
    const idx = position - 1;
    if (idx >= 0 && idx < this.order.length) {
      this.activateTab(this.order[idx]);
    }
  }

  public navigate(input: string, tabId?: string): void {
    const record = tabId ? this.tabs.get(tabId) : this.getFocusedRecord();
    if (!record) return;

    const resolvedUrl = resolveOmniboxInput(
      input,
      this.callbacks.getSearchEngineId(),
      this.callbacks.getCustomSearch()
    );
    const needsInternal = isNoriUrl(resolvedUrl);

    if (!record.view) {
      this.wakeTab(record, resolvedUrl);
      this.layoutVisibleViews();
      this.callbacks.raiseOverlay();
      this.callbacks.onTabUpdated({ ...record.state });
      return;
    }

    if (needsInternal !== record.isInternal) {
      this.swapRecordView(record, resolvedUrl, needsInternal);
      return;
    }

    record.state.errorMessage = null;
    record.state.url = resolvedUrl;
    record.state.security = getSecurityState(resolvedUrl);
    if (needsInternal) {
      record.state.title = getNoriPageTitle(resolvedUrl);
    }
    this.callbacks.onTabUpdated({ ...record.state });

    if (!record.view.webContents.isDestroyed()) {
      void record.view.webContents.loadURL(resolvedUrl);
    }
  }

  public goBack(): void {
    const record = this.getFocusedRecord();
    if (!record || !record.view || record.view.webContents.isDestroyed()) return;
    const history = record.view.webContents.navigationHistory;
    if (history.canGoBack()) history.goBack();
  }

  public goForward(): void {
    const record = this.getFocusedRecord();
    if (!record || !record.view || record.view.webContents.isDestroyed()) return;
    const history = record.view.webContents.navigationHistory;
    if (history.canGoForward()) history.goForward();
  }

  public reload(hard = false): void {
    const record = this.getFocusedRecord();
    if (!record) return;
    if (!record.view) {
      this.wakeTab(record);
      this.layoutVisibleViews();
      this.callbacks.raiseOverlay();
      this.callbacks.onTabUpdated({ ...record.state });
      return;
    }
    if (record.view.webContents.isDestroyed()) return;
    if (hard) {
      record.view.webContents.reloadIgnoringCache();
    } else {
      record.view.webContents.reload();
    }
  }

  public stop(): void {
    const record = this.getFocusedRecord();
    if (!record || !record.view || record.view.webContents.isDestroyed()) return;
    record.view.webContents.stop();
  }

  public goHome(): void {
    this.navigate(this.callbacks.getHomeUrl() || NORI_URLS.newtab);
  }

  public zoom(action: 'in' | 'out' | 'reset' | 'set', factor?: number): number {
    const record = this.getFocusedRecord();
    if (!record || !record.view || record.view.webContents.isDestroyed()) return 1;

    const current = record.view.webContents.getZoomFactor();
    let next = current;

    if (action === 'reset') {
      next = 1;
    } else if (action === 'set' && typeof factor === 'number') {
      next = Math.max(0.25, Math.min(5, factor));
    } else if (action === 'in') {
      next = ZOOM_STEPS.find((step) => step > current + 0.01) ?? ZOOM_STEPS[ZOOM_STEPS.length - 1];
    } else if (action === 'out') {
      next = [...ZOOM_STEPS].reverse().find((step) => step < current - 0.01) ?? ZOOM_STEPS[0];
    }

    record.view.webContents.setZoomFactor(next);
    record.state.zoomFactor = next;
    this.callbacks.onTabUpdated({ ...record.state });
    return next;
  }

  public toggleDevTools(): void {
    const record = this.getFocusedRecord();
    if (!record || !record.view || record.view.webContents.isDestroyed()) return;
    if (record.view.webContents.isDevToolsOpened()) {
      record.view.webContents.closeDevTools();
    } else {
      record.view.webContents.openDevTools({ mode: 'right' });
    }
  }

  public incrementBlockedCount(wc: WebContents): void {
    const id = this.getTabIdByWebContents(wc);
    if (!id) return;
    const record = this.tabs.get(id);
    if (!record) return;
    record.state.blockedCount += 1;
    this.callbacks.onTabUpdated({ ...record.state });
  }

  public findInPage(
    text: string,
    options?: { forward?: boolean; findNext?: boolean; matchCase?: boolean }
  ): void {
    const record = this.getFocusedRecord();
    if (!record || !record.view || record.view.webContents.isDestroyed()) return;
    if (!text) {
      record.view.webContents.stopFindInPage('clearSelection');
      this.callbacks.onFindResult({ activeMatchOrdinal: 0, matches: 0, finalUpdate: true });
      return;
    }
    record.view.webContents.findInPage(text, {
      forward: options?.forward ?? true,
      findNext: options?.findNext ?? false,
      matchCase: options?.matchCase ?? false
    });
  }

  public stopFindInPage(): void {
    const record = this.getFocusedRecord();
    if (!record || !record.view || record.view.webContents.isDestroyed()) return;
    record.view.webContents.stopFindInPage('clearSelection');
  }

  public async togglePictureInPicture(): Promise<boolean> {
    const record = this.getFocusedRecord();
    if (!record || record.isInternal || !record.view || record.view.webContents.isDestroyed()) {
      return false;
    }

    const script = `
      (async () => {
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
          return false;
        }
        const videos = Array.from(document.querySelectorAll('video'))
          .filter(v => v.readyState >= 1 && !v.disablePictureInPicture);
        if (videos.length === 0) return false;
        const target = videos.find(v => !v.paused) || videos[0];
        await target.requestPictureInPicture();
        return true;
      })().catch(() => false);
    `;

    try {
      const result = await record.view.webContents.executeJavaScript(script, true);
      return Boolean(result);
    } catch {
      return false;
    }
  }

  public showTabContextMenu(tabId: string): void {
    const record = this.tabs.get(tabId);
    if (!record) return;
    const idx = this.order.indexOf(tabId);
    const groupsList = this.getGroups();

    const groupSubmenu: Electron.MenuItemConstructorOptions[] = [
      {
        label: 'Новая группа...',
        click: () => this.createGroup(tabId)
      }
    ];

    if (groupsList.length > 0) {
      groupSubmenu.push({ type: 'separator' });
      for (const g of groupsList) {
        groupSubmenu.push({
          label: g.title,
          type: 'checkbox',
          checked: record.state.groupId === g.id,
          click: () => this.setTabGroup(tabId, g.id)
        });
      }
    }

    if (record.state.groupId) {
      groupSubmenu.push(
        { type: 'separator' },
        {
          label: 'Убрать из группы',
          click: () => this.setTabGroup(tabId, null)
        }
      );
    }

    const template: Electron.MenuItemConstructorOptions[] = [
      {
        label: 'Новая вкладка справа',
        click: () => this.createTab({ url: NORI_URLS.newtab, index: idx + 1, active: true })
      },
      {
        label: 'Дублировать вкладку',
        click: () => this.duplicateTab(tabId)
      },
      {
        label: 'Открыть рядом (Split View)',
        enabled: tabId !== this.activeTabId,
        click: () => this.toggleSplitView(tabId)
      },
      { type: 'separator' },
      {
        label: 'Группа вкладок',
        enabled: !record.state.pinned,
        submenu: groupSubmenu
      },
      {
        label: record.state.pinned ? 'Открепить вкладку' : 'Закрепить вкладку',
        click: () => this.updateTab({ tabId, pinned: !record.state.pinned })
      },
      {
        label: record.state.muted ? 'Включить звук' : 'Отключить звук',
        click: () => this.updateTab({ tabId, muted: !record.state.muted })
      },
      { type: 'separator' },
      {
        label: 'Перезагрузить',
        click: () => {
          if (!record.view) {
            this.wakeTab(record);
            this.layoutVisibleViews();
            this.callbacks.raiseOverlay();
            this.callbacks.onTabUpdated({ ...record.state });
            return;
          }
          if (!record.view.webContents.isDestroyed()) {
            record.view.webContents.reload();
          }
        }
      },
      {
        label: 'Восстановить закрытую вкладку',
        enabled: this.closedStack.size > 0,
        click: () => this.reopenClosedTab()
      },
      { type: 'separator' },
      {
        label: 'Усыпить вкладку',
        enabled: this.canDiscardRecord(record, true),
        click: () => this.discardTab(tabId, true)
      },
      {
        label: 'Усыпить неактивные вкладки',
        enabled: Array.from(this.tabs.values()).some((r) => this.canDiscardRecord(r, true)),
        click: () => this.discardInactiveTabs(true)
      },
      { type: 'separator' },
      {
        label: 'Закрыть вкладку',
        click: () => this.closeTab(tabId)
      },
      {
        label: 'Закрыть другие вкладки',
        enabled: this.order.length > 1,
        click: () => {
          const toClose = this.order.filter((id) => id !== tabId && !this.tabs.get(id)?.state.pinned);
          for (const id of toClose) this.closeTab(id);
        }
      }
    ];

    Menu.buildFromTemplate(template).popup({ window: this.win });
  }

  public updateViewportBounds(_rect: Rect): void {
    this.layoutVisibleViews();
  }

  public destroyAll(): void {
    if (this.sleepTimer) {
      clearInterval(this.sleepTimer);
      this.sleepTimer = null;
    }
    for (const record of this.tabs.values()) {
      if (record.view) {
        try {
          this.win.contentView.removeChildView(record.view);
        } catch {
          // ignore
        }
        if (!record.view.webContents.isDestroyed()) {
          record.view.webContents.close();
        }
      }
    }
    this.tabs.clear();
    this.groups.clear();
    this.order.length = 0;
    this.activeTabId = null;
  }

  private layoutVisibleViews(): void {
    const viewport = clampBounds(this.callbacks.getViewportRect());
    const primary = this.activeTabId ? this.tabs.get(this.activeTabId) ?? null : null;
    const secondary =
      this.splitView.enabled && this.splitView.secondaryTabId
        ? this.tabs.get(this.splitView.secondaryTabId) ?? null
        : null;

    for (const record of this.tabs.values()) {
      if (record !== primary && record !== secondary && record.view) {
        record.view.setVisible(false);
      }
    }

    if (primary?.view && secondary?.view && primary !== secondary) {
      const leftWidth = Math.max(120, Math.round(viewport.width * this.splitView.ratio - SPLIT_GAP / 2));
      const rightX = viewport.x + leftWidth + SPLIT_GAP;
      const rightWidth = Math.max(120, viewport.width - leftWidth - SPLIT_GAP);

      primary.view.setBounds({
        x: viewport.x,
        y: viewport.y,
        width: leftWidth,
        height: viewport.height
      });
      secondary.view.setBounds({
        x: rightX,
        y: viewport.y,
        width: rightWidth,
        height: viewport.height
      });

      primary.view.setVisible(true);
      secondary.view.setVisible(true);
      this.win.contentView.addChildView(primary.view);
      this.win.contentView.addChildView(secondary.view);
    } else if (primary?.view) {
      primary.view.setBounds(viewport);
      primary.view.setVisible(true);
      this.win.contentView.addChildView(primary.view);
    }
  }

  private createView(isInternal: boolean): WebContentsView {
    return new WebContentsView({
      webPreferences: {
        session: this.ses,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: true,
        ...(isInternal ? { preload: this.internalPreloadPath, spellcheck: false } : {})
      }
    });
  }

  private swapRecordView(record: TabRecord, resolvedUrl: string, needsInternal: boolean): void {
    const oldView = record.view;
    const newView = this.createView(needsInternal);

    record.view = newView;
    record.isInternal = needsInternal;
    record.state.isInternal = needsInternal;
    record.state.discarded = false;
    record.state.url = resolvedUrl;
    record.state.favicon = null;
    record.state.errorMessage = null;
    record.state.isLoading = true;
    record.state.security = getSecurityState(resolvedUrl);
    record.state.title = needsInternal ? getNoriPageTitle(resolvedUrl) : 'Загрузка...';
    record.state.canGoBack = false;
    record.state.canGoForward = false;
    record.state.blockedCount = 0;

    this.attachWebContentsListeners(record);

    const viewport = clampBounds(this.callbacks.getViewportRect());
    newView.setBounds(viewport);
    newView.setVisible(false);
    this.win.contentView.addChildView(newView);
    this.layoutVisibleViews();
    this.callbacks.raiseOverlay();

    if (oldView) {
      try {
        this.win.contentView.removeChildView(oldView);
      } catch {
        // ignore
      }
      if (!oldView.webContents.isDestroyed()) {
        oldView.webContents.close();
      }
    }

    void newView.webContents.loadURL(resolvedUrl);
    this.callbacks.onTabUpdated({ ...record.state });
  }

  private attachWebContentsListeners(record: TabRecord): void {
    const view = record.view;
    if (!view) return;
    const wc = view.webContents;

    const syncHistory = (): void => {
      if (wc.isDestroyed()) return;
      record.state.canGoBack = wc.navigationHistory.canGoBack();
      record.state.canGoForward = wc.navigationHistory.canGoForward();
    };

    const emitUpdate = (): void => {
      if (this.tabs.get(record.id) !== record) return;
      syncHistory();
      this.callbacks.onTabUpdated({ ...record.state });
    };

    wc.on('focus', () => {
      if (!this.splitView.enabled) return;
      if (record.id === this.activeTabId && this.splitView.activePane !== 'primary') {
        this.splitView.activePane = 'primary';
        this.callbacks.onStateChange();
      } else if (
        record.id === this.splitView.secondaryTabId &&
        this.splitView.activePane !== 'secondary'
      ) {
        this.splitView.activePane = 'secondary';
        this.callbacks.onStateChange();
      }
    });

    wc.setWindowOpenHandler(({ url }) => {
      if (url && !url.startsWith('javascript:')) {
        if (this.callbacks.onCreateWindowRequest && url === 'about:blank') {
          this.callbacks.onCreateWindowRequest(NORI_URLS.newtab);
        } else {
          this.createTab({ url, active: true });
        }
      }
      return { action: 'deny' };
    });

    wc.on('will-navigate', (event, url) => {
      const targetInternal = isNoriUrl(url);
      if (targetInternal !== record.isInternal) {
        event.preventDefault();
        this.swapRecordView(record, url, targetInternal);
      }
    });

    wc.on('did-start-loading', () => {
      record.state.isLoading = true;
      record.state.errorMessage = null;
      emitUpdate();
    });

    wc.on('did-stop-loading', () => {
      record.state.isLoading = false;
      if (!wc.isDestroyed()) {
        if (record.state.zoomFactor !== 1 && Math.abs(wc.getZoomFactor() - record.state.zoomFactor) > 0.01) {
          wc.setZoomFactor(record.state.zoomFactor);
        } else {
          record.state.zoomFactor = wc.getZoomFactor();
        }
        if (record.isInternal) {
          this.callbacks.onInternalThemeSync(wc);
        }
      }
      this.enforceAwakeTabLimit();
      emitUpdate();
    });

    wc.on('did-navigate', (_event, url) => {
      record.state.url = url;
      record.state.security = getSecurityState(url);
      record.state.errorMessage = null;
      record.state.blockedCount = 0;
      if (isNoriUrl(url)) {
        record.state.title = getNoriPageTitle(url);
        record.state.favicon = null;
      } else {
        this.callbacks.onVisitRecorded(url, record.state.title, record.state.favicon);
      }
      emitUpdate();
    });

    wc.on('did-navigate-in-page', (_event, url, isMainFrame) => {
      if (!isMainFrame) return;
      record.state.url = url;
      record.state.security = getSecurityState(url);
      emitUpdate();
    });

    wc.on('page-title-updated', (_event, title) => {
      if (record.isInternal) {
        record.state.title = getNoriPageTitle(record.state.url);
      } else if (title.trim()) {
        record.state.title = title.trim();
        this.callbacks.onVisitMetadataUpdated(record.state.url, record.state.title, undefined);
      }
      emitUpdate();
    });

    wc.on('page-favicon-updated', (_event, favicons) => {
      if (!record.isInternal && favicons.length > 0) {
        record.state.favicon = favicons[0];
        this.callbacks.onVisitMetadataUpdated(record.state.url, undefined, favicons[0]);
        emitUpdate();
      }
    });

    wc.on('found-in-page', (_event, result) => {
      this.callbacks.onFindResult({
        activeMatchOrdinal: result.activeMatchOrdinal,
        matches: result.matches,
        finalUpdate: result.finalUpdate
      });
    });

    wc.on('media-started-playing', () => {
      record.state.audible = true;
      emitUpdate();
    });

    wc.on('media-paused', () => {
      record.state.audible = false;
      emitUpdate();
    });

    wc.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
      if (!isMainFrame || errorCode === -3) return;
      record.state.isLoading = false;
      record.state.url = validatedURL || record.state.url;
      record.state.errorMessage = `${errorDescription} (${errorCode})`;
      emitUpdate();
    });

    wc.on('context-menu', (_event, params) => {
      const menuItems: Electron.MenuItemConstructorOptions[] = [];

      if (params.linkURL) {
        menuItems.push(
          {
            label: 'Открыть ссылку в новой вкладке',
            click: () => this.createTab({ url: params.linkURL, active: false })
          },
          {
            label: 'Открыть и перейти к вкладке',
            click: () => this.createTab({ url: params.linkURL, active: true })
          },
          { type: 'separator' }
        );
      }

      if (params.isEditable) {
        menuItems.push(
          { role: 'undo', label: 'Отменить' },
          { role: 'redo', label: 'Повторить' },
          { type: 'separator' },
          { role: 'cut', label: 'Вырезать' },
          { role: 'copy', label: 'Копировать' },
          { role: 'paste', label: 'Вставить' },
          { role: 'selectAll', label: 'Выделить всё' },
          { type: 'separator' }
        );
      } else if (params.selectionText) {
        menuItems.push(
          { role: 'copy', label: 'Копировать' },
          {
            label: `Найти «${params.selectionText.slice(0, 28)}»`,
            click: () => this.createTab({ url: params.selectionText, active: true })
          },
          { type: 'separator' }
        );
      }

      menuItems.push(
        {
          label: 'Назад',
          enabled: wc.navigationHistory.canGoBack(),
          click: () => wc.navigationHistory.goBack()
        },
        {
          label: 'Вперёд',
          enabled: wc.navigationHistory.canGoForward(),
          click: () => wc.navigationHistory.goForward()
        },
        {
          label: 'Перезагрузить',
          click: () => wc.reload()
        },
        { type: 'separator' },
        {
          label: 'Исследовать элемент',
          click: () => wc.inspectElement(params.x, params.y)
        }
      );

      Menu.buildFromTemplate(menuItems).popup({ window: this.win });
    });

    wc.on('preload-error', (_event, preloadPath, error) => {
      console.error(`[Nori] Tab preload error (${record.state.url}):`, preloadPath, error);
    });

    wc.on('before-input-event', (event, input) => {
      if (input.type === 'keyDown') {
        this.callbacks.onShortcut(input, event);
      }
    });
  }

  private countPinned(): number {
    let count = 0;
    for (const id of this.order) {
      if (this.tabs.get(id)?.state.pinned) count += 1;
    }
    return count;
  }

  private computeInsertIndex(requestedIndex: number | undefined, pinned: boolean): number {
    const pinnedCount = this.countPinned();
    if (typeof requestedIndex !== 'number') {
      return pinned ? pinnedCount : this.order.length;
    }
    const min = pinned ? 0 : pinnedCount;
    const max = pinned ? pinnedCount : this.order.length;
    return Math.max(min, Math.min(max, requestedIndex));
  }

  private normalizePinnedOrder(tabId: string): void {
    const currentIndex = this.order.indexOf(tabId);
    if (currentIndex === -1) return;
    this.order.splice(currentIndex, 1);

    let insertAt = 0;
    for (let i = 0; i < this.order.length; i += 1) {
      if (this.tabs.get(this.order[i])?.state.pinned) {
        insertAt = i + 1;
      }
    }

    this.order.splice(insertAt, 0, tabId);
  }
}
