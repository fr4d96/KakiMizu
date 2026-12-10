import { QUEST_XP, type Quest } from '../lib/game';

export function Quests({ quests, name }: { quests: Quest[]; name: string }) {
  const done = quests.filter((q) => q.done).length;
  return (
    <section className="card panel quests">
      <div className="panel-head">
        <h3>📜 Daily quests</h3>
        <span className="pill">{done}/{quests.length}</span>
      </div>
      <ul>
        {quests.map((q) => (
          <li key={q.id} className={q.done ? 'done' : ''}>
            <span className="q-ico">{q.icon}</span>
            <span className="q-title">{q.title}</span>
            <span className="q-prog">{q.done ? '✓' : q.progress}</span>
            <span className="q-xp">+{QUEST_XP} XP</span>
          </li>
        ))}
      </ul>
      {done === quests.length && <p className="q-all">All quests cleared! {name} is proud of you 💙</p>}
    </section>
  );
}
