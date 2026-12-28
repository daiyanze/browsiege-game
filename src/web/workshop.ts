// The AI workshop: a sentence goes in, a mod for the popup tide comes out. It asks an AI for the
// mod's text, tries the text out (trial.ts), and hands back what is wrong until it is right or the
// tries are used up. It does not know which AI it talks to: the page passes in `ask`.
//
// The AI reads the same files as a human author: api.ts, check.ts and two of our samples. So a
// change to the interface reaches it with the next build.
import { API, CHECK, EXAMPLES, SAMPLE, TRIAL } from 'virtual:guide';
import { BOOSTS, FOES, PLAYER, STARTERS, WAVES, WEAPONS } from '../game/tide/data';
import type { Report } from './trial';

export interface Turn { role: 'user' | 'assistant'; content: string }
/** Resolves with the whole answer. `onText` gets all of it so far. */
export type Ask = (turns: Turn[], o: { onText: (text: string) => void; signal: AbortSignal }) => Promise<{ text: string; truncated: boolean }>;

export type Stage =
  | { at: 'write'; go: number; text: string }
  | { at: 'try'; go: number }
  | { at: 'wrong'; go: number; wrong: string[] };

export interface Made {
  /** The whole mod, ready to be played or saved as a file. */
  text: string;
  /** What the AI said about it. */
  note: string;
  report: Report;
  tries: number;
}

export interface MakeOptions {
  wish: string;
  /** A mod to change instead of making a new one. */
  from?: string;
  /** What went wrong while it was played. */
  broke?: string;
  signal: AbortSignal;
  onStage?: (s: Stage) => void;
}

/** `kind`: the AI would not or could not, or it never got it right. */
export class WorkshopError extends Error {
  constructor(readonly kind: 'declined' | 'wrong', message: string, readonly wrong: string[] = []) {
    super(message);
  }
}

/**
 * Things only players in China know. The game is for every country, so the guide forbids them and
 * this catches the usual ones. It is no full list: the guide's rule is what counts.
 */
const LOCAL = /红包|平头哥|包邮|抢沙发|水军|吃瓜|火钳刘明|全家桶|双十一|双11|春运|广场舞|朋友圈|微信|支付宝|淘宝|拼多多|抖音|小红书|red envelope|wechat|alipay|taobao/gi;
export const localWords = (code: string): string[] => [...new Set(code.match(LOCAL) ?? [])];

const TRIES = 3;
/** The trial takes well under a second. Longer than this means a loop without an end. */
const TRIAL_MS = 8000;

// AIs draw well and count badly. This evens out the rows of a picture, so that a missing dot does
// not cost another round. It becomes part of the mod's text.
const ART = `const art = (colors, scale, ...frames) => {
  const cut = frames.map((f) => f.split('\\n').map((r) => r.trim()).filter(Boolean).slice(-64).map((r) => [...r].slice(0, 64).map((c) => (Object.hasOwn(colors, c) ? c : '.')).join('')));
  const w = Math.max(1, ...cut.flat().map((r) => r.length));
  const h = Math.max(1, ...cut.map((f) => f.length));
  return { colors, scale, frames: cut.map((f) => [...Array.from({ length: h - f.length }, () => ''), ...f].map((r) => r.padEnd(w, '.'))) };
};`;
const HEAD = `// 弹窗潮 Mod，由 AI 工坊制作。\n{\n${ART}\n`;
const TAIL = '\n}\n';

/** In a block, so that its names never clash with those of the page it runs in. */
export const wrap = (code: string): string => HEAD + code.trim() + TAIL;
export const unwrap = (text: string): string => (text.startsWith(HEAD) && text.endsWith(TAIL) ? text.slice(HEAD.length, -TAIL.length) : text);

const table = (o: Record<string, object>): string => Object.entries(o).map(([id, v]) => `${id} ${JSON.stringify(v)}`).join('\n');

