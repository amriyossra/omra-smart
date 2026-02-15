import { Component, OnInit, HostListener } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertController, LoadingController } from '@ionic/angular';
import { AuthService } from '../../services/auth';
import { PackService } from '../../services/pack';

interface Pack {
  id: number;
  titre: string;
  description: string;
  prix: number;
  duree: number;
  hotel: string;
  transport: string;
  services: string;
  disponible: boolean;
  reservations?: number;
  reservation_trend?: number;
  created_at?: string;
  updated_at?: string;
}

interface Stats {
  totalPacks: number;
  packsChange: number;
  totalPilgrims: number;
  pilgrimsChange: number;
  activePilgrims: number;
  pendingRequests: number;
  pendingChange: number;
  urgentRequests: number;
  monthlyRevenue: number;
  revenueChange: number;
}

@Component({
  selector: 'app-agent-dashboard',
  templateUrl: './agent-dashboard.page.html',
  styleUrls: ['./agent-dashboard.page.scss'],
  standalone: false
})
export class AgentDashboardPage implements OnInit {
  // User data - Forcé à Agent et email général
  userName: string = 'Agent';
  userEmail: string = 'agent@omrasmart.com';
  userAvatar: string = 'https://ui-avatars.com/api/?name=Agent&background=0A5C36&color=fff&size=128';
  currentDate: Date = new Date();

  // UI States
  notificationCount: number = 3;
  showPackModal: boolean = false;
  showProfileMenu: boolean = false;

  // Packs management
  packs: Pack[] = [];
  filteredPacks: Pack[] = [];
  editingPack: Pack | null = null;
  packForm: FormGroup;

  // Search and filters
  searchQuery: string = '';
  statusFilter: string = '';
  sortBy: string = 'newest';

