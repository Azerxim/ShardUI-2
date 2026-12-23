import { Suspense, lazy, useEffect, useRef } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import '@/fonts/polices.css'
import '@/App.css'

import Footer from '@/components/layout/Footer'
import NavigationInterne from '@/components/layout/NavigationInterne'
import { clePage } from '@/services/navigation';
import FiletErreur from '@/components/layout/FiletErreur'
import HorsLigne from '@/components/layout/HorsLigne'
import { RouteTitle } from '@/utils/pageTitle';
import AnnonceRoles from '@/components/layout/AnnonceRoles';
import { useVersionRoles } from '@/services/syncRoles';

// Une page = un fichier du build, téléchargé à la première visite seulement
const HomePage = lazy(() => import('@/pages/home/HomePage'));
const MonRoyaumePage = lazy(() => import('@/pages/royaume/MonRoyaumePage'));
const LoginPage = lazy(() => import('@/pages/users/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/users/RegisterPage'));
const ProfilPage = lazy(() => import('@/pages/users/ProfilPage'));
const UserProfilPage = lazy(() => import('@/pages/users/UserProfilPage'));
const AdminProfilPage = lazy(() => import('@/pages/users/AdminProfilPage'));
const UsersPage = lazy(() => import('@/pages/users/UsersPage'));
const OAuthCallbackPage = lazy(() => import('@/pages/users/OAuthCallbackPage'));
const BibliothequePage = lazy(() => import('@/pages/bibliotheque/BibliothequePage'));
const JournalDetailPage = lazy(() => import('@/pages/bibliotheque/JournalDetailPage'));
const FilDuMondePage = lazy(() => import('@/pages/bibliotheque/FilDuMondePage'));
const LivreImpressionPage = lazy(() => import('@/pages/bibliotheque/LivreImpressionPage'));
const LivreDetailPage = lazy(() => import('@/pages/bibliotheque/LivreDetailPage'));
const SalonPage = lazy(() => import('@/pages/bibliotheque/SalonPage'));
const CivilisationsPage = lazy(() => import('@/pages/civilisations/CivilisationsPage'));
const CivilisationPage = lazy(() => import('@/pages/civilisations/CivilisationPage'));
const VilleDetailPage = lazy(() => import('@/pages/civilisations/VilleDetailPage'));
const VilleRedirection = lazy(() => import('@/pages/civilisations/VilleRedirection'));
const QuartierDetailPage = lazy(() => import('@/pages/civilisations/QuartierDetailPage'));
const ReligionsPage = lazy(() => import('@/pages/religions/ReligionsPage'));
const ReligionPage = lazy(() => import('@/pages/religions/ReligionPage'));
const CommercesPage = lazy(() => import('@/pages/commerces/CommercesPage'));
const CommercePage = lazy(() => import('@/pages/commerces/CommercePage'));
const AlliancesPage = lazy(() => import('@/pages/alliances/AlliancesPage'));
const AlliancePage = lazy(() => import('@/pages/alliances/AlliancePage'));
const GuerresPage = lazy(() => import('@/pages/guerres/GuerresPage'));
const GuerrePage = lazy(() => import('@/pages/guerres/GuerrePage'));
const PersonnagesPage = lazy(() => import('@/pages/personnages/PersonnagesPage'));
const PersonnagePage = lazy(() => import('@/pages/personnages/PersonnagePage'));
const CodexPage = lazy(() => import('@/pages/codex/CodexPage'));
const RoadmapPage = lazy(() => import('@/pages/roadmap/RoadmapPage'));
const AidesPage = lazy(() => import('@/pages/aides/AidesPage'));
const OutilsPage = lazy(() => import('@/pages/outils/OutilsPage'));
const ElectionsPage = lazy(() => import('@/pages/elections/ElectionsPage'));
const ElectionPage = lazy(() => import('@/pages/elections/ElectionPage'));
const ActionsSecretesPage = lazy(() => import('@/pages/actions/ActionsSecretesPage'));
const FermesPage = lazy(() => import('@/pages/fermes/FermesPage'));
const CalendrierPage = lazy(() => import('@/pages/calendrier/CalendrierPage'));
const ChroniquesPage = lazy(() => import('@/pages/chroniques/ChroniquesPage'));
const MaisonsPage = lazy(() => import('@/pages/maisons/MaisonsPage'));
const MaisonPage = lazy(() => import('@/pages/maisons/MaisonPage'));
const AdminDimensionsPage = lazy(() => import('@/pages/admin/AdminDimensionsPage'));
const AdminPersonnagesPage = lazy(() => import('@/pages/admin/AdminPersonnagesPage'));
const ModerationPage = lazy(() => import('@/pages/moderation/ModerationPage'));
const AdminMondePage = lazy(() => import('@/pages/admin/AdminMondePage'));
const AdminScoreRpPage = lazy(() => import('@/pages/admin/AdminScoreRpPage'));
const AnnoncesPage = lazy(() => import('@/pages/annonces/AnnoncesPage'));
const ContratsPage = lazy(() => import('@/pages/contrats/ContratsPage'));
const NotificationsPage = lazy(() => import('@/pages/notifications/NotificationsPage'));
const NotFoundPage = lazy(() => import('@/pages/not-found/NotFoundPage'));

// Le temps de recevoir la page : même hauteur, pour que le pied de page ne remonte pas
const Attente = () => <div className='min-h-screen' role='status' aria-busy='true'><span className='sr-only'>Chargement de la page…</span></div>;

// La page arrive après le document : le navigateur a pu chercher l'ancre de l'adresse (/#temps-rp) avant qu'elle existe.
// Placé dans le Suspense, donc monté en même temps que la première page.
function AncreInitiale() {
  useEffect(() => {
    if (!window.location.hash || window.scrollY > 0) return;
    document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView();
  }, []);
  return null;
}

