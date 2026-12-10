import { Mascot } from './Mascot';
import { PETS, type PetId } from '../lib/pets';

type Props = { value: PetId; onChange: (pet: PetId) => void };

/** A row of creature cards. The chosen one celebrates; the others wave hello. */
export function PetPicker({ value, onChange }: Props) {
  return (
    <div className="pet-picker" role="radiogroup" aria-label="Choose your pet">
      {PETS.map((p) => {
        const on = p.id === value;
        return (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`${p.name} the ${p.kind}`}
            className={`pet-card ${on ? 'on' : ''}`}
            onClick={() => onChange(p.id)}
          >
            <svg viewBox="-78 -92 156 150" aria-hidden="true">
              <Mascot pet={p.id} mood={on ? 'ecstatic' : 'happy'} bump={0} />
            </svg>
            <span className="pet-name">{p.name}</span>
            <span className="pet-kind">{p.kind}</span>
          </button>
        );
      })}
    </div>
  );
}
