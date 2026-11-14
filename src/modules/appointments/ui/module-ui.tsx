import type { ModuleUi } from '../../../shared/ui-kit';
import manifest from '../module.manifest.json';
import { AppointmentsPage } from './appointments-page';
import './appointments.css';
import { QueuePage } from './queue-page';
import { SchedulesPage } from './schedules-page';

/** UI entry of the Appointments module (lazy-loaded by the shell): calendar, queue board, schedule editor. */
export const moduleUi: ModuleUi = {
  code: 'APT',
  navItems: manifest.ui.navItems,
  routes: [
    { path: '', element: <AppointmentsPage /> },
    { path: 'queue', element: <QueuePage /> },
    { path: 'schedules', element: <SchedulesPage /> },
  ],
};
