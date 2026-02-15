import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ReservationData {
  // Relations
  user_id?: number;
  pack_id: number;

  // Informations personnelles
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  date_naissance: string;
  lieu_naissance: string;
  nationalite: string;
  passeport_numero: string;
  passeport_expiration: string;

  // Adresse
  adresse: string;
  code_postal: string;
  ville: string;
  pays: string;

  // Détails réservation
  nombre_personnes: number;
  nombre_chambres: number;
  accompagnants?: any;

  // Options
  assurance: boolean;
  visa: boolean;
  transport_local: boolean;
  guide_prive: boolean;
  demandes_speciales?: string;

  // Préférences
  type_chambre: string;
  regime_alimentaire: string;
  regime_alimentaire_autre?: string;

  // Médical
  probleme_sante: boolean;
  informations_medicales?: string;

  // Paiement
  prix_total: number;
  acompte?: number;
  statut_paiement: string;
  mode_paiement: string;
  reference_paiement?: string;

  // Statut
  statut: string;
  date_depart?: string;
  date_retour?: string;

  // Notes
  notes_pelerin?: string;

  // Métadonnées
  code_reservation?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ReservationService {
  private apiUrl = 'http://localhost:8000/api/reservations'; // À adapter selon ton API

  constructor(private http: HttpClient) { }

  /**
   * Crée une nouvelle réservation
   */
  createReservation(data: ReservationData): Observable<any> {
    return this.http.post(this.apiUrl, data);
  }

  /**
   * Récupère toutes les réservations d'un pèlerin
   */
  getMesReservations(userId: number): Observable<any> {
    return this.http.get(`${this.apiUrl}/user/${userId}`);
  }

  /**
   * Récupère une réservation par son code
   */
  getReservationByCode(code: string): Observable<any> {
    return this.http.get(`${this.apiUrl}/code/${code}`);
  }

  /**
   * Annule une réservation
   */
  annulerReservation(id: number, motif?: string): Observable<any> {
    return this.http.patch(`${this.apiUrl}/${id}/annuler`, { motif });
  }
}
