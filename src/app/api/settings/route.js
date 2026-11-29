import { getSettings, toPublicSettings } from '@/lib/settings';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const settings = await getSettings();
    const publicSettings = toPublicSettings(settings);
    if (publicSettings.walletTampered) {
      console.error('[CRITICAL SECURITY WARNING] Direct database tampering detected in Settings! Public wallet addresses suppressed.');
    }
    return NextResponse.json({ settings: publicSettings });
  } catch (err) {
    console.error('Error fetching settings:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
