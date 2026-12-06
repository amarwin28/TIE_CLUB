import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { PublicLayout } from './components/layout';
import { HomePage } from './pages/public/HomePage';
import { EventsPage } from './pages/public/EventsPage';
import { SignInPage } from './pages/public/SignInPage';
import { ThinkathonPage } from './pages/public/ThinkathonPage';
import { ThinkathonRegisterPage } from './pages/public/ThinkathonRegisterPage';
import { ThinkathonConfirmationPage } from './pages/public/ThinkathonConfirmationPage';
import { AdminPanel } from './pages/admin/AdminPanel';
import { TrainerPanel } from './pages/trainer/TrainerPanel';
import { StudentPanel } from './pages/student/StudentPanel';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/thinkathon" element={<ThinkathonPage />} />
            <Route path="/thinkathon/register" element={<ThinkathonRegisterPage />} />
            <Route path="/thinkathon/confirmation" element={<ThinkathonConfirmationPage />} />
            <Route path="/signin" element={<SignInPage />} />
          </Route>

          <Route
            path="/admin/*"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminPanel />
              </ProtectedRoute>
            }
          />

          <Route
            path="/trainer/*"
            element={
              <ProtectedRoute allowedRoles={['TRAINER']}>
                <TrainerPanel />
              </ProtectedRoute>
            }
          />

          <Route
            path="/student/*"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <StudentPanel />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
