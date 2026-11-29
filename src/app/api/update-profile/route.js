import dbConnect from '@/lib/db';
import User from '@/lib/models/User';
import { getCurrentUser } from '@/lib/auth';

export async function POST(req) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
    }

    const body = await req.json();
    const fullName = body.fullName?.toString().trim();
    // Optional; the mobile number is the verified login and can't be changed here
    const email = body.email?.toString().trim().toLowerCase() || '';

    if (!fullName) {
      return new Response(JSON.stringify({ error: 'Full name is required' }), { status: 400 });
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response(JSON.stringify({ error: 'Please enter a valid email or leave it blank' }), { status: 400 });
    }

    await dbConnect();

    const update = email ? { $set: { fullName, email } } : { $set: { fullName } };
    const updatedUser = await User.findByIdAndUpdate(user._id, update, { returnDocument: "after" })
      .select('-otp -otpExpiry -otpSentAt -otpAttempts')
      .lean();

    return new Response(
      JSON.stringify({ message: 'Profile updated successfully', user: updatedUser }),
      { status: 200 }
    );
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.email) {
      return new Response(JSON.stringify({ error: 'This email is already used by another account' }), { status: 400 });
    }
    console.error('Error updating profile:', error);
    return new Response(JSON.stringify({ error: 'Server error' }), { status: 500 });
  }
}
