// Tilpass widgeten her. size skalerer hele kortet (1 er standard).
const settings = {
  top: 48,
  left: 28,
  size: 1,
};

const weekdays = ['Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag', 'Søndag'];
const months = [
  'januar', 'februar', 'mars', 'april', 'mai', 'juni',
  'juli', 'august', 'september', 'oktober', 'november', 'desember',
];
const dayMs = 86400000;

const mondayIndex = (date) => (date.getUTCDay() + 6) % 7;
const calendarDate = (year, month, day) => new Date(Date.UTC(year, month, day));

function isoWeek(date) {
  // Torsdagen avgjør hvilket år ISO-uken tilhører.
  const thursday = new Date(date.getTime() + (3 - mondayIndex(date)) * dayMs);
  const januaryFirst = calendarDate(thursday.getUTCFullYear(), 0, 1);
  return 1 + Math.floor((thursday - januaryFirst) / (7 * dayMs));
}

function monthRows(today) {
  const year = today.getUTCFullYear();
  const month = today.getUTCMonth();
  const first = calendarDate(year, month, 1);
  const offset = mondayIndex(first);
  const lastDay = calendarDate(year, month + 1, 0).getUTCDate();
  return Array.from({ length: Math.ceil((offset + lastDay) / 7) }, (_, row) =>
    Array.from({ length: 7 }, (_, column) =>
      calendarDate(year, month, 1 - offset + row * 7 + column)
    )
  );
}

function localToday() {
  const now = new Date();
  return calendarDate(now.getFullYear(), now.getMonth(), now.getDate());
}

const themes = {
  sage: { label: 'Salvie', accent: '#a8d9bc' },
  ocean: { label: 'Havblå', accent: '#a9d4f5' },
  plum: { label: 'Plomme', accent: '#e6bce5' },
};
const storageKey = 'no.desktop-calendar.preferences.v1';
const defaults = { theme: 'sage', entries: [] };

function readPreferences() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(storageKey));
    if (stored && Array.isArray(stored.entries) && Object.prototype.hasOwnProperty.call(themes, stored.theme)) {
      return stored;
    }
  } catch (error) {
    return { ...defaults, storageError: 'Kunne ikke lese lokale kalenderdata.' };
  }
  return defaults;
}

function savePreferences(state, update, ui = {}) {
  const { theme, entries, storageError } = readPreferences();
  if (storageError) return { ...state, storageError };
  const preferences = { theme, entries, ...update({ theme, entries }) };
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(preferences));
    return { ...state, ...preferences, ...ui, storageError: null };
  } catch (error) {
    return { ...state, storageError: 'Kunne ikke lagre endringene lokalt.' };
  }
}

const dateKey = (date) => date.toISOString().slice(0, 10);
const formatDay = (date) =>
  `${weekdays[mondayIndex(date)]} ${date.getUTCDate()}. ${months[date.getUTCMonth()]}`;

function entriesForDay(entries, date) {
  const key = dateKey(date);
  return entries.filter((entry) => {
    if (entry.type === 'event') return entry.date === key;
    // Marker skuddårsbursdager 28. februar i år uten 29. februar.
    const anniversary = entry.date === '02-29' && calendarDate(date.getUTCFullYear(), 2, 0).getUTCDate() === 28
      ? '02-28' : entry.date;
    return key.slice(5) === anniversary && (!entry.birthYear || date.getUTCFullYear() >= entry.birthYear);
  });
}

export const initialState = readPreferences();
export const refreshFrequency = 30000;
export const command = (dispatch) => dispatch({ type: 'TICK', today: localToday() });

export function updateState(event, state = initialState) {
  switch (event.type) {
    case 'TICK':
      return { ...state, ...readPreferences(), today: event.today };
    case 'SELECT':
      return { ...state, selected: event.date, draft: null };
    case 'MONTH':
      return { ...state, shownMonth: event.date, selected: event.date, draft: null };
    case 'TODAY':
      return { ...state, shownMonth: null, selected: null, draft: null };
    case 'SETTINGS':
      return { ...state, settingsOpen: !state.settingsOpen };
    case 'THEME':
      return savePreferences(state, () => ({ theme: event.theme }), { settingsOpen: false });
    case 'DRAFT':
      return { ...state, draft: event.draft, storageError: null };
    case 'ADD':
      return savePreferences(state, ({ entries }) => ({ entries: [...entries, event.entry] }), { draft: null });
    default:
      return state;
  }
}