export function guide(): string {
  const waves = WAVES.map((w, i) => `${i + 1}: ${w.secs} 秒 ${JSON.stringify(w.foes)}`).join('\n');
  return `你在给网页小游戏“弹窗潮”做 Mod。玩家用一句话说想要什么，你写出一个能直接运行的 Mod。

游戏：俯视角射击生存，敌人是各种弹窗和网页广告，主角是一只蜜獾，走位躲避，武器自动开火。打死敌人掉“字节”，每波之间在商店花字节买武器和物品。语气轻松，笑点来自各国网民都遇到过的上网烦恼。场地大约 1360×820（电脑）或 520×860（手机），主角高约 50 像素，小弹窗宽 36 像素。

# 怎么回答
先用一两句中文告诉玩家你做了什么、怎么打它。要求里有接口做不到的部分，就说清楚哪部分做不到、换成了什么。然后给一个 \`\`\`js 代码块，里面是完整的 Mod。代码块之外不要再写别的。
完全做不到、或者不适合放进游戏的要求，只用一句话说明原因，不给代码块。

# 必须遵守
- 代码是普通脚本，调用 Browsiege.mod({...}) 恰好一次。api 写 1，version 写 '1.0.0'。没有 import，不能联网，读不到网页。
- 能用的字段和函数只有下面 api.ts 里的，数值范围以 check.ts 为准，多写一个键都会被拒绝。文字只写简体中文字符串就行。
- 随机一律用 game.random()、game.between()、game.pick()。
- 循环必须有明确的终点。step() 每秒跑 60 次，里面用计时器控制节奏，不要每一步都生成子弹或敌人。
- 图一律用现成的 art(colors, scale, 帧1, 帧2) 画，它返回 Picture，会补齐每行的长度。帧是反引号字符串，每行一排像素，“.” 是透明。不要自己写 frames。例：
  art({ k: '#0b0f1a', p: '#7b3fe4', w: '#ffffff' }, 3, \`
    ..kkkk..
    .kppppk.
    kpwppwpk
    .kppppk.
    .k....k.\`)
- 图要认得出来：深色 #0b0f1a 描边，颜色鲜明，有眼睛和表情，左右对称，敌人给两帧，腿脚交替。普通敌人约 16×16、scale 2；首领约 32×28、scale 4；物品和武器约 16×12。武器朝右，只要一帧。

# 要让玩家马上看到
- 新武器一律 starter: true，开局就能选。
- 新敌人在第 1 波就要出现（waves 里写 1），之后的波次也写上几个。
- 首领就是一个 heavy: true 的敌人，不写 waves，在 on.waveStart 里判断 game.wave === 1，用 game.after(2.5, ...) 生成，同时 game.banner() 报名字。血量 500 到 1200。出场那一波用 numbers.waves 改成 60 秒、小弹窗 12 个左右，否则时间一到它就消失了。首领要有两三种招式，放招前用 game.text() 或停顿给玩家反应时间，半血后变强。之后每隔 5 波再来一次，血量会随波数自动增长。
- 新物品价格 12 到 25。工坊会让它第一次进商店就摆上来。
- 新规则从第 1 波就生效，并在 on.runStart 或 waveStart 用 game.banner() 告诉玩家。

# 各国玩家都要看得懂
- 名字、台词、图案和玩法不能依赖只有中国才有的东西：节日习俗、平台和品牌、网络流行语、促销说法都算，比如红包、包邮、双十一、水军、吃瓜群众。判断方法：翻成英语后不加解释，别国玩家能不能马上明白。
- 用各国都有的：弹窗、广告、Cookie 提示、订阅扣费、验证码、垃圾邮件、优惠券、更新重启、断网、快递箱、披萨。
- 玩家的要求里有这类东西，就保留玩法，换成各国都懂的样子，并在说明里讲一句换成了什么。例如“红包雨”可以做成满天掉信的垃圾邮件。
- 主角叫“蜜獾”，不要用别的名字。

# 好玩的分寸
- 玩家 ${JSON.stringify(PLAYER)}。新东西的强度参照下面的原版数值，新武器每秒伤害和起手武器差不多，可以靠独特的效果取胜。
- 敌人子弹速度 100 到 200，伤害 5 到 10，要留出能躲的空隙。
- 抓住要求里最有意思的一点做到位，不要堆很多平庸的东西。没要求的就别加。

原版敌人：
${table(FOES)}
原版武器（起手可选 ${STARTERS.join('、')}）：
${table(WEAPONS)}
原版物品的价格和上限：
${table(Object.fromEntries(Object.entries(BOOSTS).map(([id, b]) => [id, { price: b.price, max: b.max }])))}
原版波次：
${waves}

# api.ts
\`\`\`ts
${API}
\`\`\`

# check.ts
\`\`\`ts
${CHECK}
\`\`\`

# 两个写好的例子（它们自己写 frames 和五种语言，你用 art() 和中文就行）
${EXAMPLES.map((e) => '```js\n' + e + '\n```').join('\n')}`;
}

/** Takes the mod out of an answer. */
export function codeOf(answer: string): { code: string | null; note: string } {
  const blocks = [...answer.matchAll(/```[a-z]*\s*\n([\s\S]*?)```/gi)].filter((m) => m[1].includes('Browsiege.mod('));
  const best = blocks[blocks.length - 1];
  if (!best) return { code: null, note: answer.trim() };
  return { code: best[1].trim(), note: answer.slice(0, best.index).trim() };
}

const POLICY = "default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:";