export default function App() {
  // Rôles du site changés (services/syncRoles.js) : la page en cours est remontée, ses droits recalculés sans rechargement
  const { version: versionRoles, annonce, fermerAnnonce } = useVersionRoles();
  const { pathname } = useLocation();
  const contenuRef = useRef(null);
  return (
    <div className='mx-auto pt-20 min-h-screen flex flex-col'>
      <NavigationInterne contenuRef={contenuRef} />
      {/* tabIndex : reçoit le focus à chaque changement de page */}
      <main ref={contenuRef} tabIndex={-1} className='flex-1 outline-none'>
        <RouteTitle />
        <FiletErreur chemin={pathname}>
          <Suspense fallback={<Attente />}>
            {/* Une clé par page : aucune donnée d'une fiche ne reste sur la suivante */}
            <Routes key={`${versionRoles} ${clePage(pathname)}`}>
              <Route path="/" element={<HomePage />} />
              <Route path="/accueil" element={<HomePage site />} />
              <Route path="/mon-royaume" element={<MonRoyaumePage />} />

              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/auth/:provider/callback" element={<OAuthCallbackPage />} />
              <Route path="/profil" element={<ProfilPage />} />
              <Route path="/profil/:user_id" element={<UserProfilPage />} />
              <Route path="/users" element={<UsersPage />} />
              <Route path="/users/:user_id" element={<AdminProfilPage />} />

              <Route path="/bibliotheque" element={<BibliothequePage />} />
              <Route path="/bibliotheque/fil" element={<FilDuMondePage />} />
              <Route path="/bibliotheque/journal/:id" element={<JournalDetailPage />} />
              <Route path="/bibliotheque/journal" element={<Navigate to="/bibliotheque" replace />} />
              <Route path="/bibliotheque/livre/:id" element={<LivreDetailPage />} />
              <Route path="/bibliotheque/livre/:id/chapitre/:numero" element={<LivreDetailPage />} />
              <Route path="/bibliotheque/livre/:id/impression" element={<LivreImpressionPage />} />
              <Route path="/bibliotheque/livre" element={<Navigate to="/bibliotheque" replace />} />
              <Route path="/bibliotheque/salon/:cle" element={<SalonPage />} />
              <Route path="/bibliotheque/salon/:cle/fil/:filId" element={<SalonPage />} />

              <Route path="/civilisations" element={<CivilisationsPage />} />
              <Route path="/civilisation" element={<Navigate to="/civilisations" replace />} />
              <Route path="/civilisation/:id" element={<CivilisationPage />} />
              <Route path="/civilisation/:civ_id/ville/:id" element={<VilleDetailPage />} />
              <Route path="/ville/:id" element={<VilleRedirection />} />
              <Route path="/quartier/:id" element={<QuartierDetailPage />} />

              <Route path="/religions" element={<ReligionsPage />} />
              <Route path="/religion" element={<Navigate to="/religions" replace />} />
              <Route path="/religion/:id" element={<ReligionPage />} />

              <Route path="/commerces" element={<CommercesPage />} />
              <Route path="/commerce" element={<Navigate to="/commerces" replace />} />
              <Route path="/commerce/:id" element={<CommercePage />} />

              <Route path="/alliances" element={<AlliancesPage />} />
              <Route path="/alliance" element={<Navigate to="/alliances" replace />} />
              <Route path="/alliance/:id" element={<AlliancePage />} />

              <Route path="/guerres" element={<GuerresPage />} />
              <Route path="/guerre" element={<Navigate to="/guerres" replace />} />
              <Route path="/guerre/:id" element={<GuerrePage />} />

              <Route path="/personnages" element={<PersonnagesPage />} />
              <Route path="/personnage" element={<Navigate to="/personnages" replace />} />
              <Route path="/personnage/:id" element={<PersonnagePage />} />

              <Route path="/codex" element={<CodexPage />} />

              <Route path="/roadmap" element={<RoadmapPage />} />
              <Route path="/aides" element={<AidesPage />} />
              <Route path="/outils" element={<OutilsPage />} />
              <Route path="/elections" element={<ElectionsPage />} />
              <Route path="/election" element={<Navigate to="/elections" replace />} />
              <Route path="/election/:id" element={<ElectionPage />} />

              <Route path="/actions-secretes" element={<ActionsSecretesPage />} />
              <Route path="/fermes" element={<FermesPage />} />
              <Route path="/petites-annonces" element={<AnnoncesPage />} />
              <Route path="/contrats" element={<ContratsPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/calendrier" element={<CalendrierPage />} />
              <Route path="/chroniques" element={<ChroniquesPage />} />
              <Route path="/maisons" element={<MaisonsPage />} />
              <Route path="/maison" element={<Navigate to="/maisons" replace />} />
              <Route path="/maison/:id" element={<MaisonPage />} />

              <Route path="/admin" element={<Navigate to="/admin/dimensions" replace />} />
              <Route path="/admin/dimensions" element={<AdminDimensionsPage />} />
              <Route path="/admin/personnages" element={<AdminPersonnagesPage />} />
              <Route path="/moderation" element={<ModerationPage />} />
              <Route path="/admin/monde" element={<AdminMondePage />} />
              <Route path="/admin/score-rp" element={<AdminScoreRpPage />} />

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
            <AncreInitiale />
          </Suspense>
        </FiletErreur>
      </main>
      <Footer />
      <HorsLigne />
      <AnnonceRoles annonce={annonce} onClose={fermerAnnonce} />
    </div>
  );
}
