// src/app/app-routing.module.ts
import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  // Route de base
  { path: '', redirectTo: 'login', pathMatch: 'full' },

  // Login
  {
    path: 'login',
    loadChildren: () => import('./pages/login/login.module').then(m => m.LoginPageModule)
  },

  // Register (version SIMPLE)
  {
    path: 'register',
    loadChildren: () => import('./pages/register/register.module').then(m => m.RegisterPageModule)
  },

  // Dashboard routes (simples)
  { path: 'pelerin-dashboard', loadChildren: () => import('./pages/pelerin-dashboard/pelerin-dashboard.module').then(m => m.PelerinDashboardPageModule) },
  { path: 'agent-dashboard', loadChildren: () => import('./pages/agent-dashboard/agent-dashboard.module').then(m => m.AgentDashboardPageModule) },
  { path: 'admin-dashboard', loadChildren: () => import('./pages/admin-dashboard/admin-dashboard.module').then(m => m.AdminDashboardPageModule) },

  // Fallback
  { path: '**', redirectTo: 'login' }

];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })

  ],
  exports: [RouterModule]
})
export class AppRoutingModule { }
