import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LanguageProvider } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import { CapabilitiesProvider } from './context/CapabilitiesContext';
import { AuthProvider } from './context/AuthContext';

import { LandingPage } from './pages/LandingPage';
import { RegisterPage } from './pages/RegisterPage';
import { LoginPage } from './pages/LoginPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProfilePage } from './pages/ProfilePage';
import { FriendsPage } from './pages/FriendsPage';
import { FriendRequestsPage } from './pages/FriendRequestsPage';
import { MessagesPage } from './pages/MessagesPage';
import { CallsPage } from './pages/CallsPage';
import { GroupsPage } from './pages/GroupsPage';
import { ChannelsPage } from './pages/ChannelsPage';
import { MeetingsPage } from './pages/MeetingsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { PrivacySettingsPage } from './pages/PrivacySettingsPage';
import { AccountSettingsPage } from './pages/AccountSettingsPage';
import { SuperAdminPage } from './pages/SuperAdminPage';

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <LanguageProvider>
          <CapabilitiesProvider>
            <AuthProvider>
              <BrowserRouter>
                <Routes>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/friends" element={<FriendsPage />} />
                  <Route path="/friend-requests" element={<FriendRequestsPage />} />
                  <Route path="/messages" element={<MessagesPage />} />
                  <Route path="/calls" element={<CallsPage />} />
                  <Route path="/groups" element={<GroupsPage />} />
                  <Route path="/channels" element={<ChannelsPage />} />
                  <Route path="/meetings" element={<MeetingsPage />} />
                  <Route path="/notifications" element={<NotificationsPage />} />
                  <Route path="/privacy" element={<PrivacySettingsPage />} />
                  <Route path="/settings" element={<AccountSettingsPage />} />
                  <Route path="/admin" element={<SuperAdminPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </BrowserRouter>
            </AuthProvider>
          </CapabilitiesProvider>
        </LanguageProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
