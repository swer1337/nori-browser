export interface ClosedTabEntry {
  url: string;
  title: string;
  index: number;
  pinned: boolean;
}

const MAX_CLOSED_TABS = 30;

export class ClosedTabsStack {
  private readonly items: ClosedTabEntry[] = [];

  public push(entry: ClosedTabEntry): void {
    if (!entry.url) return;
    this.items.push(entry);
    if (this.items.length > MAX_CLOSED_TABS) {
      this.items.shift();
    }
  }

  public pop(): ClosedTabEntry | undefined {
    return this.items.pop();
  }

  public get size(): number {
    return this.items.length;
  }
}