// Del kalenderens plassering med oppgavewidgeten i samme skrivebordsvisning.
let layoutObserver;
function observeCalendarLayout(card) {
  if (layoutObserver) layoutObserver.disconnect();

  const style = document.documentElement.style;
  if (!card) {
    style.removeProperty('--mac-calendar-bottom');
    style.removeProperty('--mac-calendar-left');
    return;
  }

  const publishLayout = () => {
    const bounds = card.getBoundingClientRect();
    style.setProperty('--mac-calendar-bottom', `${bounds.bottom}px`);
    style.setProperty('--mac-calendar-left', `${bounds.left}px`);
  };

  publishLayout();
  layoutObserver = new ResizeObserver(publishLayout);
  layoutObserver.observe(card);
}

export const className = `
  top: ${settings.top}px;
  left: ${settings.left}px;
  width: 288px;
  transform: scale(${settings.size});
  transform-origin: top left;
  font: 13px -apple-system, BlinkMacSystemFont, sans-serif;
  font-variant-numeric: tabular-nums;

  .card {
    --surface: #f7f8f2;
    --panel: #e9eee5;
    --ink: #222821;
    --muted: #56645b;
    --line: #c9d3c9;
    --mark: #315847;
    --accent: ${themes.sage.accent};
    color: var(--ink);
    background: var(--surface);
    padding: 16px 18px 14px;
    border: 1px solid var(--line);
    border-radius: 20px;
    box-shadow: 0 10px 28px rgba(20, 29, 24, .16);
    max-height: calc(100vh - ${settings.top + 24}px);
    box-sizing: border-box;
    overflow: auto;
  }
  :root:has([data-mac-todo]) & .card {
    max-height: calc((100vh - ${settings.top + 146}px) / ${settings.size});
  }
  :root:has([data-mac-todo]):has([data-mac-retail-sale]) & .card {
    max-height: calc(min(52vh, 100vh - ${settings.top + 274}px) / ${settings.size});
  }
  .card.ocean {
    --surface: #f0f7fc; --panel: #dfedf7; --ink: #142c40;
    --muted: #405d74; --line: #bfd0df; --mark: #24577e; --accent: ${themes.ocean.accent};
  }
  .card.plum {
    --surface: #faf2fa; --panel: #f1e3f1; --ink: #39253d;
    --muted: #6b4b70; --line: #ddc7df; --mark: #773d76; --accent: ${themes.plum.accent};
  }
  @media (prefers-color-scheme: dark) {
    .card {
      color-scheme: dark;
      --surface: #232b26; --panel: #303d34; --ink: #eff3ed;
      --muted: #bac8bd; --line: #4c5e51; --mark: #a8d9bc;
    }
    .card.ocean {
      --surface: #1a2a39; --panel: #253b50; --ink: #eef6fc;
      --muted: #b5cce0; --line: #415970; --mark: #a9d4f5;
    }
    .card.plum {
      --surface: #342537; --panel: #49354e; --ink: #f8eefa;
      --muted: #ddc5e0; --line: #674d6a; --mark: #e6bce5;
    }
  }
  header, .toolbar, .actions { display: flex; align-items: center; gap: 4px; }
  header, .actions { justify-content: space-between; }
  h2 { margin: 0; font-size: 18px; font-weight: 650; letter-spacing: -.4px; }
  button, input, select { font: inherit; color: inherit; }
  button { cursor: pointer; border: 0; background: transparent; padding: 0; }
  button:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid var(--mark); outline-offset: 2px; }
  .icon {
    width: 24px; height: 24px; border-radius: 50%;
    font-size: 17px; line-height: 1; background: var(--panel);
  }
  .icon:hover, .icon[aria-expanded=true] { box-shadow: inset 0 0 0 1px var(--mark); }
  .theme-options {
    display: flex; gap: 4px; padding: 8px 0; margin-top: 6px; border-bottom: 1px solid var(--line);
  }
  .theme {
    flex: 1; white-space: nowrap; padding: 5px 2px; border-radius: 6px;
    border: 1px solid transparent; font-size: 11px;
  }
  .theme:hover, .theme[aria-pressed=true] { background: var(--panel); border-color: var(--mark); }
  .swatch { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 4px; }
  table { margin-top: 8px; width: 100%; table-layout: fixed; border-collapse: collapse; text-align: center; }
  th, td { padding: 0; height: 31px; }
  thead, .week { color: var(--muted); font-size: 11px; font-weight: 600; }
  .week { width: 32px; border-right: 1px solid var(--line); }
  .outside { color: var(--muted); }
  .day { position: relative; width: 26px; height: 26px; border-radius: 50%; }
  .day:hover, .day[aria-pressed=true] { box-shadow: inset 0 0 0 1px var(--mark); }
  .day.today { background: var(--accent); color: #18232b; font-weight: 750; }
  .day.today[aria-pressed=true] { box-shadow: inset 0 0 0 1px #31505f; }
  .day.has-entry::after {
    content: ''; position: absolute; width: 4px; height: 4px;
    bottom: 1px; left: calc(50% - 2px); border-radius: 50%; background: var(--mark);
  }
  .day.today.has-entry::after { background: currentColor; }
  footer { margin-top: 8px; padding-top: 10px; border-top: 1px solid var(--line); }
  .date-line { margin: 0 0 8px; font-weight: 600; }
  .empty { color: var(--muted); margin: 0 0 8px; }
  .entries { list-style: none; margin: 0 0 8px; padding: 0; display: grid; gap: 4px; }
  .entry { padding: 7px 8px; border-radius: 8px; background: var(--panel); overflow-wrap: anywhere; }
  .entry small { display: block; color: var(--muted); margin-top: 2px; }
  .action { padding: 4px 8px; border-radius: 7px; background: var(--panel); }
  .action:hover { box-shadow: inset 0 0 0 1px var(--mark); }
  .primary { background: var(--accent); color: #18232b; font-weight: 650; }
  form, label { display: grid; gap: 5px; }
  form { gap: 8px; margin-top: 6px; }
  label { font-size: 11px; color: var(--muted); }
  input, select {
    box-sizing: border-box; width: 100%; padding: 5px 6px;
    background: var(--surface); border: 1px solid var(--line); border-radius: 6px;
    font-size: 13px; color: var(--ink);
  }
`;

