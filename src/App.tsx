import { Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { Toaster } from 'sonner';
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import AppLayout from '@/components/layout/AppLayout';
import ProtectedRoute from '@/components/shared/ProtectedRoute';
import { OnboardingModal } from '@/components/shared/OnboardingModal';
import { lazyPage, preloadPages } from '@/lib/lazy-page';

// Auth Pages
const LoginPage = lazyPage(() => import('@/features/auth/LoginPage'));
const RegisterPage = lazyPage(() => import('@/features/auth/RegisterPage'));
const ForgotPasswordPage = lazyPage(() => import('@/features/auth/ForgotPasswordPage'));
const ProfilePage = lazyPage(() => import('@/features/auth/ProfilePage'));
const VerificacionEmailPage = lazyPage(() => import('@/features/auth/VerificacionEmailPage'));
const ActualizarPasswordPage = lazyPage(() => import('@/features/auth/ActualizarPasswordPage'));

// Temporadas Pages
const TemporadasPage = lazyPage(() => import('@/features/temporadas/TemporadasPage'));
const TemporadaForm = lazyPage(() => import('@/features/temporadas/TemporadaForm'));
const TemporadaDetailPage = lazyPage(() => import('@/features/temporadas/TemporadaDetailPage'));

// Planificacion Pages
const PlanificacionPage = lazyPage(() => import('@/features/planificacion/PlanificacionPage'));

// Ejercicios Pages
const EjerciciosPage = lazyPage(() => import('@/features/ejercicios/EjerciciosPage'));
const EjercicioForm = lazyPage(() => import('@/features/ejercicios/EjercicioForm'));
const EjercicioDetailPage = lazyPage(() => import('@/features/ejercicios/EjercicioDetailPage'));

// Sesiones Pages
const SesionesPage = lazyPage(() => import('@/features/sesiones/SesionesPage'));
const SesionForm = lazyPage(() => import('@/features/sesiones/SesionForm'));
const SesionDetailPage = lazyPage(() => import('@/features/sesiones/SesionDetailPage'));

// Jugadores Pages
const JugadoresPage = lazyPage(() => import('@/features/jugadores/JugadoresPage'));
const EstadisticasPage = lazyPage(() => import('@/features/jugadores/EstadisticasPage'));
const JugadorForm = lazyPage(() => import('@/features/jugadores/JugadorForm'));
const JugadorDetailPage = lazyPage(() => import('@/features/jugadores/JugadorDetailPage'));

// Partidos Pages
const PartidosPage = lazyPage(() => import('@/features/partidos/PartidosPage'));
const PartidoForm = lazyPage(() => import('@/features/partidos/PartidoForm'));
const PartidoDetailPage = lazyPage(() => import('@/features/partidos/PartidoDetailPage'));

// Calendario
const CalendarioPage = lazyPage(() => import('@/features/calendario/CalendarioPage'));

// Dashboard
const DashboardPage = lazyPage(() => import('@/features/dashboard/DashboardPage'));

// Static Pages
const ContactoPage = lazyPage(() => import('@/features/contacto/ContactoPage'));
const TerminosPage = lazyPage(() => import('@/features/terminos/TerminosPage'));
const PrivacidadPage = lazyPage(() => import('@/features/privacidad/PrivacidadPage'));
const LandingPage = lazyPage(() => import('@/features/landing/LandingPage'));
const NotFoundPage = lazyPage(() => import('@/features/errors/NotFoundPage'));

function PageSpinner({ fullScreen = false }: { fullScreen?: boolean }) {
  return (
    <div className={`${fullScreen ? 'min-h-screen bg-background' : 'min-h-[50vh]'} flex items-center justify-center`}>
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent" />
    </div>
  );
}

// El menú sigue visible mientras carga la página
function LayoutRoute() {
  useEffect(() => {
    const timer = setTimeout(preloadPages, 2000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <AppLayout>
      <Suspense fallback={<PageSpinner />}><Outlet /></Suspense>
    </AppLayout>
  );
}

// Landing route: shows landing if not logged in, dashboard if logged in
function HomeRoute() {
  const { session, loading } = useAuth();
  if (loading) return <PageSpinner fullScreen />;
  return session ? <Navigate to="/dashboard" replace /> : <LandingPage />;
}

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<PageSpinner fullScreen />}>
          <Routes>
            {/* Landing */}
            <Route path="/" element={<HomeRoute />} />

            {/* Public Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/registro" element={<RegisterPage />} />
            <Route path="/recuperar-password" element={<ForgotPasswordPage />} />
            <Route path="/verificar-email" element={<VerificacionEmailPage />} />
            <Route path="/actualizar-password" element={<ActualizarPasswordPage />} />
            <Route path="/contacto" element={<ContactoPage />} />
            <Route path="/terminos" element={<TerminosPage />} />
            <Route path="/privacidad" element={<PrivacidadPage />} />

            {/* Protected Routes */}
            <Route element={<ProtectedRoute />}>
              <Route element={<LayoutRoute />}>
                <Route path="/dashboard" element={<><DashboardPage /><OnboardingModal /></>} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/perfil" element={<ProfilePage />} />

                {/* Temporadas Routes */}
                <Route path="/temporadas" element={<TemporadasPage />} />
                <Route path="/temporadas/nueva" element={<TemporadaForm />} />
                <Route path="/temporadas/:id" element={<TemporadaDetailPage />} />
                <Route path="/temporadas/:id/editar" element={<TemporadaForm />} />

                {/* Ejercicios Routes */}
                <Route path="/ejercicios" element={<EjerciciosPage esPorteros={false} />} />
                <Route path="/ejercicios/nuevo" element={<EjercicioForm esPorteros={false} />} />
                <Route path="/ejercicios/:id" element={<EjercicioDetailPage />} />
                <Route path="/ejercicios/:id/editar" element={<EjercicioForm esPorteros={false} />} />

                {/* Porteros Routes */}
                <Route path="/porteros" element={<EjerciciosPage esPorteros={true} />} />
                <Route path="/porteros/nuevo" element={<EjercicioForm esPorteros={true} />} />
                <Route path="/porteros/:id" element={<EjercicioDetailPage />} />
                <Route path="/porteros/:id/editar" element={<EjercicioForm esPorteros={true} />} />

                {/* Planificación & Sesiones Routes */}
                <Route path="/planificacion/:id_temp" element={<PlanificacionPage />} />
                <Route path="/sesiones/:id_microciclo" element={<SesionesPage />} />
                <Route path="/sesiones/nueva" element={<SesionForm />} />
                <Route path="/sesiones/:id/ver" element={<SesionDetailPage />} />
                <Route path="/sesiones/:id/editar" element={<SesionForm />} />

                {/* Jugadores Routes */}
                <Route path="/jugadores" element={<JugadoresPage />} />
                <Route path="/temporadas/:id_temporada/jugadores" element={<JugadoresPage />} />
                <Route path="/jugadores/estadisticas" element={<EstadisticasPage />} />
                <Route path="/jugadores/nuevo" element={<JugadorForm />} />
                <Route path="/jugadores/:id" element={<JugadorDetailPage />} />
                <Route path="/jugadores/:id/editar" element={<JugadorForm />} />

                {/* Partidos Routes */}
                <Route path="/partidos" element={<PartidosPage />} />
                <Route path="/partidos/nuevo" element={<PartidoForm />} />
                <Route path="/partidos/:id" element={<PartidoDetailPage />} />
                <Route path="/partidos/:id/editar" element={<PartidoForm />} />

                {/* Calendario Routes */}
                <Route path="/calendario" element={<CalendarioPage />} />
                <Route path="/calendario/:id_temporada" element={<CalendarioPage />} />

              </Route>
            </Route>

            {/* 404 — must be last */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
          </Suspense>
          <Toaster richColors position="top-right" theme="dark" />
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
