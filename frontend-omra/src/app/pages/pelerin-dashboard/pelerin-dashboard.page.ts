import { Component, OnInit, HostListener } from '@angular/core';
import { Router } from '@angular/router';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { AlertController, LoadingController } from '@ionic/angular';
import { HttpClient } from '@angular/common/http';
import { PackService } from '../../services/pack';
import { ReservationService } from '../../services/reservation';

@Component({
  selector: 'app-pelerin-dashboard',
  templateUrl: './pelerin-dashboard.page.html',
  styleUrls: ['./pelerin-dashboard.page.scss'],
  standalone: false
})
export class PelerinDashboardPage implements OnInit {
  // Utilisateur
  user = {
    name: 'Pèlerin Omra',
    role: 'Pèlerin',
    email: '',
    avatar: 'https://ui-avatars.com/api/?name=Pelerin+Omra&background=1e3c72&color=fff&size=128'
  };
  userAvatar: string = this.user.avatar;
  notificationCount: number = 2;
  showProfileMenu: boolean = false;

  // Packs
  packs: any[] = [];
  filteredPacks: any[] = [];
  selectedPack: any = null;

  // États
  loading: boolean = false;
  errorMessage: string = '';

  // Filtres
  searchQuery: string = '';
  typeFilter: string = 'tous';
  sortBy: string = 'date';

  // Modals
  showDetailsModal: boolean = false;
  showReservationModal: boolean = false;

  // Formulaire de réservation - SANS VALEURS PAR DÉFAUT
  reservationForm: FormGroup;

  // Types de chambre disponibles
  typeChambreOptions = [
    { value: 'quadruple', label: 'Chambre Quadruple', multiplicateur: 0.8 },
    { value: 'triple', label: 'Chambre Triple', multiplicateur: 0.9 },
    { value: 'double', label: 'Chambre Double', multiplicateur: 1.0 },
    { value: 'simple', label: 'Chambre Individuelle', multiplicateur: 1.2 }
  ];

  // Options de régime alimentaire
  regimeOptions = [
    { value: 'standard', label: 'Standard' },
    { value: 'vegetarien', label: 'Végétarien' },
    { value: 'sans_gluten', label: 'Sans gluten' },
    { value: 'diabetique', label: 'Diabétique' },
    { value: 'autre', label: 'Autre' }
  ];

  // Nationalités courantes
  nationalites = [
    'Tunisienne', 'Algérienne', 'Marocaine', 'Libyenne', 'Mauritanienne',
    'Française', 'Belge', 'Canadienne', 'Autre'
  ];

  // Date du jour pour validation
  today: string = new Date().toISOString().split('T')[0];

  constructor(
    private router: Router,
    private packService: PackService,
    private reservationService: ReservationService,
    private fb: FormBuilder,
    private alertCtrl: AlertController,
    private loadingCtrl: LoadingController,
    private http: HttpClient
  ) {
    // Initialisation du formulaire de réservation - TOUS LES CHAMPS SONT VIDES
    this.reservationForm = this.fb.group({
      // Informations personnelles (obligatoires)
      nom: ['', Validators.required],
      prenom: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      telephone: ['', [Validators.required, Validators.pattern('^[0-9]{8}$')]],
      date_naissance: ['', Validators.required],
      lieu_naissance: ['', Validators.required],
      nationalite: ['', Validators.required],

      // Passeport
      passeport_numero: ['', Validators.required],
      passeport_expiration: ['', Validators.required],

      // Adresse
      adresse: ['', Validators.required],
      code_postal: ['', [Validators.required, Validators.pattern('^[0-9]{4}$')]],
      ville: ['', Validators.required],
      pays: ['', Validators.required],

      // Détails réservation
      nombre_personnes: [1, [Validators.required, Validators.min(1), Validators.max(10)]],
      nombre_chambres: [1, [Validators.required, Validators.min(1)]],
      type_chambre: ['double', Validators.required],

      // Options (booléens)
      assurance: [false],
      visa: [false],
      transport_local: [true],
      guide_prive: [false],

      // Préférences alimentaires
      regime_alimentaire: ['standard'],
      regime_alimentaire_autre: [''],

      // Santé
      probleme_sante: [false],
      informations_medicales: [''],

      // Paiement
      acompte: [200],
      mode_paiement: ['especes'],

      // Notes
      notes_pelerin: ['']
    });

    // Gestion conditionnelle du champ "autre" pour régime alimentaire
    this.reservationForm.get('regime_alimentaire')?.valueChanges.subscribe(value => {
      const autreField = this.reservationForm.get('regime_alimentaire_autre');
      if (value === 'autre') {
        autreField?.setValidators([Validators.required]);
      } else {
        autreField?.clearValidators();
      }
      autreField?.updateValueAndValidity();
    });
  }

