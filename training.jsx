const storageKey = 'no.desktop-training.v1';
const dateLabel = new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const number = new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 2 });
const days = ['Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn'];
const blank = { name: '', time: '', km: '', notes: '', exercises: [], runType: 'Run', zone: '', effort: '' };
const efforts = [
  { label: 'Lett', color: '#89efaa' },
  { label: 'Middels', color: '#f1db78' },
  { label: 'Hardt', color: '#ffae72' },
  { label: 'Veldig hardt', color: '#f98c97' },
];
const zoneEffort = [0, 1, 1, 2, 3, 4];
const intensity = (session) =>
  Number(session.effort) || (session.kind === 'run' ? zoneEffort[Number(session.zone) || 0] : 0);
const chartHeight = 45;
const chartMaxMinutes = 90;
const barHeight = (seconds) => Math.min(chartHeight, Math.max(2, seconds / 60 / chartMaxMinutes * chartHeight));

const key = (date) => date.toISOString().slice(0, 10);
const dateOf = (date) => new Date(date + 'T00:00:00Z');
const localDay = () => {
  const now = new Date();
  return key(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
};
function shift(date, days) {
  const result = dateOf(date);
  result.setUTCDate(result.getUTCDate() + days);
  return key(result);
}
const monday = (date) => shift(date, -((dateOf(date).getUTCDay() + 6) % 7));

function timeSeconds(value) {
  const parts = value.trim().split(':');
  if (parts.length > 3 || !parts.every((part) => /^[0-9]+$/.test(part))) return NaN;
  const [a, b, c] = parts.map(Number);
  if (parts.length === 1) return a * 60;
  if (parts.length === 2) return b < 60 ? a * 60 + b : NaN;
  return b < 60 && c < 60 ? a * 3600 + b * 60 + c : NaN;
}

const distance = (value) => Number(value.trim().replace(',', '.'));
function pace(time, km) {
  const seconds = Math.round(timeSeconds(time) / distance(km));
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') + ' min/km';
}

function readSessions() {
  try {
    const data = JSON.parse(window.localStorage.getItem(storageKey));
    if (data === null || Array.isArray(data)) return { sessions: data || [], error: null };
  } catch (error) {
    return { sessions: [], error: 'Kunne ikke lese treningsloggen.' };
  }
  return { sessions: [], error: 'Kunne ikke lese treningsloggen.' };
}

function saveSessions(state, change, ui) {
  const { sessions, error } = readSessions();
  if (error) return { ...state, error };
  const next = change(sessions);
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(next));
    return { ...state, ...ui, sessions: next, error: null };
  } catch (error) {
    return { ...state, error: 'Kunne ikke lagre endringen.' };
  }
}

export const initialState = readSessions();
export const refreshFrequency = 30000;
export const command = (dispatch) => dispatch({ type: 'SYNC' });
export function updateState(event, state = initialState) {
  switch (event.type) {
    case 'SYNC':
      return { ...state, ...readSessions() };
    case 'VIEW':
      return { ...state, ...event.view, draft: null, deleteId: null };
    case 'DRAFT':
      return { ...state, draft: event.draft, deleteId: null };
    case 'CONFIRM':
      return { ...state, deleteId: event.id };
    case 'SAVE':
      return saveSessions(state, (sessions) => (
        sessions.some((session) => session.id === event.session.id)
          ? sessions.map((session) => session.id === event.session.id ? event.session : session)
          : [...sessions, event.session]
      ), { draft: null, week: monday(event.session.date) });
    case 'DELETE':
      return saveSessions(state, (sessions) => sessions.filter((session) => session.id !== event.id), {
        deleteId: null,
        draft: state.draft && state.draft.id === event.id ? null : state.draft,
      });
    default:
      return state;
  }
}