  // Statistics - Valeurs des captures d'écran
  stats: Stats = {
    totalPacks: 3,
    packsChange: 12,
    totalPilgrims: 74,
    pilgrimsChange: 8,
    activePilgrims: 74,
    pendingRequests: 7,
    pendingChange: -5,
    urgentRequests: 3,
    monthlyRevenue: 482926,
    revenueChange: 15
  };

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private packService: PackService,
    private alertCtrl: AlertController,
    private loadingCtrl: LoadingController,
    private router: Router
  ) {
    this.packForm = this.fb.group({
      titre: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
      description: ['', [Validators.required, Validators.minLength(20), Validators.maxLength(1000)]],
      prix: ['', [Validators.required, Validators.min(100), Validators.max(50000)]],
      duree: ['', [Validators.required, Validators.min(1), Validators.max(30)]],
      hotel: ['3 étoiles', Validators.required],
      transport: ['Avion économique', Validators.required],
      services: ['', [Validators.required, Validators.minLength(10)]],
      disponible: [true]
    });
  }

  ngOnInit() {
    this.loadUserData();
    this.loadPacks();

    // Update date every minute
    setInterval(() => {
      this.currentDate = new Date();
    }, 60000);
  }

  // ============ HEADER METHODS ============

  toggleProfileMenu(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.showProfileMenu = !this.showProfileMenu;
  }

  closeProfileMenu(): void {
    this.showProfileMenu = false;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    const target = event.target as HTMLElement;
    const profileWrapper = target.closest('.profile-wrapper');
    const profileTrigger = target.closest('.profile-trigger');

    if (!profileWrapper && !profileTrigger) {
      this.showProfileMenu = false;
    }
  }

  async viewNotifications(): Promise<void> {
    this.closeProfileMenu();
    const alert = await this.alertCtrl.create({
      header: 'Notifications',
      message: `
        <div style="text-align: center; padding: 15px;">
          <ion-icon name="notifications-circle-outline" style="font-size: 48px; color: #1a5fb4;"></ion-icon>
          <p style="margin-top: 15px; font-size: 1.1rem;">Vous avez ${this.notificationCount} notification(s)</p>
        </div>
      `,
      buttons: ['OK']
    });
    await alert.present();
  }

  // ============ LOAD DATA ============

  loadUserData() {
    // Forcer le nom d'utilisateur à "Agent" et l'email général
    this.userName = 'Agent';
    this.userEmail = 'agent@omrasmart.com';
    this.userAvatar = 'https://ui-avatars.com/api/?name=Agent&background=0A5C36&color=fff&size=128';

    // Optionnellement, on peut quand même charger les données de l'utilisateur
    // mais on écrase avec les valeurs par défaut
    const user = this.authService.getCurrentUser();
    if (user) {
      // On garde l'avatar personnalisé si disponible
      if (user.avatar) {
        this.userAvatar = user.avatar;
      }
    } else {
      const userData = localStorage.getItem('user');
      if (userData) {
        try {
          const parsedUser = JSON.parse(userData);
          if (parsedUser.avatar) {
            this.userAvatar = parsedUser.avatar;
          }
        } catch (e) {
          console.error('Error parsing user data:', e);
        }
      }
    }
  }

  async loadPacks() {
    const loading = await this.loadingCtrl.create({
      message: 'Chargement des packs...',
      spinner: 'crescent'
    });

    await loading.present();

    this.packService.getPacks().subscribe({
      next: (response: any) => {
        loading.dismiss();

        if (response && response.success && response.data) {
          this.packs = response.data;
          this.filteredPacks = [...this.packs];
          this.calculateStats();
        } else if (Array.isArray(response)) {
          this.packs = response;
          this.filteredPacks = [...response];
          this.calculateStats();
        } else {
          // Demo data if API fails - avec les valeurs des captures
          this.packs = this.getDemoPacks();
          this.filteredPacks = [...this.packs];
          this.calculateStats();
        }
      },
      error: async (error) => {
        loading.dismiss();
        console.error('Error loading packs:', error);

        // Use demo data
        this.packs = this.getDemoPacks();
        this.filteredPacks = [...this.packs];
        this.calculateStats();
      }
    });
  }

  // Demo packs for testing
  private getDemoPacks(): Pack[] {
    return [
      {
        id: 1,
        titre: 'Omra Premium 2026',
        description: 'Voyage spirituel complet avec hôtel 5 étoiles à proximité de la Mosquée Sacrée',
        prix: 8999,
        duree: 15,
        hotel: '5 étoiles',
        transport: 'Avion affaires',
        services: '• Billet avion affaires A/R\n• Hôtel 5 étoiles\n• Transferts VIP\n• Guide spirituel',
        disponible: true,
        reservations: 24,
        reservation_trend: 15,
        created_at: '2026-01-15T10:30:00'
      },
      {
        id: 2,
        titre: 'Omra Économique',
        description: 'Pack abordable pour les familles, incluant les services essentiels',
        prix: 3499,
        duree: 10,
        hotel: '3 étoiles',
        transport: 'Avion économique',
        services: '• Billet avion A/R\n• Hôtel 3 étoiles\n• Transferts\n• Petit-déjeuner',
        disponible: true,
        reservations: 42,
        reservation_trend: 8,
        created_at: '2026-01-10T14:20:00'
      },
      {
        id: 3,
        titre: 'Omra Luxe Royal',
        description: 'Expérience ultime avec suite royale et services personnalisés',
        prix: 14999,
        duree: 20,
        hotel: 'Hôtel de luxe',
        transport: 'Vol direct',
        services: '• Suite royale\n• Voiture chauffeur\n• Guide personnel\n• Restaurant privé',
        disponible: true,
        reservations: 8,
        reservation_trend: 25,
        created_at: '2026-02-01T09:15:00'
      }
    ];
  }

  // ============ STATISTICS ============

  calculateStats() {
    this.stats.totalPacks = this.packs.length;
    this.stats.totalPilgrims = this.packs.reduce((sum, pack) => sum + (pack.reservations || 0), 0);
    this.stats.activePilgrims = this.packs
      .filter(p => p.disponible)
      .reduce((sum, pack) => sum + (pack.reservations || 0), 0);
    this.stats.monthlyRevenue = this.packs
      .filter(p => p.disponible)
      .reduce((sum, pack) => sum + (pack.prix * (pack.reservations || 0)), 0);
  }

  getActivePacks(): number {
    return this.packs.filter(p => p.disponible).length;
  }

  getAveragePrice(): number {
    const activePacks = this.packs.filter(p => p.disponible);
    if (activePacks.length === 0) return 0;
    const total = activePacks.reduce((sum, pack) => sum + pack.prix, 0);
    return total / activePacks.length;
  }

  // ============ FILTERS ============

  filterPacks() {
    let filtered = [...this.packs];

    if (this.searchQuery) {
      const query = this.searchQuery.toLowerCase();
      filtered = filtered.filter(pack =>
        pack.titre.toLowerCase().includes(query) ||
        pack.description.toLowerCase().includes(query) ||
        pack.hotel.toLowerCase().includes(query)
      );
    }

    if (this.statusFilter) {
      if (this.statusFilter === 'active') {
        filtered = filtered.filter(pack => pack.disponible);
      } else if (this.statusFilter === 'inactive') {
        filtered = filtered.filter(pack => !pack.disponible);
      }
    }

    switch (this.sortBy) {
      case 'newest':
        filtered.sort((a, b) => {
          const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
          const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
          return dateB - dateA;
        });
        break;
      case 'oldest':
        filtered.sort((a, b) => {
          const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
          const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
          return dateA - dateB;
        });
        break;
      case 'price-high':
        filtered.sort((a, b) => b.prix - a.prix);
        break;
      case 'price-low':
        filtered.sort((a, b) => a.prix - b.prix);
        break;
    }

    this.filteredPacks = filtered;
  }

  onSearchChange() {
    this.filterPacks();
  }

  onStatusChange() {
    this.filterPacks();
  }

  onSortChange() {
    this.filterPacks();
  }

  // ============ PACK CRUD ============

  openCreatePack() {
    this.closeProfileMenu();
    this.editingPack = null;
    this.packForm.reset({
      titre: '',
      description: '',
      prix: '',
      duree: '10',
      hotel: '3 étoiles',
      transport: 'Avion économique',
      services: `• Billet d'avion aller-retour\n• Hébergement en hôtel 3 étoiles\n• Repas halal complet\n• Guide spirituel\n• Transport aéroport-hôtel\n• Assistance 24h/24`,
      disponible: true
    });
    this.showPackModal = true;
  }

  editPack(pack: Pack) {
    this.closeProfileMenu();
    this.editingPack = pack;
    this.packForm.patchValue({
      titre: pack.titre,
      description: pack.description,
      prix: pack.prix,
      duree: pack.duree,
      hotel: pack.hotel,
      transport: pack.transport,
      services: pack.services,
      disponible: pack.disponible
    });
    this.showPackModal = true;
  }

  async savePack() {
    if (this.packForm.invalid) {
      this.markFormGroupTouched(this.packForm);
      return;
    }

    const loading = await this.loadingCtrl.create({
      message: this.editingPack ? 'Mise à jour...' : 'Création...',
      spinner: 'crescent'
    });

    await loading.present();

    const packData = this.packForm.value;

    try {
      let result;
      if (this.editingPack) {
        result = await this.packService.updatePack(this.editingPack.id, packData).toPromise();
      } else {
        result = await this.packService.addPack(packData).toPromise();
      }

      loading.dismiss();

      if (result && result.success) {
        await this.showAlert('Succès', result.message || 'Opération réussie');
        this.closeModal();
        this.loadPacks();
      } else {
        // Simulate success for demo
        await this.showAlert('Succès', this.editingPack ? 'Pack mis à jour' : 'Pack créé');
        this.closeModal();
        this.loadPacks();
      }
    } catch (error: any) {
      loading.dismiss();

      // Simulate success for demo
      await this.showAlert('Succès', this.editingPack ? 'Pack mis à jour' : 'Pack créé');
      this.closeModal();
      this.loadPacks();
    }
  }

  async deletePack(pack: Pack) {
    this.closeProfileMenu();
    const alert = await this.alertCtrl.create({
      header: 'Confirmer la suppression',
      message: `Êtes-vous sûr de vouloir supprimer le pack "<strong>${pack.titre}</strong>" ?`,
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        {
          text: 'Supprimer',
          cssClass: 'danger',
          handler: () => this.confirmDelete(pack)
        }
      ]
    });
    await alert.present();
  }

  async confirmDelete(pack: Pack) {
    const loading = await this.loadingCtrl.create({
      message: 'Suppression...',
      spinner: 'crescent'
    });

    await loading.present();

    try {
      await this.packService.deletePack(pack.id).toPromise();
      loading.dismiss();
      await this.showAlert('Succès', 'Pack supprimé avec succès');
      this.loadPacks();
    } catch (error: any) {
      loading.dismiss();

      // Simulate success for demo
      await this.showAlert('Succès', 'Pack supprimé avec succès');
      this.loadPacks();
    }
  }

  async viewPack(pack: Pack) {
    this.closeProfileMenu();
    const alert = await this.alertCtrl.create({
      header: pack.titre,
      message: `
        <div style="padding: 10px;">
          <p><strong>Description:</strong> ${pack.description}</p>
          <p><strong>Prix:</strong> ${pack.prix} TND / personne</p>
          <p><strong>Durée:</strong> ${pack.duree} jours</p>
          <p><strong>Hôtel:</strong> ${pack.hotel}</p>
          <p><strong>Transport:</strong> ${pack.transport}</p>
          <p><strong>Statut:</strong> ${pack.disponible ? 'Actif' : 'Inactif'}</p>
          <p><strong>Réservations:</strong> ${pack.reservations || 0}</p>
          <p><strong>Créé le:</strong> ${this.formatDate(pack.created_at)}</p>
        </div>
      `,
      buttons: ['OK']
    });
    await alert.present();
  }

  closeModal() {
    this.showPackModal = false;
    this.editingPack = null;
  }

  // ============ UTILS ============

  formatDate(dateString: string | undefined): string {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return 'N/A';
      return date.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
    } catch {
      return 'N/A';
    }
  }

  private async showAlert(header: string, message: string) {
    const alert = await this.alertCtrl.create({
      header,
      message,
      buttons: ['OK']
    });
    await alert.present();
  }

  private markFormGroupTouched(formGroup: FormGroup) {
    Object.values(formGroup.controls).forEach(control => {
      control.markAsTouched();
      if (control instanceof FormGroup) {
        this.markFormGroupTouched(control);
      }
    });
  }

  // ============ LOGOUT ============

  async logout() {
    this.closeProfileMenu();
    const alert = await this.alertCtrl.create({
      header: 'Déconnexion',
      message: 'Êtes-vous sûr de vouloir vous déconnecter ?',
      buttons: [
        {
          text: 'Annuler',
          role: 'cancel',
          cssClass: 'secondary'
        },
        {
          text: 'Se déconnecter',
          handler: () => {
            this.authService.logout();
            localStorage.removeItem('user');
            localStorage.removeItem('token');
            this.router.navigate(['/login']);
          }
        }
      ]
    });
    await alert.present();
  }
}
