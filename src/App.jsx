import { Routes, Route, Navigate } from 'react-router-dom';
import '@/App.css'

import HomePage from '@/pages/home/HomePage';
import LoginPage from '@/pages/users/LoginPage';
import RegisterPage from '@/pages/users/RegisterPage';
import ProfilPage from '@/pages/users/ProfilPage';
import UserProfilPage from '@/pages/users/UserProfilPage';
import AdminProfilPage from '@/pages/users/AdminProfilPage';
import UsersPage from '@/pages/users/UsersPage';
import OAuthCallbackPage from '@/pages/users/OAuthCallbackPage';
import BibliothequePage from '@/pages/bibliotheque/BibliothequePage';
import JournalDetailPage from '@/pages/bibliotheque/JournalDetailPage';
import FilDuMondePage from '@/pages/bibliotheque/FilDuMondePage';
import LivreImpressionPage from '@/pages/bibliotheque/LivreImpressionPage';
import LivreDetailPage from '@/pages/bibliotheque/LivreDetailPage';
import SalonPage from '@/pages/bibliotheque/SalonPage';
import CivilisationsPage from '@/pages/civilisations/CivilisationsPage';
import CivilisationPage from '@/pages/civilisations/CivilisationPage';
import VilleDetailPage from '@/pages/civilisations/VilleDetailPage';
import VilleRedirection from '@/pages/civilisations/VilleRedirection';
import QuartierDetailPage from '@/pages/civilisations/QuartierDetailPage';
import ReligionsPage from '@/pages/religions/ReligionsPage';
import ReligionPage from '@/pages/religions/ReligionPage';
import CommercesPage from '@/pages/commerces/CommercesPage';
import CommercePage from '@/pages/commerces/CommercePage';
import AlliancesPage from '@/pages/alliances/AlliancesPage';
import AlliancePage from '@/pages/alliances/AlliancePage';
import GuerresPage from '@/pages/guerres/GuerresPage';
import GuerrePage from '@/pages/guerres/GuerrePage';
import PersonnagesPage from '@/pages/personnages/PersonnagesPage';
import PersonnagePage from '@/pages/personnages/PersonnagePage';
import CodexPage from '@/pages/codex/CodexPage';
import RoadmapPage from '@/pages/roadmap/RoadmapPage';
import AidesPage from '@/pages/aides/AidesPage';
import OutilsPage from '@/pages/outils/OutilsPage';
import ElectionsPage from '@/pages/elections/ElectionsPage';
import ElectionPage from '@/pages/elections/ElectionPage';
import ActionsSecretesPage from '@/pages/actions/ActionsSecretesPage';
import FermesPage from '@/pages/fermes/FermesPage';
import CalendrierPage from '@/pages/calendrier/CalendrierPage';
import ChroniquesPage from '@/pages/chroniques/ChroniquesPage';
import MaisonsPage from '@/pages/maisons/MaisonsPage';
import MaisonPage from '@/pages/maisons/MaisonPage';
import AdminDimensionsPage from '@/pages/admin/AdminDimensionsPage';
import AdminPersonnagesPage from '@/pages/admin/AdminPersonnagesPage';
import ModerationPage from '@/pages/moderation/ModerationPage';
import AdminMondePage from '@/pages/admin/AdminMondePage';
import AdminScoreRpPage from '@/pages/admin/AdminScoreRpPage';
import NotFoundPage from '@/pages/not-found/NotFoundPage';

import Footer from '@/components/layout/Footer'
import HorsLigne from '@/components/layout/HorsLigne'
import { RouteTitle } from '@/utils/pageTitle';
import AnnonceRoles from '@/components/layout/AnnonceRoles';
import { useVersionRoles } from '@/services/syncRoles';

export default function App() {
  // Rôles du site changés (services/syncRoles.js) : la page en cours est remontée, ses droits recalculés sans rechargement
  const { version: versionRoles, annonce, fermerAnnonce } = useVersionRoles();
  return (
    <div className='mx-auto pt-20 min-h-screen flex flex-col'>
      <main className='flex-1'>
        <RouteTitle />
        <Routes key={versionRoles}>
          <Route path="/" element={<HomePage />} />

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
      </main>
      <Footer />
      <HorsLigne />
      <AnnonceRoles annonce={annonce} onClose={fermerAnnonce} />
    </div>
  );
}
