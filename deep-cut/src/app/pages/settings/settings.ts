import { Component, inject, signal } from '@angular/core';
import { SettingsService } from '../../core/settings.service';
import { Settings as SettingsModel } from '../../core/models';

@Component({
  selector: 'app-settings',
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
})
export class Settings {
  private svc = inject(SettingsService);
  protected readonly s = this.svc.settings;
  protected readonly status = signal('');

  protected readonly timerOptions = [
    { value: 20, label: '20 seconds', note: 'Speed round' },
    { value: 30, label: '30 seconds', note: 'Standard' },
    { value: 60, label: '60 seconds', note: 'Relaxed' },
    { value: 0, label: 'No timer', note: 'Take as long as you need' },
  ];

  protected readonly toggles: { key: keyof SettingsModel; label: string; desc: string }[] = [
    { key: 'announceTimer', label: 'Announce time warnings', desc: 'Screen readers hear “10 seconds left” and “5 seconds left” during timed prompts.' },
    { key: 'reducedMotion', label: 'Reduce motion', desc: 'Turns off slide-in animations, loading shimmer and carousel scrolling effects. Defaults to your device setting.' },
    { key: 'highContrast', label: 'High contrast', desc: 'Pure black background, white text and outlines around every card and button.' },
    { key: 'largeText', label: 'Larger text', desc: 'Scales all text and controls up by about 20%.' },
  ];

  protected setName(v: string) {
    this.svc.update({ name: v.slice(0, 30) });
  }

  protected setTimer(v: number) {
    this.svc.update({ timerSeconds: v });
    this.status.set(`Saved. Timer set to ${v ? v + ' seconds' : 'off'}.`);
  }

  protected toggle(key: keyof SettingsModel, label: string) {
    const next = !this.s()[key];
    this.svc.update({ [key]: next } as Partial<SettingsModel>);
    this.status.set(`Saved. ${label} ${next ? 'on' : 'off'}.`);
  }

  protected reset() {
    this.svc.reset();
    this.status.set('Settings reset to defaults.');
  }
}
