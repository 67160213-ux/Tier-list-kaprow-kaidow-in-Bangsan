import React from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AdminPage } from './pages/AdminPage';
import { BestOfBestPage } from './pages/BestOfBestPage';
import { DetailPage } from './pages/DetailPage';
import { DiaryPage } from './pages/DiaryPage';
import { HomePage } from './pages/HomePage';
import { MapPage } from './pages/MapPage';
import { RankingPage } from './pages/RankingPage';

export const App: React.FC = () => {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/ranking" element={<RankingPage />} />
          <Route path="/diary" element={<DiaryPage />} />
          <Route path="/restaurant/:id" element={<DetailPage />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/best" element={<BestOfBestPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
};
