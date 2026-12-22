import { h } from './dom.ts';

export class Loading {
  private readonly bar = h('div', { class: 'bar' }, h('i', {}));
  private readonly root = h('div', { class: 'loading' }, this.bar);

  constructor(host: HTMLElement) { host.append(this.root); }

  progress(f: number): void { this.bar.style.setProperty('--done', f.toFixed(3)); }

  done(): void {
    this.root.classList.add('done');
    setTimeout(() => this.root.remove(), 1500);
  }

  fail(message: string): void { this.root.replaceChildren(h('p', {}, message)); }
}
