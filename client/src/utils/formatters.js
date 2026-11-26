export function formatDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

export function formatTimeOnly(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-PH', {
    hour: 'numeric',
    minute: '2-digit'
  });
}

export function formatPhp(amount) {
  const num = Number(amount || 0);
  return `₱${num.toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export const GYM_INFO = {
  name: 'Bomba Fitness Gym',
  location: 'Turo, Bocaue, Bulacan',
  hours: 'Monday – Saturday · 6:00 AM – 10:00 PM',
  hoursShort: 'Mon – Sat',
  dayPassPhp: 80,
  phone: '+63 9XX XXX XXXX (Placeholder Phone)',
  email: 'contact@bombafitnessgym.com (Placeholder Email)',
  facebookUrl: 'https://www.facebook.com/profile.php?id=100064036087384'
};
