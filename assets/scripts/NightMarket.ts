import {
  _decorator,
  Color,
  Component,
  EventKeyboard,
  EventTouch,
  Graphics,
  Input,
  input,
  KeyCode,
  Label,
  Node,
  sys,
  UITransform,
  view,
} from 'cc';
import { Game, Save, TAU, dishes, packageNames, restore, serializeSave } from './game';

const { ccclass, property } = _decorator;
const STORAGE_KEY = 'night_market_chef_save_v1';

@ccclass('NightMarket')
export class NightMarket extends Component {
  @property(Graphics)
  board: Graphics | null = null;

  @property(Label)
  hudLabel: Label | null = null;

  private save: Save = restore(null);
  private game: Game | null = null;
  private keys = new Set<KeyCode>();
  private joyActive = false;
  private joyOrigin = { x: 0, y: 0 };
  private joyDir = { x: 0, y: 0 };

  onLoad() {
    this.save = restore(sys.localStorage.getItem(STORAGE_KEY));
    if (!this.board) {
      const gNode = new Node('Board');
      gNode.addComponent(UITransform).setContentSize(750, 1334);
      this.board = gNode.addComponent(Graphics);
      this.node.addChild(gNode);
    }
    this.startRun();
    input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
    input.on(Input.EventType.KEY_UP, this.onKeyUp, this);
    input.on(Input.EventType.TOUCH_START, this.onTouchStart, this);
    input.on(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
    input.on(Input.EventType.TOUCH_END, this.onTouchEnd, this);
    input.on(Input.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
  }

  onDestroy() {
    input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
    input.off(Input.EventType.KEY_UP, this.onKeyUp, this);
    input.off(Input.EventType.TOUCH_START, this.onTouchStart, this);
    input.off(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
    input.off(Input.EventType.TOUCH_END, this.onTouchEnd, this);
    input.off(Input.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
  }

  startRun() {
    this.game = new Game(
      this.save,
      () => {},
      () => sys.localStorage.setItem(STORAGE_KEY, serializeSave(this.save))
    );
    const size = view.getVisibleSize();
    this.game.height = Math.max(900, Math.round((750 * size.height) / Math.max(1, size.width)));
  }

  private onKeyDown(e: EventKeyboard) {
    this.keys.add(e.keyCode);
    if (e.keyCode === KeyCode.SPACE && this.game && !this.game.result && !this.game.choices.length) {
      this.game.dash(this.joyDir.x, this.joyDir.y);
    }
    if (this.game && this.game.choices.length) {
      if (e.keyCode === KeyCode.KEY_R && this.game.rerolls > 0) {
        this.game.reroll();
        return;
      }
      const idx =
        e.keyCode === KeyCode.DIGIT_1 ? 0 : e.keyCode === KeyCode.DIGIT_2 ? 1 : e.keyCode === KeyCode.DIGIT_3 ? 2 : -1;
      if (idx >= 0 && this.game.choices[idx] !== undefined) {
        this.game.choose(this.game.choices[idx]);
      }
    }
  }

  private onKeyUp(e: EventKeyboard) {
    this.keys.delete(e.keyCode);
  }

  private onTouchStart(e: EventTouch) {
    const loc = e.getUILocation();
    this.joyActive = true;
    this.joyOrigin = { x: loc.x, y: loc.y };
    this.joyDir = { x: 0, y: 0 };
  }

  private onTouchMove(e: EventTouch) {
    if (!this.joyActive) return;
    const loc = e.getUILocation();
    const dx = loc.x - this.joyOrigin.x;
    const dy = this.joyOrigin.y - loc.y;
    const len = Math.hypot(dx, dy);
    this.joyDir = len > 6 ? { x: dx / len, y: dy / len } : { x: 0, y: 0 };
  }

  private onTouchEnd() {
    this.joyActive = false;
    this.joyDir = { x: 0, y: 0 };
  }

  update(dt: number) {
    if (!this.game || !this.board) return;
    let ix = this.joyActive ? this.joyDir.x : 0;
    let iy = this.joyActive ? this.joyDir.y : 0;
    if (this.keys.has(KeyCode.KEY_W) || this.keys.has(KeyCode.ARROW_UP)) iy -= 1;
    if (this.keys.has(KeyCode.KEY_S) || this.keys.has(KeyCode.ARROW_DOWN)) iy += 1;
    if (this.keys.has(KeyCode.KEY_A) || this.keys.has(KeyCode.ARROW_LEFT)) ix -= 1;
    if (this.keys.has(KeyCode.KEY_D) || this.keys.has(KeyCode.ARROW_RIGHT)) ix += 1;

    this.game.tick(Math.min(0.05, dt), ix, iy);
    this.renderBoard();

    if (this.hudLabel) {
      const g = this.game;
      const weaponSummary = g.weapons
        .map((lv, i) => (lv ? (lv === 6 ? packageNames[i] : `${dishes[i]}Lv${lv}`) : ''))
        .filter(Boolean)
        .join(' / ');
      const heatPct = g.fever > 0 ? 100 : Math.min(100, Math.floor((g.heat / Math.max(1, g.heatThreshold)) * 100));
      this.hudLabel.string = `耐心 ${Math.ceil(g.hp)}/${g.max} | 喂饱 ${g.fed} | 金币 ${g.coins} | 锅气 ${heatPct}%\n${weaponSummary}`;
    }
  }

  private renderBoard() {
    const g = this.game!;
    const pen = this.board!;
    const cx = g.player.x;
    const cy = g.player.y;
    pen.clear();

    // 地面残留（臭豆腐毒雾 / 红油火带 / 烤冷面酱痕 / 茶阵 / 糖丝带）
    for (const hz of g.hazards) {
      pen.fillColor =
        hz.kind === 'tofu'
          ? new Color(192, 132, 252, 95)
          : hz.kind === 'tea'
          ? new Color(134, 239, 172, 90)
          : hz.kind === 'sugar'
          ? new Color(255, 214, 90, 90)
          : new Color(255, 92, 48, 95);
      pen.circle(hz.x - cx, cy - hz.y, hz.r);
      pen.fill();
    }

    // 地面红油池 / 鸳鸯白汤池
    for (const q of g.shots.items) {
      if (q.kind !== 2) continue;
      pen.fillColor = q.mark === 1 ? new Color(245, 238, 220, 110) : new Color(220, 64, 32, 100);
      pen.circle(q.x - cx, cy - q.y, q.r);
      pen.fill();
    }

    // 掉落物躺在地上（分阶经验球/金币 + 增益柔和贴地光晕）
    for (const q of g.loot.items) {
      if (q.life <= 0) continue;
      if (q.kind === 5) {
        pen.fillColor = new Color(255, 198, 76, 65);
        pen.circle(q.x - cx, cy - q.y, 20);
        pen.fill();
        pen.fillColor = new Color(251, 146, 60, 255);
        pen.circle(q.x - cx, cy - q.y, 10);
        pen.fill();
        continue;
      }
      const isBig = q.power >= 8;
      pen.fillColor =
        q.kind === 0
          ? q.power >= 22
            ? new Color(192, 132, 252, 255)
            : isBig
            ? new Color(52, 211, 153, 255)
            : new Color(56, 189, 248, 255)
          : new Color(255, 212, 90, 255);
      pen.circle(q.x - cx, cy - q.y, isBig ? 10 : 7.5);
      pen.fill();
    }

    // 食客（区分已喂饱开心离场态与待喂食客）
    for (const e of g.guests.items) {
      if (e.leave > 0) {
        const alpha = Math.max(40, Math.min(220, Math.round((e.leave / 0.95) * 220)));
        pen.fillColor = new Color(255, 168, 198, alpha);
      } else {
        pen.fillColor = e.fire > 0 ? new Color(255, 59, 48, 255) : new Color(250, 204, 21, 255);
      }
      pen.circle(e.x - cx, cy - e.y, e.r);
      pen.fill();
      if (e.mark > 0 && e.leave <= 0) {
        pen.strokeColor = e.mark === 1 ? new Color(255, 214, 90, 230) : e.mark === 3 ? new Color(255, 214, 90, 255) : e.mark === 4 ? new Color(134, 239, 172, 255) : new Color(229, 77, 34, 255);
        pen.lineWidth = 3;
        pen.circle(e.x - cx, cy - e.y, e.r + 8);
        pen.stroke();
      }
    }

    // 小吃车
    pen.fillColor = new Color(255, 243, 219, 255);
    pen.roundRect(-30, -24, 60, 48, 12);
    pen.fill();

    // 环绕蒸笼
    pen.fillColor = new Color(226, 184, 123, 255);
    g.orbit((o) => {
      pen.circle(o.x - cx, cy - o.y, 18);
      pen.fill();
    });

    // 飞行投射物、茶柱与香气波
    for (const q of g.shots.items) {
      if (q.kind === 2) continue;
      if (q.kind === 5) {
        pen.strokeColor = new Color(251, 191, 36, 220);
        pen.lineWidth = 10;
        pen.moveTo(q.x - cx, cy - q.y);
        pen.lineTo(q.x + Math.cos(q.angle) * q.r - cx, cy - (q.y + Math.sin(q.angle) * q.r));
        pen.stroke();
      } else if (q.kind === 6) {
        pen.fillColor = new Color(74, 222, 128, 70);
        pen.circle(q.x - cx, cy - q.y, q.r);
        pen.fill();
      } else {
        pen.fillColor = q.kind === 7 ? new Color(255, 214, 90, 255) : new Color(255, 138, 61, 255);
        pen.circle(q.x - cx, cy - q.y, Math.max(8, q.r * 0.7));
        pen.fill();
      }
    }

    // 增益柔光点微透在人群之上（告别生硬竖直光条）
    for (const q of g.loot.items) {
      if (q.life <= 0 || q.kind !== 5) continue;
      pen.fillColor = new Color(255, 214, 90, 95);
      pen.circle(q.x - cx, cy - q.y + 18, 10);
      pen.fill();
      pen.fillColor = new Color(255, 248, 214, 210);
      pen.circle(q.x - cx, cy - q.y + 18, 4);
      pen.fill();
    }
    void TAU;
  }
}
