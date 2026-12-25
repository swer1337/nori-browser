import { useEffect, useState } from 'react';
import type {
  BookmarkEditOverlayPayload,
  BookmarkFolderOverlayPayload,
  OmniboxOverlayPayload,
  OverlayState,
  SiteInfoOverlayPayload,
  TabGroupOverlayPayload
} from '@shared/types/overlay';
import { BookmarkEditOverlay } from './panels/BookmarkEditOverlay';
import { BookmarkFolderPopover } from './panels/BookmarkFolderPopover';
import { BrowserMenuPopover } from './panels/BrowserMenuPopover';
import { CommandPalette } from './panels/CommandPalette';
import { DownloadsPopover } from './panels/DownloadsPopover';
import { ExtensionsPopover } from './panels/ExtensionsPopover';
import { FindInPageBar } from './panels/FindInPageBar';
import { OmniboxDropdown } from './panels/OmniboxDropdown';
import { SiteInfoPopover } from './panels/SiteInfoPopover';
import { TabGroupPopover } from './panels/TabGroupPopover';

const INITIAL_STATE: OverlayState = {
  kind: 'none',
  bounds: null,
  payload: null
};

export function App() {
  const [state, setState] = useState<OverlayState>(INITIAL_STATE);

  useEffect(() => {
    const api = window.noriShell;
    if (!api) return;
    void api.getOverlayState().then((initial) => setState(initial));
    return api.onOverlayState((next) => {
      setState(next);
    });
  }, []);

  if (state.kind === 'omnibox' && state.payload) {
    return <OmniboxDropdown payload={state.payload as OmniboxOverlayPayload} />;
  }

  if (state.kind === 'find') {
    return <FindInPageBar />;
  }

  if (state.kind === 'downloads') {
    return <DownloadsPopover />;
  }

  if (state.kind === 'bookmark-folder' && state.payload) {
    return <BookmarkFolderPopover payload={state.payload as BookmarkFolderOverlayPayload} />;
  }

  if (state.kind === 'bookmark-edit' && state.payload) {
    return <BookmarkEditOverlay payload={state.payload as BookmarkEditOverlayPayload} />;
  }

  if (state.kind === 'site-info' && state.payload) {
    return <SiteInfoPopover payload={state.payload as SiteInfoOverlayPayload} />;
  }

  if (state.kind === 'extensions') {
    return <ExtensionsPopover />;
  }

  if (state.kind === 'tab-group' && state.payload) {
    return <TabGroupPopover payload={state.payload as TabGroupOverlayPayload} />;
  }

  if (state.kind === 'command-palette') {
    return <CommandPalette />;
  }

  if (state.kind === 'browser-menu') {
    return <BrowserMenuPopover />;
  }

  return null;
}
