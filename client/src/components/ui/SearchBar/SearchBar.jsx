import { Search, X } from 'lucide-react';
import './search-bar.css';

export function SearchBar({ value, onChange, placeholder = 'Search...', ariaLabel = 'Search' }) {
  return (
    <div className="search-wrap">
      <Search size={16} className="search-icon" />
      <input
        type="text"
        className="input search-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
      />
      {value && (
        <button
          type="button"
          className="search-clear"
          onClick={() => onChange('')}
          aria-label="Clear search"
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
}
