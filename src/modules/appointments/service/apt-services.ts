import type { ModuleContext } from '../../../shared/module-api';
import { AppointmentRepository } from '../repository/appointment-repository';
import { QueueCounterRepository } from '../repository/queue-counter-repository';
import { ScheduleRepository } from '../repository/schedule-repository';
import type { DoctorDirectoryPort, PatientDirectoryPort } from '../types/appointment-types';
import type { AptDeps } from './apt-deps';
import { AppointmentService } from './appointment-service';
import { AppointmentStatusService } from './appointment-status-service';
import { ConflictService } from './conflict-service';
import { QueueService } from './queue-service';
import { ScheduleService } from './schedule-service';
import { SlotService } from './slot-service';

export interface AptServices {
  deps: AptDeps;
  schedules: ScheduleService;
  appointments: AppointmentService;
  queue: QueueService;
  status: AppointmentStatusService;
}

/** Composition of repositories and services for one module instance. */
export function CreateAptServices(
  ctx: ModuleContext,
  patients: PatientDirectoryPort,
  doctors: DoctorDirectoryPort,
): AptServices {
  const deps: AptDeps = {
    ctx,
    appointments: new AppointmentRepository(ctx.crypto.cipher),
    schedules: new ScheduleRepository(),
    queue: new QueueCounterRepository(),
    patients,
    doctors,
  };
  const slots = new SlotService(deps);
  return {
    deps,
    schedules: new ScheduleService(deps, slots),
    appointments: new AppointmentService(deps, slots, new ConflictService(deps)),
    queue: new QueueService(deps),
    status: new AppointmentStatusService(deps),
  };
}
