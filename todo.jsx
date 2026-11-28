const themes = {
  sage: { label: 'Salvie', accent: '#a8d9bc' },
  ocean: { label: 'Havblå', accent: '#a9d4f5' },
  plum: { label: 'Plomme', accent: '#e6bce5' },
};
const storageKey = 'no.desktop-todo.preferences.v1';
const defaults = { theme: 'sage', tasks: [] };

function readPreferences() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(storageKey));
    if (stored && Array.isArray(stored.tasks) && Object.prototype.hasOwnProperty.call(themes, stored.theme)) {
      return stored;
    }
    return defaults;
  } catch (error) {
    return { ...defaults, error: 'Kunne ikke lese oppgavene.' };
  }
}

function savePreferences(state, change, ui = {}) {
  const { theme, tasks, error } = readPreferences();
  if (error) return { ...state, error };

  const preferences = { theme, tasks, ...change({ tasks }) };
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(preferences));
    return { ...state, ...preferences, ...ui, error: null };
  } catch (error) {
    return { ...state, error: 'Kunne ikke lagre endringen.' };
  }
}

export const initialState = readPreferences();
export const refreshFrequency = 30000;
export const command = (dispatch) => dispatch({ type: 'SYNC' });

export function updateState(event, state = initialState) {
  switch (event.type) {
    case 'SYNC':
      return { ...state, ...readPreferences() };
    case 'DRAFT':
      return { ...state, draft: event.value };
    case 'SETTINGS':
      return { ...state, settingsOpen: !state.settingsOpen };
    case 'THEME':
      return savePreferences(state, () => ({ theme: event.theme }), { settingsOpen: false });
    case 'ADD':
      return savePreferences(state, ({ tasks }) => ({ tasks: [...tasks, event.task] }), { draft: '' });
    case 'REMOVE':
      return savePreferences(state, ({ tasks }) => ({ tasks: tasks.filter((task) => task.id !== event.id) }));
    default:
      return state;
  }
}

// Følg også flytting som skyldes at kalenderen over endrer høyde.
let todoLayoutObserver;
function observeTodoLayout(card) {
  if (todoLayoutObserver) todoLayoutObserver.disconnect();
  const root = document.documentElement;
  if (!card) {
    root.style.removeProperty('--mac-todo-bottom');
    return;
  }

  const publishLayout = () => {
    const bottom = `${card.getBoundingClientRect().bottom}px`;
    if (root.style.getPropertyValue('--mac-todo-bottom') !== bottom) {
      root.style.setProperty('--mac-todo-bottom', bottom);
    }
  };

  const resize = new ResizeObserver(publishLayout);
  const mutation = new MutationObserver(publishLayout);
  resize.observe(card);
  mutation.observe(root, { attributes: true, attributeFilter: ['style'] });
  todoLayoutObserver = { disconnect() { resize.disconnect(); mutation.disconnect(); } };
  publishLayout();
}

export const className = `
  --todo-top: calc(var(--mac-calendar-bottom, 34px) + 14px);
  top: var(--todo-top);
  left: var(--mac-calendar-left, 28px);
  width: 288px;
  font: 13px -apple-system, BlinkMacSystemFont, sans-serif;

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
    max-height: calc(100vh - var(--todo-top) - 16px);
    box-sizing: border-box;
    overflow: auto;
  }
  :root:has([data-mac-retail-sale]) & .card {
    max-height: min(24vh, calc(100vh - var(--todo-top) - 130px));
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
  header, form, li { display: flex; align-items: center; gap: 8px; }
  header, li { justify-content: space-between; }
  h2 { margin: 0; font-size: 18px; font-weight: 650; letter-spacing: -.4px; }
  form { margin-top: 12px; }
  input, button { font: inherit; color: inherit; }
  input {
    flex: 1; min-width: 0; padding: 6px 8px; border-radius: 7px;
    background: var(--surface); border: 1px solid var(--line);
  }
  input::placeholder { color: var(--muted); }
  button { cursor: pointer; padding: 0; border: 0; background: transparent; }
  button:focus-visible, input:focus-visible { outline: 2px solid var(--mark); outline-offset: 2px; }
  .icon {
    width: 24px; height: 24px; flex: 0 0 24px; border-radius: 50%;
    background: var(--panel); font-size: 17px; line-height: 1;
  }
  .add { padding: 6px 8px; border-radius: 7px; background: var(--accent); color: #18232b; font-weight: 650; }
  .add:disabled { opacity: .55; cursor: default; }
  .theme-options { display: flex; gap: 4px; margin-top: 8px; }
  .theme { flex: 1; padding: 5px 2px; border: 1px solid transparent; border-radius: 6px; font-size: 11px; }
  .theme:hover, .theme[aria-pressed=true] { background: var(--panel); border-color: var(--mark); }
  .swatch { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 4px; }
  ul { list-style: none; padding: 0; margin: 10px 0 0; display: grid; gap: 4px; }
  li { padding: 6px 8px; border-radius: 8px; background: var(--panel); overflow-wrap: anywhere; }
  .remove { background: var(--surface); }
  .icon:hover, .icon[aria-expanded=true] { box-shadow: inset 0 0 0 1px var(--mark); }
  p { margin: 10px 0 0; color: var(--muted); }
`;

export const render = (state = initialState, dispatch) => {
  const { theme, tasks, draft = '', settingsOpen, error } = state;

  const addTask = (event) => {
    event.preventDefault();
    const title = draft.trim();
    if (!title) return;
    dispatch({ type: 'ADD', task: { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, title } });
  };

  return (
    <section ref={observeTodoLayout} data-mac-todo="" className={`card ${theme}`} lang="nb" aria-label="Oppgaver">
      <header>
        <h2>Oppgaver</h2>
        <button type="button" className="icon" aria-label="Innstillinger" title="Innstillinger"
          aria-expanded={Boolean(settingsOpen)} onClick={() => dispatch({ type: 'SETTINGS' })}>⚙</button>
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
      <form onSubmit={addTask}>
        <input aria-label="Ny oppgave" placeholder="Ny oppgave" value={draft} maxLength={200}
          onChange={(event) => dispatch({ type: 'DRAFT', value: event.target.value })} />
        <button type="submit" className="add" disabled={!draft.trim()}>Legg til</button>
      </form>
      {tasks.length ? (
        <ul>
          {tasks.map((task) => (
            <li key={task.id}>
              <span>{task.title}</span>
              <button type="button" className="icon remove" aria-label={`Fjern ${task.title}`} title="Fjern oppgave"
                onClick={() => dispatch({ type: 'REMOVE', id: task.id })}>×</button>
            </li>
          ))}
        </ul>
      ) : <p>Ingen oppgaver</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
};