export const className = `
  top: 48px;
  right: 28px;
  width: 288px;
  max-width: calc(100vw - 56px);
  font: 13px -apple-system, BlinkMacSystemFont, sans-serif;
  font-variant-numeric: tabular-nums;

  .card {
    --ink: #f5f5f6;
    --muted: #b3b3b8;
    --panel: #29292d;
    --accent: #89efaa;
    box-sizing: border-box;
    max-height: calc(100vh - 72px);
    overflow: auto;
    padding: 16px;
    border-radius: 20px;
    background: #18181b;
    color: var(--ink);
    color-scheme: dark;
    box-shadow: 0 10px 28px rgba(0,0,0,.18);
  }
  .card.strength { --accent: #d5b3fd; }
  header, .tabs, .toolbar, .actions { display: flex; align-items: center; gap: 6px; }
  header, .toolbar { justify-content: space-between; }
  h2 { font-size: 16px; margin: 0; }
  button, input, select, textarea { font: inherit; color: inherit; }
  button { cursor: pointer; border: 0; border-radius: 7px; background: var(--panel); padding: 5px 7px; }
  button:disabled { opacity: .55; cursor: default; }
  :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .tabs button { flex: 1; border: 1px solid transparent; }
  .tabs button[aria-pressed=true] { border-color: var(--accent); color: var(--accent); }
  .tabs, .toolbar, .dashboard, .actions, form { margin-top: 10px; }
  .period { color: var(--muted); font-size: 11px; }
  .total { font-size: 36px; line-height: 1.1; font-weight: 700; margin: 3px 0 5px; }
  .bars { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; margin: 8px 0; }
  .bar { height: ${chartHeight}px; display: flex; align-items: end; }
  .fill { display: block; width: 100%; border-radius: 5px; background: var(--accent); }
  .fill.empty { background: #414146; }
  .day, .day-label { text-align: center; }
  .legend { display: flex; flex-wrap: wrap; gap: 4px 8px; margin: 5px 0; font-size: 10px; }
  .swatch { display: inline-block; width: 7px; height: 7px; margin-right: 3px; border-radius: 50%; }
  .day-label { display: block; margin-top: 3px; font-size: 9px; color: var(--muted); }
  .muted, small { color: var(--muted); }
  .primary { background: var(--accent); color: #19241d; font-weight: 650; }
  .danger { background: #582d32; color: #ffe3e6; }
  form, label { display: grid; gap: 4px; }
  form { gap: 8px; }
  form .actions { margin-top: 0; }
  label { min-width: 0; color: var(--muted); font-size: 11px; }
  .fields { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  input, select, textarea {
    width: 100%; min-width: 0; box-sizing: border-box; border-radius: 6px;
    border: 1px solid #44444b; background: var(--panel); color: var(--ink); padding: 5px; font-size: 13px;
  }
  textarea { resize: vertical; }
  ul { padding: 0; margin: 10px 0 0; list-style: none; display: grid; gap: 5px; }
  ul > li { border-radius: 8px; background: var(--panel); padding: 7px; overflow-wrap: anywhere; }
  summary { cursor: pointer; }
  ul > li small { display: block; margin-top: 3px; }
  ul > li button { background: #414146; }
  p { margin: 8px 0 0; }
  .notes { white-space: pre-wrap; }
  .plus { width: 26px; height: 26px; padding: 0; font-size: 18px; line-height: 1; }
  .exercises { margin: 0; padding: 0; border: 0; min-width: 0; }
  .exercises legend { color: var(--muted); font-size: 11px; padding: 0; }
  .exercises input { margin: 4px 0; }
  .exercise-list { margin: 4px 0 8px; padding-left: 19px; }
`;

