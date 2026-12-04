/**
 * LOCAL DEMO ONLY. Single source for the demo accounts: the AUT seed creates them and the startup check
 * (DemoAccountCheck, F-16) looks for accounts that still use these documented default passwords.
 * Fictional people; never use in a real clinic (docs/credentials.md).
 */
export interface DemoUser {
  username: string;
  displayName: string;
  roleId: string;
  /** LOCAL DEMO ONLY: documented in docs/credentials.md (12+ characters, G-17). */
  password: string;
  isDoctor: boolean;
  specialty: string | null;
  licenseNumber: string | null;
  calendarColor: string | null;
}

/**
 * Demo accounts (fictional people, docs/credentials.md and testing/automation/testdata/data.json).
 * doctor2 and doctor3 are extra synthetic doctors for scheduling; their demo passwords follow the same pattern.
 * Licence numbers are obvious placeholders, not real identifiers.
 */
export const DEMO_USERS: readonly DemoUser[] = [
  {
    username: 'admin',
    displayName: 'System Administrator',
    roleId: 'admin',
    password: 'Admin@123456',
    isDoctor: false,
    specialty: null,
    licenseNumber: null,
    calendarColor: null,
  },
  {
    username: 'doctor1',
    displayName: 'Dr. Alice Morgan',
    roleId: 'doctor',
    password: 'Doctor@123456',
    isDoctor: true,
    specialty: 'General Practice',
    licenseNumber: 'DEMO-LIC-0001',
    calendarColor: '#2f6fed',
  },
  {
    username: 'doctor2',
    displayName: 'Dr. Samuel Lee',
    roleId: 'doctor',
    password: 'Doctor2@123456',
    isDoctor: true,
    specialty: 'General Practice',
    licenseNumber: 'DEMO-LIC-0002',
    calendarColor: '#1f8a5b',
  },
  {
    username: 'doctor3',
    displayName: 'Dr. Priyanka Rao',
    roleId: 'doctor',
    password: 'Doctor3@123456',
    isDoctor: true,
    specialty: 'General Practice',
    licenseNumber: 'DEMO-LIC-0003',
    calendarColor: '#b45f06',
  },
  {
    username: 'nurse1',
    displayName: 'Nora Bennett',
    roleId: 'nurse',
    password: 'Nurse@123456',
    isDoctor: false,
    specialty: null,
    licenseNumber: null,
    calendarColor: null,
  },
  {
    username: 'reception1',
    displayName: 'Rita Alvarez',
    roleId: 'receptionist',
    password: 'Reception@123456',
    isDoctor: false,
    specialty: null,
    licenseNumber: null,
    calendarColor: null,
  },
  {
    username: 'billing1',
    displayName: 'Brian Cole',
    roleId: 'billing_clerk',
    password: 'Billing@123456',
    isDoctor: false,
    specialty: null,
    licenseNumber: null,
    calendarColor: null,
  },
  {
    username: 'pharmacist1',
    displayName: 'Priya Nair',
    roleId: 'pharmacist',
    password: 'Pharmacy@123456',
    isDoctor: false,
    specialty: null,
    licenseNumber: null,
    calendarColor: null,
  },
  // DEMO PRESENTER (role showcase = every permission). Can sign in only while DEMO_SHOWCASE_ENABLED=true.
  // It carries a placeholder doctor profile so clinical flows (visits, notes, prescriptions) can be demonstrated.
  {
    username: 'demo',
    displayName: 'Demo Presenter',
    roleId: 'showcase',
    password: 'Showcase@2026',
    isDoctor: true,
    specialty: 'General Practice',
    licenseNumber: 'DEMO-LIC-0099',
    calendarColor: '#7a3fbf',
  },
];
