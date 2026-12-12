import { Coin } from '../../components/ShopSheet';
import { monthName } from '../lib/dates';
import { CLOSE_COINS, QUEST_COINS, type Mood, type Quest, type Run, type Streak } from '../lib/game';

/** The coin jar. Its coins rise as the month's money is spent; its face follows the pace. */
export function Jar({ mood, fill }: { mood: Mood; fill: number }) {
  const top = 96 - Math.round(Math.min(1, Math.max(0, fill)) * 66);
  const coins = [];
  for (let y = 96, i = 0; y > top; y -= 8, i++) coins.push(<ellipse key={y} cx={46 + (i % 2) * 4} cy={y} rx="20" ry="5" fill="#ffd23f" stroke="#1b1653" strokeWidth="2" />);
  return (
    <svg className={`g-jar ${mood}`} viewBox="0 0 96 104" aria-hidden="true">
      <defs>
        <clipPath id="g-jar-clip"><path d="M24 22 q-4 0 -4 8 v62 q0 8 8 8 h40 q8 0 8 -8 v-62 q0 -8 -4 -8z" /></clipPath>
      </defs>
      <rect x="30" y="6" width="36" height="12" rx="4" fill="#3a9c82" stroke="#1b1653" strokeWidth="3" />
      <path d="M24 22 q-4 0 -4 8 v62 q0 8 8 8 h40 q8 0 8 -8 v-62 q0 -8 -4 -8z" fill="#e9fbf4" stroke="#1b1653" strokeWidth="3" />
      <g clipPath="url(#g-jar-clip)">{coins}</g>
      {mood === 'over' ? (
        <path d="M33 60 l8 6 M41 60 l-8 6 M55 60 l8 6 M63 60 l-8 6" stroke="#1b1653" strokeWidth="3" strokeLinecap="round" />
      ) : (
        <>
          <circle cx="37" cy="63" r="4" fill="#1b1653" /><circle cx="59" cy="63" r="4" fill="#1b1653" />
          <circle cx="38.5" cy="61.5" r="1.3" fill="#fff" /><circle cx="60.5" cy="61.5" r="1.3" fill="#fff" />
        </>
      )}
      {mood === 'calm' && <path d="M40 74 q8 8 16 0" stroke="#1b1653" strokeWidth="3" fill="none" strokeLinecap="round" />}
      {mood === 'close' && <path d="M40 77 h16" stroke="#1b1653" strokeWidth="3" strokeLinecap="round" />}
      {mood === 'over' && <ellipse cx="48" cy="77" rx="5" ry="6" fill="#1b1653" />}
      <circle cx="28" cy="72" r="4" fill="#ff9db8" opacity="0.7" /><circle cx="68" cy="72" r="4" fill="#ff9db8" opacity="0.7" />
      {mood !== 'calm' && <path className="g-sweat" d="M72 40 q5 8 0 12 q-5 -4 0 -12z" fill="#7fd8ff" stroke="#1b1653" strokeWidth="2" />}
      {mood === 'calm' && <path className="g-sparkle" d="M80 18 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z" fill="#ffd23f" stroke="#1b1653" strokeWidth="1.5" />}
    </svg>
  );
}

const PILL: Record<Mood, string> = { calm: 'On pace', close: 'Close', over: 'Over limit' };

/** Jar + speech bubble, at the top of the month summary card. */
export function RunRow({ run, line }: { run: Run; line: string }) {
  return (
    <div className="g-run">
      <Jar mood={run.mood} fill={run.spent / run.limit} />
      <div className="g-bubble">
        <span className={`g-mood ${run.mood}`}>{run.finished ? 'Final' : PILL[run.mood]}</span>
        <span className="sensitive">{line}</span>
      </div>
    </div>
  );
}

type QuestsProps = {
  month: string;
  quests: Quest[];
  streak: Streak;
  coins: number;
  current: boolean;
  daysLeft: number;
  closed: boolean;
  canClose: boolean;
  onClose: () => void;
  onPlan: () => void;
  onMap: () => void;
};

/** This month's three quests, the streak, the wallet, and the "I've logged everything" button. */
export function QuestsCard({ month, quests, streak, coins, current, daysLeft, closed, canClose, onClose, onPlan, onMap }: QuestsProps) {
  const done = quests.filter((q) => q.done).length;
  const name = monthName(month, true).split(' ')[0];
  return (
    <section className="b-card g-quests" aria-label={`${name} quests`}>
      <div className="g-qhead">
        <div>
          <h2>{name} quests</h2>
          <p className="b-foot">{current ? `${daysLeft} day${daysLeft === 1 ? '' : 's'} left · ` : ''}+{QUEST_COINS} <Coin small /> each</p>
        </div>
        <div className="g-chips">
          <span className="g-chip" title="Months logged in a row" aria-label={`${streak.months} months logged in a row`}>🔥 {streak.months}</span>
          <span className="g-chip" aria-label={`${coins} coins`}><Coin small /> {coins.toLocaleString()}</span>
        </div>
      </div>
      <ul className="g-qlist">
        {quests.map((q) => {
          const body = (
            <>
              <span className="g-qic" aria-hidden="true">{q.icon}</span>
              <span className="g-qtx">{q.title}</span>
              <span className="g-qst">{q.progress}</span>
            </>
          );
          return (
            <li key={q.id} className={`g-q${q.done ? ' done' : ''}`}>
              {q.id === 'limit' && q.progress === 'Not set' ? <button className="g-qbtn" onClick={onPlan}>{body}</button> : body}
            </li>
          );
        })}
      </ul>
      {canClose && (
        <button className="g-close" onClick={onClose} disabled={closed}>
          {closed ? `✅ ${name} logged` : <>✅ I've logged everything for {name} <span className="g-close-coins">+{CLOSE_COINS} <Coin small /></span></>}
        </button>
      )}
      <div className="g-qfoot">
        <span>
          {streak.months
            ? `🔥 ${streak.months} month${streak.months === 1 ? '' : 's'} logged in a row.${streak.current ? '' : ` Log something in ${name} to make it ${streak.months + 1}.`}`
            : `Log something in ${name} to start a streak.`}
        </span>
        <button className="b-link" onClick={onMap}>{done}/3 · Map ›</button>
      </div>
    </section>
  );
}

/** Shown in the first days of a month until last month's report is opened. */
export function ReportBanner({ month, onOpen }: { month: string; onOpen: () => void }) {
  return (
    <button className="g-banner" onClick={onOpen}>
      <span aria-hidden="true">✨</span>
      <span>Your {monthName(month, true).split(' ')[0]} report is ready</span>
      <span aria-hidden="true">›</span>
    </button>
  );
}