export const render = (state = initialState, dispatch) => {
  const { sessions, kind = 'run', draft, deleteId, error } = state;
  const today = localDay();
  const week = state.week || monday(today);
  const sunday = shift(week, 6);
  const running = kind === 'run';
  const visible = sessions.filter((session) =>
    session.kind === kind && session.date >= week && session.date <= sunday
  ).sort((a, b) => a.date.localeCompare(b.date));
  const completed = visible.filter((session) => session.complete);
  const bars = days.map((_, index) => {
    const day = shift(week, index);
    const workouts = completed.filter((session) => session.date === day);
    return {
      value: running ? workouts.reduce((sum, session) => sum + distance(session.km), 0) : workouts.length,
      count: workouts.length,
      seconds: workouts.reduce((sum, session) => sum + (timeSeconds(session.time) || 0), 0),
      level: Math.max(0, ...workouts.map(intensity)),
    };
  });
  const total = bars.reduce((sum, bar) => sum + bar.value, 0);
  const thursday = dateOf(shift(week, 3));
  const weekNumber = 1 + Math.floor((thursday.getTime() - Date.UTC(thursday.getUTCFullYear(), 0, 1)) / 604800000);

  const view = (view) => dispatch({ type: 'VIEW', view });
  const edit = (draft) => dispatch({ type: 'DRAFT', draft });
  const add = () => edit({
    ...blank, kind, date: monday(today) === week ? today : week, complete: false,
  });
  const exercises = draft && draft.exercises && draft.exercises.length ? draft.exercises : [''];
  const updateExercise = (index, value) => edit({
    ...draft, exercises: exercises.map((exercise, position) => position === index ? value : exercise),
  });
  const field = (name) => ({
    value: draft[name] == null ? '' : draft[name],
    onChange: (event) => edit({ ...draft, [name]: event.target.value }),
  });

  const seconds = draft ? timeSeconds(draft.time) : NaN;
  const km = draft ? distance(draft.km) : NaN;
  const validTime = Number.isSafeInteger(seconds) && seconds > 0;
  const validKm = Number.isFinite(km) && km > 0;
  const validPace = validTime && validKm && Number.isSafeInteger(Math.round(seconds / km));
  const canSave = Boolean(draft && draft.name.trim() && draft.date &&
    (!draft.time.trim() || validTime) && (!running || !draft.km.trim() || validKm) &&
    (!running || !validTime || !validKm || validPace));

  const save = (event) => {
    event.preventDefault();
    if (!canSave) return;
    dispatch({ type: 'SAVE', session: {
      ...draft,
      id: draft.id || Date.now() + '-' + Math.random().toString(36).slice(2),
      name: draft.name.trim(),
      notes: draft.notes.trim(),
      exercises: running ? [] : exercises.map((exercise) => exercise.trim()).filter(Boolean),
    } });
  };

  return (
    <section className={'card ' + kind} lang="nb" aria-label="Trening">
      <header>
        <h2>Trening</h2>
        {week !== monday(today) && <button type="button" onClick={() => view({ week: null })}>Denne uka</button>}
      </header>
      <div className="tabs" role="group" aria-label="Treningstype">
        <button type="button" aria-pressed={running} onClick={() => { if (!running) view({ kind: 'run' }); }}>Løping</button>
        <button type="button" aria-pressed={!running} onClick={() => { if (running) view({ kind: 'strength' }); }}>Styrke</button>
      </div>
      <div className="toolbar">
        <button type="button" aria-label="Forrige uke" onClick={() => view({ week: shift(week, -7) })}>‹</button>
        <span className="period">Uke {weekNumber} · {dateLabel.format(dateOf(week))}–{dateLabel.format(dateOf(sunday))}</span>
        <button type="button" aria-label="Neste uke" onClick={() => view({ week: shift(week, 7) })}>›</button>
      </div>
      <div className="dashboard">
        <div className="total">{running ? number.format(total) + ' km' : total + (total === 1 ? ' økt' : ' økter')}</div>
        <div className="bars" aria-label="Gjennomført treningstid per dag">
          {bars.map(({ count, seconds, level }, index) => {
            const effort = efforts[level - 1];
            const duration = seconds ? number.format(seconds / 60) + ' min' :
              count ? 'Tid ikke registrert' : 'Ingen økt';
            const label = days[index] + ': ' + duration + (effort ? ' · ' + effort.label : '');
            return (
              <div className="day" key={days[index]} title={label} role="img" aria-label={label}>
                <div className="bar">
                  <span className={count ? 'fill' : 'fill empty'} style={{
                    height: (count ? barHeight(seconds) : 2) + 'px',
                    backgroundColor: effort ? effort.color : count ? '#96969e' : undefined,
                  }} />
                </div>
                <span className="day-label">{days[index]}</span>
              </div>
            );
          })}
        </div>
        <div className="legend" aria-label="Intensitet">
          {efforts.map(({ label, color }) => (
            <small key={label}><span className="swatch" style={{ backgroundColor: color }} />{label}</small>
          ))}
        </div>
        <small>{completed.length} gjennomført · {visible.length - completed.length} planlagt</small>
      </div>
      {draft ? (
        <form onSubmit={save} aria-label={draft.id ? 'Rediger økt' : 'Ny økt'}>
          <label>Navn på økta<input required maxLength={100} {...field('name')} /></label>
          <div className="fields">
            <label>Dato<input type="date" required {...field('date')} /></label>
            <label>Status
              <select value={draft.complete ? 'done' : 'planned'}
                onChange={(event) => edit({ ...draft, complete: event.target.value === 'done' })}>
                <option value="planned">Planlagt</option>
                <option value="done">Gjennomført</option>
              </select>
            </label>
          </div>
          {running && (
            <label>Løpetype<select {...field('runType')}><option>Run</option><option>Treadmill Run</option></select></label>
          )}
          <div className="fields">
            <label>Tid (valgfritt)
              <input placeholder="40 eller 40:30" maxLength={12} {...field('time')} />
            </label>
            {running && <label>Km (valgfritt)<input inputMode="decimal" placeholder="5,5" maxLength={12} {...field('km')} /></label>}
          </div>
          <div className="fields">
            {running && <label>Pulssone
              <select {...field('zone')}>
                <option value="">Velg sone</option>
                {[1, 2, 3, 4, 5].map((zone) => <option key={zone} value={zone}>Sone {zone}</option>)}
              </select>
            </label>}
            <label>Opplevd intensitet
              <select {...field('effort')}>
                <option value="">Velg intensitet</option>
                {efforts.map(({ label }, index) => <option key={label} value={index + 1}>{label}</option>)}
              </select>
            </label>
          </div>
          {running && validPace && <small>Tempo {pace(draft.time, draft.km)}</small>}
          {draft.time && !validTime && <small>Skriv minutter, m:ss eller t:mm:ss.</small>}
          {running && draft.km && !validKm && <small>Skriv en distanse større enn 0 km.</small>}
          <label>{running ? 'Øktbeskrivelse / notater' : 'Notater'}
            <textarea rows="2" maxLength={2000} {...field('notes')} />
          </label>
          {!running && (
            <fieldset className="exercises">
              <legend>Øvelser</legend>
              {exercises.map((exercise, index) => (
                <input key={index} aria-label={'Øvelse ' + (index + 1)} value={exercise}
                  placeholder={index === 0 ? 'F.eks. Knebøy 3 × 8' : 'Ny øvelse'} maxLength={200}
                  onChange={(event) => updateExercise(index, event.target.value)} />
              ))}
              <button type="button" className="plus" aria-label="Legg til øvelse"
                onClick={() => edit({ ...draft, exercises: [...exercises, ''] })}>+</button>
            </fieldset>
          )}
          <div className="actions">
            <button type="submit" className="primary" disabled={!canSave}>Lagre</button>
            <button type="button" onClick={() => edit(null)}>Avbryt</button>
          </div>
        </form>
      ) : (
        <div className="actions">
          <button type="button" className="plus primary" aria-label="Ny økt" title="Ny økt" onClick={add}>+</button>
        </div>
      )}
      {visible.length ? (
        <ul>
          {visible.map((session) => (
            <li key={session.id}>
              <details>
                <summary>
                  <strong>{session.name}</strong>
                  <small>{dateLabel.format(dateOf(session.date))} · {session.complete ? 'Gjennomført' : 'Planlagt'}</small>
                  {running && (
                    <small>
                      {session.runType}
                      {session.km && ' · ' + number.format(distance(session.km)) + ' km'}
                      {session.time && session.km && ' · ' + pace(session.time, session.km)}
                    </small>
                  )}
                  {((running && session.zone) || session.effort) && (
                    <small>{[
                      running && session.zone && 'Sone ' + session.zone,
                      session.effort && efforts[Number(session.effort) - 1].label,
                    ].filter(Boolean).join(' · ')}</small>
                  )}
                </summary>
                {session.time && <p>Tid: {session.time}{session.time.includes(':') ? '' : ' min'}</p>}
                {!running && session.exercises && session.exercises.length > 0 && (
                  <div>
                    <p>Øvelser</p>
                    <ol className="exercise-list">
                      {session.exercises.map((exercise, index) => <li key={index}>{exercise}</li>)}
                    </ol>
                  </div>
                )}
                {session.notes && <p className="notes">{session.notes}</p>}
                {deleteId === session.id ? (
                  <div>
                    <p>Slette denne økta?</p>
                    <div className="actions">
                      <button type="button" className="danger"
                        onClick={() => dispatch({ type: 'DELETE', id: session.id })}>Slett økt</button>
                      <button type="button" onClick={() => dispatch({ type: 'CONFIRM', id: null })}>Avbryt</button>
                    </div>
                  </div>
                ) : (
                  <div className="actions">
                    <button type="button" onClick={() => edit(session)}>Rediger</button>
                    <button type="button" onClick={() => dispatch({ type: 'CONFIRM', id: session.id })}>Slett</button>
                  </div>
                )}
              </details>
            </li>
          ))}
        </ul>
      ) : <p className="muted">Ingen økter denne uka.</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
};
