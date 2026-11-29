'use client'
import { useEffect, useState } from 'react';

// Shared by every component that needs public settings; refreshed after a minute
// so admin changes (e.g. the rate) reach users who keep the app open
const MAX_AGE_MS = 60 * 1000;
let settingsPromise = null;
let fetchedAt = 0;

function loadSettings() {
  if (!settingsPromise || Date.now() - fetchedAt > MAX_AGE_MS) {
    fetchedAt = Date.now();
    settingsPromise = fetch('/api/settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data?.settings || null)
      .catch((err) => {
        console.error('Failed to fetch settings:', err);
        settingsPromise = null;
        return null;
      });
  }
  return settingsPromise;
}

// Returns the admin-configured public settings, or null until they have loaded
export default function useSettings() {
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    let active = true;
    loadSettings().then((s) => {
      if (active) setSettings(s);
    });
    return () => { active = false; };
  }, []);

  return settings;
}
