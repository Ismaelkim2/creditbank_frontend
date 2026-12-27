export interface Account {
  id: number;
  accountNumber: string;
  // Add other fields returned by the account API.
}

interface User {
  id: number;
  name: string;
  email: string;
  nationalId?: string | null;
  phoneNumber?: string | null;
  role: string;
  status: string;
  userImageUrl?: string | null;
  registrationCompleted?: boolean | null;
  registrationCompletedAt?: string | null;
   lastLoginAt: string | null;
  daysSinceLastLogin: number | null;
}