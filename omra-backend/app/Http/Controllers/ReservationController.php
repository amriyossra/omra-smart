<?php

namespace App\Http\Controllers;

use App\Models\Reservation;
use App\Models\Pack;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\DB;

class ReservationController extends Controller
{
    /**
     * Constructeur - Applique le middleware auth.
     */
    public function __construct()
    {
        $this->middleware('auth:sanctum');
    }

    /**
     * Afficher toutes les réservations du pèlerin connecté.
     *
     * @param  \Illuminate\Http\Request  $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function index(Request $request)
    {
        try {
            $reservations = Reservation::with(['pack' => function ($query) {
                    $query->select('id', 'titre', 'description', 'prix', 'duree', 'hotel', 'transport', 'user_id');
                }])
                ->where('user_id', Auth::id())
                ->orderBy('created_at', 'desc')
                ->get();

            return response()->json([
                'success' => true,
                'data' => $reservations
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Erreur lors de la récupération des réservations',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Créer une nouvelle réservation.
     *
     * @param  \Illuminate\Http\Request  $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function store(Request $request)
    {
        // Validation des données
        $validator = Validator::make($request->all(), [
            // ID du pack requis
            'pack_id' => 'required|exists:packs,id',

            // Informations personnelles
            'nom' => 'required|string|max:100',
            'prenom' => 'required|string|max:100',
            'email' => 'required|email|max:255',
            'telephone' => 'required|string|max:20',
            'date_naissance' => 'nullable|date',
            'lieu_naissance' => 'nullable|string|max:100',
            'nationalite' => 'nullable|string|max:50',
            'passeport_numero' => 'nullable|string|max:20',
            'passeport_expiration' => 'nullable|date|after:today',

            // Adresse
            'adresse' => 'nullable|string|max:255',
            'code_postal' => 'nullable|string|max:10',
            'ville' => 'nullable|string|max:100',
            'pays' => 'nullable|string|max:50',

            // Détails réservation
            'nombre_personnes' => 'required|integer|min:1|max:20',
            'nombre_chambres' => 'required|integer|min:1|max:10',
            'accompagnants' => 'nullable|array',
            'accompagnants.*.nom' => 'required_with:accompagnants|string|max:100',
            'accompagnants.*.prenom' => 'required_with:accompagnants|string|max:100',
            'accompagnants.*.date_naissance' => 'nullable|date',
            'accompagnants.*.passeport' => 'nullable|string|max:20',

            // Options
            'assurance' => 'nullable|boolean',
            'visa' => 'nullable|boolean',
            'transport_local' => 'nullable|boolean',
            'guide_prive' => 'nullable|boolean',
            'demandes_speciales' => 'nullable|string|max:1000',

            // Préférences
            'type_chambre' => 'nullable|in:simple,double,triple,quadruple,suite',
            'regime_alimentaire' => 'nullable|in:normal,vegetarien,halal,sans_gluten,autre',
            'regime_alimentaire_autre' => 'required_if:regime_alimentaire,autre|nullable|string|max:100',

            // Médical
            'probleme_sante' => 'nullable|boolean',
            'informations_medicales' => 'required_if:probleme_sante,true|nullable|string|max:1000',

            // Paiement
            'mode_paiement' => 'nullable|string|max:50',
            'acompte' => 'nullable|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Erreur de validation',
                'errors' => $validator->errors()
            ], 422);
        }

        DB::beginTransaction();

        try {
            // Récupérer le pack
            $pack = Pack::findOrFail($request->pack_id);

            // Vérifier si le pack est disponible
            if (!$pack->disponible) {
                return response()->json([
                    'success' => false,
                    'message' => 'Ce pack n\'est pas disponible actuellement'
                ], 400);
            }

            // Calculer le prix total
            $prixTotal = $pack->prix * $request->nombre_personnes;

            // Ajouter les options
            if ($request->assurance) $prixTotal += 150 * $request->nombre_personnes;
            if ($request->visa) $prixTotal += 120 * $request->nombre_personnes;
            if ($request->transport_local) $prixTotal += 200 * $request->nombre_personnes;
            if ($request->guide_prive) $prixTotal += 300 * $request->nombre_personnes;

            // Créer la réservation
            $reservation = new Reservation();
            $reservation->user_id = Auth::id();
            $reservation->pack_id = $request->pack_id;

            // Informations personnelles
            $reservation->nom = $request->nom;
            $reservation->prenom = $request->prenom;
            $reservation->email = $request->email;
            $reservation->telephone = $request->telephone;
            $reservation->date_naissance = $request->date_naissance;
            $reservation->lieu_naissance = $request->lieu_naissance;
            $reservation->nationalite = $request->nationalite ?? 'Tunisienne';
            $reservation->passeport_numero = $request->passeport_numero;
            $reservation->passeport_expiration = $request->passeport_expiration;

            // Adresse
            $reservation->adresse = $request->adresse;
            $reservation->code_postal = $request->code_postal;
            $reservation->ville = $request->ville;
            $reservation->pays = $request->pays ?? 'Tunisie';

            // Détails
            $reservation->nombre_personnes = $request->nombre_personnes;
            $reservation->nombre_chambres = $request->nombre_chambres;
            $reservation->accompagnants = $request->accompagnants;

            // Options
            $reservation->assurance = $request->assurance ?? false;
            $reservation->visa = $request->visa ?? false;
            $reservation->transport_local = $request->transport_local ?? false;
            $reservation->guide_prive = $request->guide_prive ?? false;
            $reservation->demandes_speciales = $request->demandes_speciales;

            // Préférences
            $reservation->type_chambre = $request->type_chambre ?? 'double';
            $reservation->regime_alimentaire = $request->regime_alimentaire ?? 'halal';
            $reservation->regime_alimentaire_autre = $request->regime_alimentaire_autre;

            // Médical
            $reservation->probleme_sante = $request->probleme_sante ?? false;
            $reservation->informations_medicales = $request->informations_medicales;

            // Paiement
            $reservation->prix_total = $prixTotal;
            $reservation->acompte = $request->acompte ?? 0;
            $reservation->statut_paiement = $request->acompte > 0 ? 'partiel' : 'en_attente';
            $reservation->mode_paiement = $request->mode_paiement;

            // Dates de départ/retour depuis le pack
            $reservation->date_depart = now()->addDays(30); // À adapter selon votre logique
            $reservation->date_retour = now()->addDays(30 + $pack->duree);

            $reservation->save();

            DB::commit();

            // Charger la relation pack
            $reservation->load('pack');

            return response()->json([
                'success' => true,
                'message' => 'Réservation créée avec succès',
                'data' => $reservation
            ], 201);

        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'success' => false,
                'message' => 'Erreur lors de la création de la réservation',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Afficher une réservation spécifique.
     *
     * @param  int  $id
     * @return \Illuminate\Http\JsonResponse
     */
    public function show($id)
    {
        try {
            $reservation = Reservation::with('pack')
                ->where('user_id', Auth::id())
                ->findOrFail($id);

            return response()->json([
                'success' => true,
                'data' => $reservation
            ]);

        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Réservation non trouvée'
            ], 404);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Erreur lors de la récupération de la réservation',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Mettre à jour une réservation (uniquement si en attente).
     *
     * @param  \Illuminate\Http\Request  $request
     * @param  int  $id
     * @return \Illuminate\Http\JsonResponse
     */
    public function update(Request $request, $id)
    {
        try {
            $reservation = Reservation::where('user_id', Auth::id())
                ->whereIn('statut', ['en_attente', 'confirmee'])
                ->findOrFail($id);

            // Validation des champs modifiables
            $validator = Validator::make($request->all(), [
                'telephone' => 'sometimes|string|max:20',
                'adresse' => 'sometimes|string|max:255',
                'code_postal' => 'sometimes|string|max:10',
                'ville' => 'sometimes|string|max:100',
                'demandes_speciales' => 'sometimes|string|max:1000',
                'regime_alimentaire' => 'sometimes|in:normal,vegetarien,halal,sans_gluten,autre',
                'regime_alimentaire_autre' => 'required_if:regime_alimentaire,autre|nullable|string|max:100',
                'informations_medicales' => 'sometimes|string|max:1000',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Erreur de validation',
                    'errors' => $validator->errors()
                ], 422);
            }

            // Mettre à jour uniquement les champs autorisés
            $reservation->fill($request->only([
                'telephone',
                'adresse',
                'code_postal',
                'ville',
                'demandes_speciales',
                'regime_alimentaire',
                'regime_alimentaire_autre',
                'informations_medicales',
            ]));

            $reservation->save();

            return response()->json([
                'success' => true,
                'message' => 'Réservation mise à jour avec succès',
                'data' => $reservation
            ]);

        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Réservation non trouvée ou non modifiable'
            ], 404);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Erreur lors de la mise à jour',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Annuler une réservation.
     *
     * @param  int  $id
     * @return \Illuminate\Http\JsonResponse
     */
    public function destroy($id)
    {
        DB::beginTransaction();

        try {
            $reservation = Reservation::where('user_id', Auth::id())
                ->whereIn('statut', ['en_attente', 'confirmee'])
                ->findOrFail($id);

            $reservation->statut = 'annulee';
            $reservation->date_annulation = now();
            $reservation->save();

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Réservation annulée avec succès'
            ]);

        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Réservation non trouvée ou non annulable'
            ], 404);
        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'success' => false,
                'message' => 'Erreur lors de l\'annulation',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Obtenir les statistiques des réservations du pèlerin.
     *
     * @return \Illuminate\Http\JsonResponse
     */
    public function statistiques()
    {
        try {
            $userId = Auth::id();

            if (!$userId) {
                return response()->json([
                    'success' => false,
                    'message' => 'Utilisateur non authentifié'
                ], 401);
            }

            $stats = [
                'totalReservations' => Reservation::where('user_id', $userId)->count(),
                'reservationsConfirmees' => Reservation::where('user_id', $userId)
                    ->where('statut', 'confirmee')
                    ->count(),
                'reservationsEnCours' => Reservation::where('user_id', $userId)
                    ->whereIn('statut', ['en_attente', 'confirmee'])
                    ->count(),
                'prochainsDeparts' => Reservation::where('user_id', $userId)
                    ->where('statut', 'confirmee')
                    ->where('date_depart', '>=', now())
                    ->count()
            ];

            return response()->json([
                'success' => true,
                'data' => $stats
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Erreur lors du calcul des statistiques',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Vérifier la disponibilité d'un pack pour une date.
     *
     * @param  \Illuminate\Http\Request  $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function checkDisponibilite(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'pack_id' => 'required|exists:packs,id',
            'date_depart' => 'required|date|after:today',
            'nombre_personnes' => 'required|integer|min:1',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'errors' => $validator->errors()
            ], 422);
        }

        try {
            $pack = Pack::findOrFail($request->pack_id);

            // Logique de disponibilité à implémenter selon vos règles
            $reservationsExistantes = Reservation::where('pack_id', $request->pack_id)
                ->where('date_depart', $request->date_depart)
                ->whereIn('statut', ['confirmee', 'en_cours'])
                ->sum('nombre_personnes');

            $placesDisponibles = 50; // Capacité maximale par départ
            $estDisponible = $reservationsExistantes + $request->nombre_personnes <= $placesDisponibles;

            return response()->json([
                'success' => true,
                'data' => [
                    'disponible' => $estDisponible,
                    'places_restantes' => max(0, $placesDisponibles - $reservationsExistantes),
                    'prix_total' => $pack->prix * $request->nombre_personnes,
                ]
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Erreur lors de la vérification de disponibilité',
                'error' => $e->getMessage()
            ], 500);
        }
    }
}