/** Runs the mod in a worker in a frame that is cut off from this page. Both are gone afterwards. */
export function tryOut(text: string, signal?: AbortSignal): Promise<Report> {
  const fail = (wrong: string): Report => ({ wrong: [wrong], id: '', name: '', about: '', things: [], numbers: false, hooks: [] });
  return new Promise((done, stop) => {
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.hidden = true;
    const before = TRIAL.trim() + '\n';
    const skip = before.split('\n').length - 1 + (text.startsWith(HEAD) ? HEAD.split('\n').length - 1 : 0);
    const source = JSON.stringify(`${before}${text}\n;browsiegeTrial();`).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    frame.srcdoc = `<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="${POLICY}"><script>{
      const say = (m) => parent.postMessage({ browsiegeTrial: m }, '*');
      try {
        const w = new Worker(URL.createObjectURL(new Blob([${source}], { type: 'text/javascript' })));
        const end = setTimeout(() => { w.terminate(); say({ hang: true }); }, ${TRIAL_MS});
        w.onmessage = (e) => { clearTimeout(end); w.terminate(); say({ report: String(e.data) }); };
        w.onerror = (e) => { clearTimeout(end); w.terminate(); e.preventDefault(); say({ error: e.message || 'the script could not be loaded', line: e.lineno || 0 }); };
      } catch (err) { say({ error: 'no worker: ' + err.message, line: 0 }); }
    }</script>`;
    const end = (r: Report | null): void => {
      clearTimeout(late);
      window.removeEventListener('message', listen);
      signal?.removeEventListener('abort', cancel);
      frame.remove();
      if (r) done(r);
      else stop(new DOMException('stopped', 'AbortError'));
    };
    const cancel = () => end(null);
    const listen = (e: MessageEvent): void => {
      const m = e.source === frame.contentWindow && e.data?.browsiegeTrial;
      if (!m) return;
      if (m.hang) return end(fail(`the mod did not come to an end in ${TRIAL_MS / 1000} seconds: a loop never stops`));
      if (m.error) return end(fail(m.line > skip ? `${m.error} (line ${m.line - skip})` : String(m.error)));
      try {
        end(JSON.parse(m.report) as Report);
      } catch {
        end(fail('the mod sent something else than a report'));
      }
    };
    const late = setTimeout(() => end(fail('the trial did not answer')), TRIAL_MS + 4000);
    if (signal?.aborted) return cancel();
    signal?.addEventListener('abort', cancel);
    window.addEventListener('message', listen);
    document.body.append(frame);
  });
}

export async function make(ask: Ask, o: MakeOptions): Promise<Made> {
  const task = o.from
    ? `这是玩家现在的 Mod（art() 已经有了，不用再写）：\n\`\`\`js\n${unwrap(o.from)}\n\`\`\`\n${o.broke ? `玩的时候报错：${o.broke}\n修好它，别的不要变。` : `玩家想改：${o.wish}\n给出改好的完整 Mod，id 不变，没提到的地方不要动。`}`
    : `玩家想要：${o.wish}`;
  const turns: Turn[] = [{ role: 'user', content: `${guide()}\n\n# 这次的要求\n${task}` }];
  let wrong: string[] = [];
  for (let go = 1; go <= TRIES; go++) {
    o.onStage?.({ at: 'write', go, text: '' });
    const { text: answer, truncated } = await ask(turns, { signal: o.signal, onText: (text) => o.onStage?.({ at: 'write', go, text }) });
    const { code, note } = codeOf(answer);
    if (!code && !truncated && !answer.includes('Browsiege.mod(')) throw new WorkshopError('declined', note);
    if (code) {
      o.onStage?.({ at: 'try', go });
      const text = wrap(code);
      const report = await tryOut(text, o.signal);
      const local = localWords(code);
      if (local.length) report.wrong.push(`只有中国玩家才懂的词：${local.join('、')}。换成各国玩家都懂的东西，注释里也不要出现`);
      if (!report.wrong.length) return { text, note, report, tries: go };
      wrong = report.wrong;
    } else wrong = ['the answer was cut off before the code ended: write a shorter mod'];
    o.onStage?.({ at: 'wrong', go, wrong });
    turns.push(
      { role: 'assistant', content: answer },
      { role: 'user', content: `这个 Mod 没通过检查：\n${wrong.map((w) => '- ' + w).join('\n')}\n改好这些问题，照原来的格式重新给出说明和完整的代码块。` },
    );
  }
  throw new WorkshopError('wrong', `after ${TRIES} tries`, wrong);
}

(globalThis as unknown as { BrowsiegeWorkshop: unknown }).BrowsiegeWorkshop = { make, tryOut, wrap, unwrap, codeOf, guide, localWords, sample: wrap(SAMPLE) };