export const render = (state = initialState, dispatch) => {
  const {
    today = localToday(), shownMonth = today, selected = today, theme = defaults.theme,
    entries = defaults.entries, settingsOpen, draft, storageError,
  } = state;
  const activeDate = selected || today;
  const displayed = shownMonth || today;
  const year = displayed.getUTCFullYear();
  const month = displayed.getUTCMonth();
  const monthName = months[month];
  const title = `${monthName[0].toUpperCase()}${monthName.slice(1)} ${year}`;
  const activeKey = dateKey(activeDate);
  const todayKey = dateKey(today);
  const dailyEntries = entriesForDay(entries, activeDate);

  const changeMonth = (offset) => dispatch({ type: 'MONTH', date: calendarDate(year, month + offset, 1) });
  const changeDraft = (changes) => dispatch({ type: 'DRAFT', draft: { ...draft, ...changes } });
  const addEntry = (event) => {
    event.preventDefault();
    const title = draft.title.trim();
    if (!title) return;
    const birthday = draft.type === 'birthday';
    dispatch({
      type: 'ADD',
      entry: {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        title,
        type: draft.type,
        date: birthday ? activeKey.slice(5) : activeKey,
        birthYear: birthday && draft.birthYear ? Number(draft.birthYear) : null,
      },
    });
  };

  return (
    <section ref={observeCalendarLayout} className={`card ${theme}`} lang="nb" aria-label={title}>
      <header>
        <h2>{title}</h2>
        <div className="toolbar">
          <button type="button" className="icon" aria-label="Forrige måned" title="Forrige måned" onClick={() => changeMonth(-1)}>‹</button>
          <button type="button" className="icon" aria-label="Neste måned" title="Neste måned" onClick={() => changeMonth(1)}>›</button>
          <button type="button" className="icon" aria-label="Innstillinger" title="Innstillinger"
            aria-expanded={Boolean(settingsOpen)} onClick={() => dispatch({ type: 'SETTINGS' })}>⚙</button>
        </div>
      </header>
      {settingsOpen && (
        <div className="theme-options" role="group" aria-label="Fargetema">
          {Object.keys(themes).map((key) => (
            <button type="button" className="theme" key={key} aria-pressed={theme === key}
              onClick={() => dispatch({ type: 'THEME', theme: key })}>
              <span className="swatch" style={{ backgroundColor: themes[key].accent }} />{themes[key].label}
            </button>
          ))}
        </div>
      )}
      <table>
        <thead>
          <tr>
            <th scope="col" className="week">Uke</th>
            {weekdays.map((day) => <th scope="col" key={day} aria-label={day}>{day[0]}</th>)}
          </tr>
        </thead>
        <tbody>
          {monthRows(displayed).map((week) => (
            <tr key={dateKey(week[0])}>
              <th scope="row" className="week">{isoWeek(week[0])}</th>
              {week.map((day) => {
                const key = dateKey(day);
                const isToday = key === todayKey;
                const hasEntry = entriesForDay(entries, day).length > 0;
                return (
                  <td key={key} className={day.getUTCMonth() !== month ? 'outside' : undefined}>
                    <button type="button" className={`day${isToday ? ' today' : ''}${hasEntry ? ' has-entry' : ''}`}
                      aria-label={`${formatDay(day)} ${day.getUTCFullYear()}${hasEntry ? ', har hendelser' : ''}`}
                      aria-current={isToday ? 'date' : undefined} aria-pressed={key === activeKey}
                      onClick={() => dispatch({ type: 'SELECT', date: day })}>{day.getUTCDate()}</button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <footer>
        <p className="date-line" aria-live="polite">{formatDay(activeDate)} · Uke {isoWeek(activeDate)}</p>
        {dailyEntries.length ? (
          <ul className="entries">
            {dailyEntries.map((entry) => (
              <li className="entry" key={entry.id}>
                {entry.title}
                <small>
                  {entry.type === 'event' ? 'Engangshendelse' : 'Bursdag'}
                  {entry.type === 'birthday' && entry.birthYear ? ` · ${activeDate.getUTCFullYear() - entry.birthYear} år` : ''}
                </small>
              </li>
            ))}
          </ul>
        ) : <p className="empty">Ingen hendelser</p>}
        {draft ? (
          <form onSubmit={addEntry}>
            <label>Type
              <select value={draft.type} onChange={(event) => changeDraft({ type: event.target.value })}>
                <option value="event">Engangshendelse</option>
                <option value="birthday">Bursdag</option>
              </select>
            </label>
            <label>{draft.type === 'birthday' ? 'Navn' : 'Tittel'}
              <input required maxLength={100} value={draft.title} onChange={(event) => changeDraft({ title: event.target.value })} />
            </label>
            {draft.type === 'birthday' && (
              <label>Fødselsår (valgfritt)
                <input type="number" inputMode="numeric" min="1" max={Math.min(today.getUTCFullYear(), activeDate.getUTCFullYear())} step="1"
                  placeholder="f.eks. 1990" value={draft.birthYear}
                  onChange={(event) => changeDraft({ birthYear: event.target.value })} />
              </label>
            )}
            <div className="actions">
              <button type="submit" className="action primary" disabled={!draft.title.trim()}>Lagre</button>
              <button type="button" className="action" onClick={() => dispatch({ type: 'DRAFT', draft: null })}>Avbryt</button>
            </div>
          </form>
        ) : (
          <div className="actions">
            <button type="button" className="action"
              onClick={() => dispatch({ type: 'DRAFT', draft: { type: 'event', title: '', birthYear: '' } })}>+ Legg til</button>
            {activeKey !== todayKey && (
              <button type="button" className="action" onClick={() => dispatch({ type: 'TODAY' })}>I dag</button>
            )}
          </div>
        )}
        {storageError && <p role="alert">{storageError}</p>}
      </footer>
    </section>
  );
};
