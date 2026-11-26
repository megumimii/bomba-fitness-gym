import './filter-chips.css';

export function FilterChips({ options, value, onChange }) {
  return (
    <div className="filter-chips" role="group">
      {options.map((opt) => {
        const optionValue = typeof opt === 'string' ? opt : opt.value;
        const optionLabel = typeof opt === 'string' ? opt : opt.label;
        return (
          <button
            key={optionValue}
            type="button"
            className={`chip ${value === optionValue ? 'active' : ''}`}
            onClick={() => onChange(optionValue)}
          >
            {optionLabel}
          </button>
        );
      })}
    </div>
  );
}
