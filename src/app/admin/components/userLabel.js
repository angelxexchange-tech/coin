// How admin screens identify a user: mobile is the login identity; older accounts may only have an email
export function userContact(user) {
  if (user?.mobile) return `+91 ${user.mobile}`;
  return user?.email || 'N/A';
}
