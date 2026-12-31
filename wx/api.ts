/** 微信端界面与主循环共享的交互接口与弹窗枚举 */
import type { Game, Save } from '../assets/scripts/game';

export type Modal = null | 'city' | 'stall' | 'updates' | 'chef' | 'starter' | 'shop' | 'book' | 'rank' | 'age' | 'pause' | 'revive' | 'receipt' | 'receiptPreview';

export interface Prefs {
  starterIdx: number;
  difficultyIdx: number;
  muted: boolean;
  haptics?: boolean;
  music?: number;
  effects?: number;
  swipeDash?: boolean;
  smooth?: boolean;
}

export type RewardScene = 'revive' | 'double_coins' | 'reroll';

export interface Api {
  play(ev: any): void;
  unlockSound(): void;
  persistSave(): void;
  persistPrefs(): void;
  refreshMenu(): void;
  startRun(): void;
  continueNight?(): void;
  goHome(openShopAfter?: boolean): void;
  openModal(m: Modal): void;
  closeModal(): void;
  toggleMute(): void;
  openPause(): void;
  closePause(): void;
  settleFromPause(): void;
  requestReward(scene: RewardScene, onGrant: () => void): void;
  shareResult(title: string): void;
  requestReroll(): void;
  commitChoice(cid: number): void;
  skipVictory(): void;
  openReceiptPreview(): void;
  saveReceiptToAlbum(): void;
  shareReceipt(): void;
  save: Save;
  game: Game | null;
  prefs: Prefs;
}
