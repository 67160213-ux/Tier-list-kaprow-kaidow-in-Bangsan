import React from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AddRestaurantPage } from './pages/AddRestaurantPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { DirectoryPage } from './pages/DirectoryPage';
import { HomePage } from './pages/HomePage';
import { MapPage } from './pages/MapPage';
import { RestaurantDetailPage } from './pages/RestaurantDetailPage';
import { SettingsPage } from './pages/SettingsPage';
import { TierBoardPage } from './pages/TierBoardPage';

export const App: React.FC = () => {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/board" element={<TierBoardPage />} />
          <Route path="/restaurants" element={<DirectoryPage />} />
          <Route path="/restaurants/:id" element={<RestaurantDetailPage />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/add" element={<AddRestaurantPage />} />
          <Route path="/edit/:id" element={<AddRestaurantPage />} />
          <Route path="/assistant" element={<AiAssistantPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
};