  ngOnInit() {
    this.loadPacks();
    this.loadUserEmail();
  }

  // ============ CHARGER L'EMAIL DE L'UTILISATEUR CONNECTÉ ============
  private loadUserEmail() {
    try {
      const token = localStorage.getItem('token');
      if (token) {
        // Essayer de décoder le token pour récupérer l'email
        try {
          const base64Url = token.split('.')[1];
          const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
          const payload = JSON.parse(atob(base64));
          if (payload.email) {
            this.user.email = payload.email;
          }
        } catch (e) {
          console.warn('Impossible de décoder le token', e);
        }
      }
    } catch (e) {
      console.warn('Erreur lors du chargement de l\'email', e);
    }
  }

  // ============ GESTION DU PROFIL ============
  toggleProfileMenu(): void {
    this.showProfileMenu = !this.showProfileMenu;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    const target = event.target as HTMLElement;
    const profileBtn = target.closest('.btn-profile');
    const profileDropdown = target.closest('.profile-dropdown');

    if (!profileBtn && !profileDropdown) {
      this.showProfileMenu = false;
    }
  }

  async viewNotifications(): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: 'Notifications',
      message: `Vous avez ${this.notificationCount} notification(s) non lues`,
      buttons: ['OK']
    });
    await alert.present();
  }

  // ============ CHARGEMENT DES PACKS ============
  // ============ CHARGEMENT DES PACKS (PUBLIC) ============
