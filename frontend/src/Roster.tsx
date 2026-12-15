import React, {useEffect, useState} from 'react';

type Person = {id: string, name: string};
type Entry = {winner: {id: string}};

function useWide() {
  const query = '(min-width: 768px)';
  const [wide, setWide] = useState(() => typeof matchMedia === 'function' && matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query);
    const change = () => setWide(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  return wide;
}

export function Roster({participants, history, uniqueWinners, collapsed=false}: {participants: Person[], history: Entry[], uniqueWinners: boolean, collapsed?: boolean}) {
  const wide = useWide();
  const forceOpen = wide && !collapsed;
  const [open, setOpen] = useState(forceOpen);
  useEffect(() => { if (forceOpen) setOpen(true); }, [forceOpen]);
  const won = new Set(history.map(entry => entry.winner.id));
  const wonCount = participants.filter(person => won.has(person.id)).length;
  const inPlay = participants.length - wonCount;
  return (
    <details className="participant-directory" open={forceOpen || open} onToggle={event => { if (!forceOpen) setOpen(event.currentTarget.open); }}>
      <summary onClick={event => { if (forceOpen) event.preventDefault(); }}>
        <span>Participantes ({participants.length})</span>
        {uniqueWinners && <span className="roster-counts">{inPlay} en la ruleta · {wonCount} ya ganaron</span>}
      </summary>
      {!participants.length && <p className="roster-empty">Todavía no hay participantes.</p>}
      {!!participants.length && (
        <ol>
          {participants.map(person => {
            const already = uniqueWinners && won.has(person.id);
            return (
              <li className={already ? 'roster-row is-won' : 'roster-row'} key={person.id}>
                <span className="roster-name">{person.name}</span>
                {uniqueWinners && <span className={already ? 'roster-pill is-won' : 'roster-pill is-in'}>{already ? 'Ya ganó' : 'En juego'}</span>}
              </li>
            );
          })}
        </ol>
      )}
    </details>
  );
}
