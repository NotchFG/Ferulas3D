/** Rutas de la SPA (Angular Router) — igual que en clase: componente directo.

  /login                        → pública
  /                             → protegida (authGuard), usa ShellComponent
      ├─ '' → /panel            (redirección)
      ├─ /pacientes             lista con filtros y paginación
      ├─ /pacientes/nuevo       alta de paciente
      ├─ /pacientes/:id         detalle + escaneos
      ├─ /pacientes/:id/editar  edición (mismo componente que "nuevo")
      ├─ /pacientes/:id/escaneos/nuevo  subida de escaneo 3D
      ├─ /escaneos/:id/visor    visor 3D de una versión
      ├─ /escaneos/:id/laboratorio      laboratorio de corte
      └─ /historial             férulas terminadas y descarga

  ** → cualquier ruta desconocida redirige a /.
*/
import { Routes } from '@angular/router';

import { authGuard } from './servicio/auth.guard';
import { DetallePacienteComponent } from './pacientes/detalle-paciente/detalle-paciente';
import { FormEscaneoComponent } from './escaneos/form-escaneo/form-escaneo';
import { FormPacienteComponent } from './pacientes/form-paciente/form-paciente';
import { HistorialComponent } from './escaneos/historial/historial';
import { LaboratorioCorteComponent } from './escaneos/laboratorio-corte/laboratorio-corte';
import { ListaPacientesComponent } from './pacientes/lista-pacientes/lista-pacientes';
import { LoginComponent } from './auth/login/login';
import { PanelComponent } from './layout/panel/panel';
import { ShellComponent } from './layout/shell/shell';
import { VisorEscaneoComponent } from './escaneos/visor-escaneo/visor-escaneo';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  {
    path: '',
    canActivate: [authGuard],
    component: ShellComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'panel' },
      { path: 'panel', component: PanelComponent },
      { path: 'pacientes', component: ListaPacientesComponent },
      { path: 'pacientes/nuevo', component: FormPacienteComponent },
      { path: 'pacientes/:id', component: DetallePacienteComponent },
      { path: 'pacientes/:id/editar', component: FormPacienteComponent },
      { path: 'pacientes/:id/escaneos/nuevo', component: FormEscaneoComponent },
      { path: 'escaneos/:id/visor', component: VisorEscaneoComponent },
      { path: 'escaneos/:id/laboratorio', component: LaboratorioCorteComponent },
      { path: 'historial', component: HistorialComponent },
    ],
  },
  { path: '**', redirectTo: '' },
];