loadPacks() {
  this.loading = true;
  this.errorMessage = '';

  // Utiliser la méthode publique pour que tous les clients voient les mêmes packs
  this.packService.getPublicPacks().subscribe({
    next: (res) => {
      if (res.success) {
        this.packs = res.data;
        this.filteredPacks = [...this.packs];
        this.sortPacks();
        console.log('Packs chargés depuis la base de données:', this.packs);
      } else {
        this.errorMessage = 'Impossible de récupérer les formules Omra';
      }
      this.loading = false;
    },
    error: (err) => {
      console.error('Erreur chargement packs:', err);
      this.errorMessage = err.message || 'Erreur lors du chargement des formules';
      this.loading = false;

      // En cas d'erreur, utiliser des données de démonstration
      console.log('Utilisation des données de démonstration');
      this.loadDemoPacks();
    }
  });
}

  // ============ DONNÉES DE DÉMONSTRATION (secours) ============
  private loadDemoPacks() {
    this.packs = [
      {
        id: 1,
        titre: 'OMRA PAS CHER - DÉCEMBRE 2025',
        description: 'Partez pour Omra Décembre – Pas cher 2025 avec OmraTunisie et vivez un pèlerinage spirituel unique à Médine et La Mecque, accompagné par des experts pour un séjour rempli de foi et de bénédictions.',
        prix: 1590,
        prix_quadruple: 1290,
        prix_triple: 1440,
        prix_double: 1590,
        prix_simple: 1890,
        duree: 11,
        type: 'économique',
        hotel: 'A/Saafa Hotels',
        hotel_makkah: 'Moka Hotel',
        hotel_medina: 'A/Saafa Hotels',
        nuits_makkah: 5,
        nuits_medina: 5,
        transport: 'Vol direct Tunis-Jeddah',
        ville_depart: 'Tunis',
        date_depart: '2025-12-24',
        date_retour: '2026-01-03',
        disponible: true,
        services: '• Billet d\'avion aller-retour\n• Hébergement en hôtel\n• Transferts internes\n• Guide spirituel\n• Cours sur la Omra\n• Visa tourisme'
      },
      {
        id: 2,
        titre: 'OMRA NOVEMBRE 2026 - CONFORT',
        description: 'Formule confort pour une Omra spirituelle avec hébergement de qualité et services premium. Accompagnement personnalisé tout au long du séjour.',
        prix: 1490,
        prix_quadruple: 1190,
        prix_triple: 1340,
        prix_double: 1490,
        prix_simple: 1790,
        duree: 11,
        type: 'confort',
        hotel: '4 étoiles',
        hotel_makkah: 'Hôtel 4 étoiles',
        hotel_medina: 'Hôtel 4 étoiles',
        nuits_makkah: 5,
        nuits_medina: 5,
        transport: 'Vol direct Tunis-Jeddah',
        ville_depart: 'Tunis',
        date_depart: '2026-11-10',
        date_retour: '2026-11-20',
        disponible: true
      },
      {
        id: 3,
        titre: 'OMRA RAMADAN 2026',
        description: 'Vivez les nuits bénies du Ramadan à La Mecque et Médine. Formule spéciale avec cours spirituels et veillées de prière.',
        prix: 3000,
        prix_quadruple: 2500,
        prix_triple: 2750,
        prix_double: 3000,
        prix_simple: 3500,
        duree: 15,
        type: 'ramadan',
        hotel: '5 étoiles',
        hotel_makkah: 'Hôtel 5 étoiles',
        hotel_medina: 'Hôtel 5 étoiles',
        nuits_makkah: 7,
        nuits_medina: 7,
        transport: 'Vol direct Tunis-Jeddah',
        ville_depart: 'Tunis',
        date_depart: '2026-03-08',
        date_retour: '2026-03-22',
        disponible: true
      },
      {
        id: 4,
        titre: 'OMRA OCTOBRE 2026 - CONFORT',
        description: 'Formule confort pour une Omra automnale dans des conditions optimales.',
        prix: 1490,
        prix_quadruple: 1190,
        prix_triple: 1340,
        prix_double: 1490,
        prix_simple: 1790,
        duree: 11,
        type: 'confort',
        hotel: '4 étoiles',
        ville_depart: 'Tunis',
        date_depart: '2026-10-20',
        date_retour: '2026-10-30',
        disponible: true
      },
      {
        id: 5,
        titre: 'OMRA PAS CHER - OCTOBRE 2026',
        description: 'Formule économique pour une Omra accessible à tous.',
        prix: 1190,
        prix_quadruple: 990,
        prix_triple: 1090,
        prix_double: 1190,
        prix_simple: 1390,
        duree: 11,
        type: 'économique',
        hotel: '3 étoiles',
        ville_depart: 'Tunis',
        date_depart: '2026-10-20',
        date_retour: '2026-10-30',
        disponible: true
      },
      {
        id: 6,
        titre: 'OMRA SEPTEMBRE 2026 - CONFORT',
        description: 'Formule confort pour une Omra de début d\'automne.',
        prix: 1490,
        prix_quadruple: 1190,
        prix_triple: 1340,
        prix_double: 1490,
        prix_simple: 1790,
        duree: 11,
        type: 'confort',
        hotel: '4 étoiles',
        ville_depart: 'Tunis',
        date_depart: '2026-09-23',
        date_retour: '2026-10-03',
        disponible: true
      },
      {
        id: 7,
        titre: 'OMRA PREMIUM 2026',
        description: 'Expérience ultime avec hôtels de luxe et services VIP. Accompagnement personnalisé 24h/24.',
        prix: 4500,
        prix_quadruple: 3800,
        prix_triple: 4150,
        prix_double: 4500,
        prix_simple: 5500,
        duree: 14,
        type: 'premium',
        hotel: 'Hôtel de luxe',
        hotel_makkah: 'Hôtel de luxe vue Mosquée',
        hotel_medina: 'Hôtel de luxe',
        nuits_makkah: 7,
        nuits_medina: 6,
        transport: 'Vol direct Tunis-Jeddah + transferts VIP',
        ville_depart: 'Tunis',
        date_depart: '2026-05-15',
        date_retour: '2026-05-28',
        disponible: true
      }
    ];
    this.filteredPacks = [...this.packs];
    this.sortPacks();
  }

  // ============ FILTRES ET TRI ============
  filterPacks() {
    let filtered = [...this.packs];

    if (this.searchQuery) {
      const query = this.searchQuery.toLowerCase();
      filtered = filtered.filter(pack =>
        pack.titre.toLowerCase().includes(query) ||
        pack.description?.toLowerCase().includes(query) ||
        pack.type?.toLowerCase().includes(query)
      );
    }

    if (this.typeFilter && this.typeFilter !== 'tous') {
      filtered = filtered.filter(pack =>
        pack.type && pack.type.toLowerCase() === this.typeFilter.toLowerCase()
      );
    }

    this.filteredPacks = filtered;
    this.sortPacks();
  }

  sortPacks() {
    switch (this.sortBy) {
      case 'date':
        this.filteredPacks.sort((a, b) =>
          new Date(a.date_depart).getTime() - new Date(b.date_depart).getTime()
        );
        break;
      case 'prix-asc':
        this.filteredPacks.sort((a, b) => a.prix - b.prix);
        break;
      case 'prix-desc':
        this.filteredPacks.sort((a, b) => b.prix - a.prix);
        break;
      case 'duree':
        this.filteredPacks.sort((a, b) => b.duree - a.duree);
        break;
    }
  }

  resetFilters() {
    this.searchQuery = '';
    this.typeFilter = 'tous';
    this.sortBy = 'date';
    this.filteredPacks = [...this.packs];
    this.sortPacks();
  }

  // ============ GESTION DES PACKS ============
  viewPackDetails(pack: any) {
    this.selectedPack = pack;
    this.showDetailsModal = true;
    this.showReservationModal = false;
  }

  closeDetailsModal() {
    this.showDetailsModal = false;
    this.selectedPack = null;
  }

  openReservationForm(pack: any, event?: Event) {
    if (event) {
      event.stopPropagation();
    }
    this.selectedPack = pack;
    this.showReservationModal = true;
    this.showDetailsModal = false;

    // Réinitialiser le formulaire pour qu'il soit vide
    this.resetForm();

    const personnes = this.reservationForm.get('nombre_personnes')?.value || 1;
    this.reservationForm.patchValue({
      nombre_chambres: Math.ceil(personnes / 2)
    });
  }

  closeReservationModal() {
    this.showReservationModal = false;
  }

  // ============ SOUMISSION DU FORMULAIRE ============
  async submitReservation() {
    // Marquer tous les champs comme touchés
    Object.keys(this.reservationForm.controls).forEach(key => {
      this.reservationForm.get(key)?.markAsTouched();
    });

    if (this.reservationForm.invalid) {
      const alert = await this.alertCtrl.create({
        header: 'Formulaire incomplet',
        message: 'Veuillez remplir tous les champs obligatoires correctement.',
        buttons: ['OK']
      });
      await alert.present();
      return;
    }

    // Vérifier que le token existe (utilisateur connecté)
    const token = localStorage.getItem('token');

    if (!token) {
      const alert = await this.alertCtrl.create({
        header: 'Non connecté',
        message: 'Vous devez être connecté pour effectuer une réservation.',
        buttons: [{
          text: 'Se connecter',
          handler: () => {
            this.router.navigate(['/login']);
          }
        }, {
          text: 'Annuler',
          role: 'cancel'
        }]
      });
      await alert.present();
      return;
    }

    const loading = await this.loadingCtrl.create({
      message: 'Enregistrement de votre réservation...',
      spinner: 'crescent'
    });
    await loading.present();

    // Calculer le prix total
    const prixTotal = this.calculateTotal();
    const acompte = this.reservationForm.value.acompte || 0;

    // PRÉPARER LES DONNÉES POUR L'API - SANS NULL
    const reservationData = {
      // Relations
      pack_id: this.selectedPack.id,

      // Informations personnelles
      nom: this.reservationForm.value.nom,
      prenom: this.reservationForm.value.prenom,
      email: this.reservationForm.value.email,
      telephone: this.reservationForm.value.telephone,
      date_naissance: this.reservationForm.value.date_naissance,
      lieu_naissance: this.reservationForm.value.lieu_naissance,
      nationalite: this.reservationForm.value.nationalite,
      passeport_numero: this.reservationForm.value.passeport_numero.toUpperCase(),
      passeport_expiration: this.reservationForm.value.passeport_expiration,

      // Adresse
      adresse: this.reservationForm.value.adresse,
      code_postal: this.reservationForm.value.code_postal,
      ville: this.reservationForm.value.ville,
      pays: this.reservationForm.value.pays,

      // Détails réservation
      nombre_personnes: this.reservationForm.value.nombre_personnes,
      nombre_chambres: this.reservationForm.value.nombre_chambres,

      // ✅ Booléens
      assurance: this.reservationForm.value.assurance ? true : false,
      visa: this.reservationForm.value.visa ? true : false,
      transport_local: this.reservationForm.value.transport_local ? true : false,
      guide_prive: this.reservationForm.value.guide_prive ? true : false,

      // Préférences
      type_chambre: this.reservationForm.value.type_chambre,
      regime_alimentaire: this.reservationForm.value.regime_alimentaire,
      regime_alimentaire_autre: this.reservationForm.value.regime_alimentaire === 'autre'
        ? this.reservationForm.value.regime_alimentaire_autre
        : '',  // ⬅️ '' au lieu de null

      // ✅ Booléen
      probleme_sante: this.reservationForm.value.probleme_sante ? true : false,
      informations_medicales: this.reservationForm.value.probleme_sante
        ? this.reservationForm.value.informations_medicales
        : '',  // ⬅️ '' au lieu de null

      // Paiement
      prix_total: prixTotal,
      acompte: acompte,
      mode_paiement: this.reservationForm.value.mode_paiement,

      // Notes
      demandes_speciales: this.reservationForm.value.notes_pelerin,

      // ✅ CHAMPS OBLIGATOIRES
      statut_paiement: acompte > 0 ? 'partiel' : 'en_attente',
      statut: 'en_attente',

      // ✅ Champs optionnels - PAS DE NULL
      accompagnants: undefined,  // ⬅️ undefined au lieu de null
      reference_paiement: undefined,  // ⬅️ undefined au lieu de null
      date_depart: this.selectedPack.date_depart || undefined,
      date_retour: this.selectedPack.date_retour || undefined,
      notes_agent: undefined,
      notes_pelerin: this.reservationForm.value.notes_pelerin || undefined,
      metadata: undefined,
      code_reservation: 'OMRA-' + new Date().getTime().toString().slice(-8)
    };

    console.log('Données envoyées à la table reservations:', reservationData);

    // Appel API pour sauvegarder DANS LA TABLE RESERVATIONS
    this.reservationService.createReservation(reservationData).subscribe({
      next: async (response) => {
        await loading.dismiss();
        console.log('Réservation créée avec succès:', response);

        if (response.success) {
          // Succès - réservation stockée en base
          const alert = await this.alertCtrl.create({
            header: '✅ Réservation confirmée',
            message: `
              <div style="text-align: center;">
                <p style="margin-bottom: 15px;">Votre réservation a bien été enregistrée dans la base de données.</p>
                <p style="color: #1e3c72; font-weight: 600;">Un agent vous contactera très prochainement.</p>
                <p style="font-size: 0.9rem; color: #666;">Réf: ${response.data?.code_reservation || reservationData.code_reservation}</p>
              </div>
            `,
            buttons: [{
              text: 'Fermer',
              handler: () => {
                this.closeReservationModal();
                // Réinitialiser le formulaire
                this.resetForm();
              }
            }]
          });
          await alert.present();
        } else {
          // Erreur retournée par l'API
          const alert = await this.alertCtrl.create({
            header: '❌ Erreur',
            message: response.message || 'Une erreur est survenue lors de l\'enregistrement.',
            buttons: ['OK']
          });
          await alert.present();
        }
      },
      error: async (error) => {
        await loading.dismiss();
        console.error('Erreur lors de la création de la réservation:', error);

        // Afficher l'erreur détaillée
        let errorMessage = 'Impossible de communiquer avec le serveur.';

        if (error.error?.message) {
          errorMessage = error.error.message;
        } else if (error.message) {
          errorMessage = error.message;
        }

        // Si erreur de validation (422), afficher les détails
        if (error.status === 422 && error.error?.errors) {
          const errors = error.error.errors;
          errorMessage = 'Erreurs de validation:\n';
          Object.keys(errors).forEach(key => {
            errorMessage += `- ${errors[key].join(', ')}\n`;
          });
        } else if (error.status === 401) {
          errorMessage = 'Session expirée. Veuillez vous reconnecter.';
          setTimeout(() => {
            this.logout();
          }, 2000);
        } else if (error.status === 0) {
          errorMessage = 'Impossible de joindre le serveur. Vérifiez votre connexion.';
        }

        const alert = await this.alertCtrl.create({
          header: '❌ Erreur',
          message: errorMessage,
          buttons: ['OK']
        });
        await alert.present();
      }
    });
  }

  // ============ MÉTHODES POUR LES STATISTIQUES ============
  getActivePacksCount(): number {
    return this.packs.filter(p => p.disponible !== false).length;
  }

  getStartingPrice(): number {
    if (this.packs.length === 0) return 0;
    return Math.min(...this.packs.map(p => p.prix));
  }

  getPacksAssocies(currentPack: any): any[] {
    return this.packs
      .filter(p => p.id !== currentPack.id)
      .filter(p => p.type === currentPack.type || Math.abs(p.prix - currentPack.prix) < 1000)
      .slice(0, 3);
  }

  // ============ UTILS ============
  getServicesList(services: string): string[] {
    if (!services) return [];
    return services.split('\n').map(s => s.replace('•', '').trim()).filter(s => s.length > 0);
  }

  formatDate(dateString: string): string {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
    } catch {
      return dateString;
    }
  }

  // Calcul du prix total
  calculateTotal(): number {
    const typeChambre = this.reservationForm.get('type_chambre')?.value || 'double';
    const nombrePersonnes = this.reservationForm.get('nombre_personnes')?.value || 1;

    if (!this.selectedPack) return 0;

    let prixUnitaire = this.selectedPack.prix_double || this.selectedPack.prix;

    switch (typeChambre) {
      case 'quadruple':
        prixUnitaire = this.selectedPack.prix_quadruple || this.selectedPack.prix * 0.8;
        break;
      case 'triple':
        prixUnitaire = this.selectedPack.prix_triple || this.selectedPack.prix * 0.9;
        break;
      case 'double':
        prixUnitaire = this.selectedPack.prix_double || this.selectedPack.prix;
        break;
      case 'simple':
        prixUnitaire = this.selectedPack.prix_simple || this.selectedPack.prix * 1.2;
        break;
    }

    return prixUnitaire * nombrePersonnes;
  }

  // Mise à jour du nombre de chambres
  onNombrePersonnesChange() {
    const personnes = this.reservationForm.get('nombre_personnes')?.value || 1;
    const chambres = Math.max(1, Math.ceil(personnes / 2));
    this.reservationForm.patchValue({
      nombre_chambres: chambres
    });
  }

  // Label du type de chambre
  getTypeChambreLabel(type: string): string {
    const option = this.typeChambreOptions.find(opt => opt.value === type);
    return option?.label || type;
  }

  // Réinitialiser le formulaire (vide)
  resetForm() {
    this.reservationForm.reset({
      nombre_personnes: 1,
      nombre_chambres: 1,
      type_chambre: 'double',
      assurance: false,
      visa: false,
      transport_local: true,
      guide_prive: false,
      regime_alimentaire: 'standard',
      regime_alimentaire_autre: '',
      probleme_sante: false,
      informations_medicales: '',
      acompte: 200,
      mode_paiement: 'especes',
      notes_pelerin: ''
    });
  }

  // ============ DÉCONNEXION ============
  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.router.navigate(['/login']);
  }
}
