import { getSettings } from '@/lib/settings';

// Public endpoint - no auth required
// Returns just the referral commission rates for the invite page
export async function GET() {
  try {
    const settings = await getSettings();
    const rates = {
      level1: settings.referralLevel1,
      level2: settings.referralLevel2,
      level3: settings.referralLevel3,
      level4: settings.referralLevel4,
      level5: settings.referralLevel5,
    };

    return new Response(JSON.stringify({ rates }), { status: 200 });
  } catch (err) {
    console.error('Error fetching referral settings:', err);
    return new Response(JSON.stringify({ error: 'Server error' }), { status: 500 });
  }
}
