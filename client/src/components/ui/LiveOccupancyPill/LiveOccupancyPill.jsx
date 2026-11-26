import './live-occupancy-pill.css';

export function LiveOccupancyPill({ count }) {
  return (
    <span className="occupancy-readout" title="Live gym occupancy">
      <strong className="occupancy-count">{count}</strong>{' '}
      {count === 1 ? 'MEMBER' : 'MEMBERS'} TRAINING NOW
    </span>
  );
}
