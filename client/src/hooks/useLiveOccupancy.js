import { useCallback, useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { firestoreDb, isFirebaseClientConfigured } from '../config/firebase.js';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export function useLiveOccupancy(token = null) {
  const [liveData, setLiveData] = useState({
    currentOccupancy: 0,
    todayCheckIns: 0,
    todayCheckOuts: 0,
    peakOccupancyToday: 0,
    activeSessions: [],
    updatedAt: null
  });

  const fetchSnapshot = useCallback(async () => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await fetch(`${API_BASE}/attendance/live`, { headers });
      if (!res.ok) return;
      const data = await res.json();
      setLiveData((prev) => ({ ...prev, ...data }));
    } catch {
      // Ignore transient network hiccups
    }
  }, [token]);

  useEffect(() => {
    fetchSnapshot();

    let unsubscribe = null;
    if (isFirebaseClientConfigured && firestoreDb) {
      try {
        unsubscribe = onSnapshot(
          doc(firestoreDb, 'gymStats', 'live'),
          (snap) => {
            if (snap.exists()) {
              setLiveData((prev) => ({ ...prev, ...snap.data() }));
            }
          },
          (err) => {
            console.warn('[Occupancy] Firestore realtime snapshot permission notice:', err.message);
          }
        );
      } catch (err) {
        console.warn('[Occupancy] Error initializing snapshot listener:', err);
      }
    }

    // Real-time fallback sync for local mode or staff roster updates
    const interval = setInterval(fetchSnapshot, 5000);
    return () => {
      if (unsubscribe) unsubscribe();
      clearInterval(interval);
    };
  }, [fetchSnapshot]);

  return { ...liveData, refreshLive: fetchSnapshot };
}
